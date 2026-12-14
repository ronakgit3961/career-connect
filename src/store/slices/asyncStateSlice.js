import { createSlice } from '@reduxjs/toolkit';

const asyncStateSlice = createSlice({
  name: 'asyncState',
  initialState: {
    connectionStatus: 'idle', // 'idle' | 'connected' | 'disconnected'
    lastError: null,
    lastCheckedAt: null,
    lastRequest: null
  },
  reducers: {
    setConnectionStatus: (state, action) => {
      state.connectionStatus = action.payload.status;
      state.lastError = action.payload.error || null;
      state.lastCheckedAt = new Date().toISOString();
    },
    recordRequest: (state, action) => {
      const { endpoint, status, duration, error, isNetworkError } = action.payload;
      if (status === 'SUCCESS') {
        state.connectionStatus = 'connected';
        state.lastError = null;
        state.lastCheckedAt = new Date().toISOString();
      } else if (status === 'ERROR' && isNetworkError) {
        state.connectionStatus = 'disconnected';
        state.lastError = error || 'Backend server unreachable';
        state.lastCheckedAt = new Date().toISOString();
      }

      state.lastRequest = {
        endpoint,
        status,
        duration: duration || 0,
        timestamp: new Date().toISOString(),
        error: error || null
      };
    }
  }
});

export const { setConnectionStatus, recordRequest } = asyncStateSlice.actions;

export default asyncStateSlice.reducer;
