import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { mockApi } from '../../services/mockApi';
import { recordRequest } from './asyncStateSlice';
import { clearCart, setLastCheckedOut } from './cartSlice';
import { incrementApplicantCount } from './jobsSlice';

export const fetchApplications = createAsyncThunk(
  'applications/fetchApplications',
  async (_, { dispatch, rejectWithValue }) => {
    const token = typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem('cc_auth_token')
      : null;

    if (!token) {
      return [];
    }

    const startTime = Date.now();
    try {
      const data = await mockApi.fetchApplications();
      dispatch(
        recordRequest({
          endpoint: 'GET /api/applications',
          status: 'SUCCESS',
          duration: Date.now() - startTime
        })
      );
      return data;
    } catch (err) {
      dispatch(
        recordRequest({
          endpoint: 'GET /api/applications',
          status: 'ERROR',
          duration: Date.now() - startTime,
          error: err.message,
          isNetworkError: Boolean(err?.isNetworkError || err?.isServerError)
        })
      );
      return rejectWithValue(err.message || 'Failed to fetch applications');
    }
  }
);

export const submitApplication = createAsyncThunk(
  'applications/submitApplication',
  async (applicationData, { dispatch, rejectWithValue }) => {
    const startTime = Date.now();
    try {
      const result = await mockApi.applyToJob(applicationData);
      dispatch(incrementApplicantCount(applicationData.jobId));
      dispatch(
        recordRequest({
          endpoint: 'POST /api/applications',
          status: 'SUCCESS',
          duration: Date.now() - startTime
        })
      );
      return result;
    } catch (err) {
      dispatch(
        recordRequest({
          endpoint: 'POST /api/applications',
          status: 'ERROR',
          duration: Date.now() - startTime,
          error: err.message,
          isNetworkError: Boolean(err?.isNetworkError || err?.isServerError)
        })
      );
      return rejectWithValue(err.message || 'Application submission failed');
    }
  }
);

export const batchApplyFromCart = createAsyncThunk(
  'applications/batchApplyFromCart',
  async ({ cartItems, candidateData }, { dispatch, rejectWithValue }) => {
    const startTime = Date.now();
    try {
      const response = await mockApi.batchApply(cartItems, candidateData);
      const newApps = Array.isArray(response) ? response : (response?.applications || []);
      const skippedJobs = Array.isArray(response) ? [] : (response?.skippedJobs || []);

      newApps.forEach((app) => dispatch(incrementApplicantCount(app.jobId)));
      dispatch(setLastCheckedOut({ applications: newApps, skippedJobs, message: response?.message }));

      if (newApps.length > 0) {
        dispatch(clearCart());
      }

      dispatch(
        recordRequest({
          endpoint: 'POST /api/applications/batch',
          status: 'SUCCESS',
          duration: Date.now() - startTime
        })
      );
      return { applications: newApps, skippedJobs, message: response?.message };
    } catch (err) {
      dispatch(
        recordRequest({
          endpoint: 'POST /api/applications/batch',
          status: 'ERROR',
          duration: Date.now() - startTime,
          error: err.message,
          isNetworkError: Boolean(err?.isNetworkError || err?.isServerError)
        })
      );
      return rejectWithValue(err.message || 'Batch application checkout failed');
    }
  }
);

export const updateApplicationStatus = createAsyncThunk(
  'applications/updateStatus',
  async ({ appId, newStatus }, { dispatch, rejectWithValue }) => {
    const startTime = Date.now();
    try {
      await mockApi.updateApplicationStatus(appId, newStatus);
      dispatch(
        recordRequest({
          endpoint: `PATCH /api/applications/${appId}/status`,
          status: 'SUCCESS',
          duration: Date.now() - startTime
        })
      );
      return { appId, newStatus };
    } catch (err) {
      dispatch(
        recordRequest({
          endpoint: `PATCH /api/applications/${appId}/status`,
          status: 'ERROR',
          duration: Date.now() - startTime,
          error: err.message,
          isNetworkError: Boolean(err?.isNetworkError || err?.isServerError)
        })
      );
      return rejectWithValue(err.message || 'Status update failed');
    }
  }
);

const applicationsSlice = createSlice({
  name: 'applications',
  initialState: {
    items: [],
    status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
    submitting: false,
    error: null
  },
  reducers: {
    clearApplications: (state) => {
      state.items = [];
      state.status = 'idle';
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      // fetchApplications
      .addCase(fetchApplications.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchApplications.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
        state.error = null;
      })
      .addCase(fetchApplications.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      // submitApplication
      .addCase(submitApplication.pending, (state) => {
        state.submitting = true;
      })
      .addCase(submitApplication.fulfilled, (state, action) => {
        state.submitting = false;
        state.items.unshift(action.payload);
      })
      .addCase(submitApplication.rejected, (state) => {
        state.submitting = false;
      })
      // batchApplyFromCart
      .addCase(batchApplyFromCart.pending, (state) => {
        state.submitting = true;
      })
      .addCase(batchApplyFromCart.fulfilled, (state, action) => {
        state.submitting = false;
        const created = action.payload?.applications || [];
        if (created.length > 0) {
          state.items.unshift(...created);
        }
      })
      .addCase(batchApplyFromCart.rejected, (state) => {
        state.submitting = false;
      })
      // updateApplicationStatus with Optimistic UI Update & Rollback support
      .addCase(updateApplicationStatus.pending, (state, action) => {
        if (action.meta && action.meta.arg) {
          const { appId, newStatus } = action.meta.arg;
          const app = state.items.find((a) => a.id === appId);
          if (app) {
            app._previousStatus = app.status;
            app.status = newStatus;
          }
        }
      })
      .addCase(updateApplicationStatus.fulfilled, (state, action) => {
        const { appId, newStatus } = action.payload;
        const app = state.items.find((a) => a.id === appId);
        if (app) {
          app.status = newStatus;
          delete app._previousStatus;
        }
      })
      .addCase(updateApplicationStatus.rejected, (state, action) => {
        if (action.meta && action.meta.arg) {
          const { appId } = action.meta.arg;
          const app = state.items.find((a) => a.id === appId);
          if (app && app._previousStatus) {
            app.status = app._previousStatus;
            delete app._previousStatus;
          }
        }
        state.error = action.payload || 'Failed to update status';
      });
  }
});

export const { clearApplications } = applicationsSlice.actions;

export default applicationsSlice.reducer;
