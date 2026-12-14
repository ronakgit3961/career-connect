import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { WifiOff, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { setConnectionStatus } from '../../store/slices/asyncStateSlice';
import { fetchJobs } from '../../store/slices/jobsSlice';
import { fetchApplications } from '../../store/slices/applicationsSlice';

export const ConnectionBanner = () => {
  const dispatch = useDispatch();
  const { connectionStatus, lastError } = useSelector((state) => state.asyncState);
  const [retrying, setRetrying] = useState(false);

  if (connectionStatus !== 'disconnected') {
    return null;
  }

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await api.getHealth();
      dispatch(setConnectionStatus({ status: 'connected' }));
      await dispatch(fetchJobs());
      await dispatch(fetchApplications());
    } catch (err) {
      dispatch(
        setConnectionStatus({
          status: 'disconnected',
          error: err.message || 'Backend API server is still unreachable.'
        })
      );
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      role="alert"
      className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <div className="mx-auto flex max-w-7xl flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <WifiOff size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
          <span>
            <strong>Backend Disconnected:</strong>{' '}
            {lastError || 'Unable to connect to the CareerConnect API server.'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 transition"
        >
          <RefreshCw size={13} className={retrying ? 'animate-spin' : ''} />
          <span>{retrying ? 'Reconnecting...' : 'Retry Connection'}</span>
        </button>
      </div>
    </div>
  );
};

export default ConnectionBanner;
