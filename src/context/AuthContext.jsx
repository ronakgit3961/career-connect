import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '../services/api';

const AuthContext = createContext();

const DEMO_ACCOUNTS = {
  seeker: {
    email: 'alex.rivera@careerconnect.dev',
    password: 'password123'
  },
  recruiter: {
    email: 'sarah.jenkins@talentpartners.io',
    password: 'password123'
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem('cc_auth_token') || null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem('cc_auth_token');
      const savedUser = localStorage.getItem('cc_user_profile');
      if (savedToken && savedUser) {
        return JSON.parse(savedUser);
      }
    } catch {
      // ignore invalid storage
    }
    return null;
  });

  const [role, setRole] = useState(() => {
    try {
      const savedToken = localStorage.getItem('cc_auth_token');
      const savedUser = localStorage.getItem('cc_user_profile');
      if (savedToken && savedUser) {
        const parsed = JSON.parse(savedUser);
        return parsed?.role || 'guest';
      }
    } catch {
      // ignore
    }
    return 'guest';
  });

  const [savedJobIds, setSavedJobIds] = useState([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('login'); // 'login' | 'register'
  const [authLoading, setAuthLoading] = useState(false);
  const [authSessionChecking, setAuthSessionChecking] = useState(() => {
    try {
      return Boolean(localStorage.getItem('cc_auth_token'));
    } catch {
      return false;
    }
  });
  const [authError, setAuthError] = useState(null);

  // Sync token & user profile to localStorage
  useEffect(() => {
    try {
      if (token && user) {
        localStorage.setItem('cc_auth_token', token);
        localStorage.setItem('cc_user_profile', JSON.stringify(user));
        localStorage.setItem('cc_active_role', user.role);
      } else {
        localStorage.removeItem('cc_auth_token');
        localStorage.removeItem('cc_user_profile');
        localStorage.removeItem('cc_active_role');
      }
    } catch (err) {
      console.warn('Failed to persist auth state', err);
    }
  }, [token, user]);

  // Verify existing JWT against backend on initial mount
  useEffect(() => {
    let mounted = true;

    async function verifySession() {
      if (!token) {
        if (mounted) setAuthSessionChecking(false);
        return;
      }

      try {
        const verifiedUser = await api.getMe();
        if (!mounted) return;
        setUser(verifiedUser);
        setRole(verifiedUser.role);
        setAuthError(null);

        if (verifiedUser.role === 'seeker') {
          try {
            const ids = await api.fetchSavedJobs();
            if (mounted && Array.isArray(ids)) {
              setSavedJobIds(ids);
            }
          } catch {
            // saved jobs error shouldn't log user out
          }
        } else {
          setSavedJobIds([]);
        }
      } catch (err) {
        if (!mounted) return;
        if (err.status === 401 || err.status === 404) {
          // Token expired or invalid -> clear session honestly
          setToken(null);
          setUser(null);
          setRole('guest');
          setSavedJobIds([]);
          setAuthError('Your session has expired. Please sign in again.');
        } else {
          setAuthError(err.message || 'Unable to verify session with backend server.');
        }
      } finally {
        if (mounted) setAuthSessionChecking(false);
      }
    }

    verifySession();

    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const data = await api.login(email, password);
      try {
        localStorage.setItem('cc_auth_token', data.token);
      } catch {
        // ignore storage error
      }
      setToken(data.token);
      setUser(data.user);
      setRole(data.user.role);

      if (data.user.role === 'seeker') {
        try {
          const ids = await api.fetchSavedJobs();
          if (Array.isArray(ids)) {
            setSavedJobIds(ids);
          }
        } catch {
          setSavedJobIds([]);
        }
      } else {
        setSavedJobIds([]);
      }

      setAuthModalOpen(false);
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const register = useCallback(async (userData) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const data = await api.register(userData);
      try {
        localStorage.setItem('cc_auth_token', data.token);
      } catch {
        // ignore storage error
      }
      setToken(data.token);
      setUser(data.user);
      setRole(data.user.role);
      setSavedJobIds([]);
      setAuthModalOpen(false);
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setRole('guest');
    setSavedJobIds([]);
    setAuthError(null);
    try {
      localStorage.removeItem('cc_auth_token');
      localStorage.removeItem('cc_user_profile');
      localStorage.removeItem('cc_active_role');
      localStorage.removeItem('cc_saved_jobs_v1');
    } catch {
      // ignore
    }
  }, []);

  // Switch between pre-seeded demo personas via real backend authentication
  const switchRole = useCallback(
    async (nextRole) => {
      const account = DEMO_ACCOUNTS[nextRole];
      if (!account) return null;
      return await login(account.email, account.password);
    },
    [login]
  );

  // Toggle Save Job: updates SQLite saved_jobs table with optimistic UI & rollback on error
  const toggleSaveJob = useCallback(
    async (jobId) => {
      if (!token || !user) {
        setAuthModalMode('login');
        setAuthModalOpen(true);
        throw new Error('Please sign in with a candidate account to bookmark jobs.');
      }

      if (role !== 'seeker') {
        throw new Error('Bookmarking jobs is available for candidate accounts only.');
      }

      const isCurrentlySaved = savedJobIds.includes(jobId);
      const previousSavedIds = savedJobIds;

      // Optimistic state update
      setSavedJobIds((prev) =>
        isCurrentlySaved ? prev.filter((id) => id !== jobId) : [...prev, jobId]
      );

      try {
        const updatedIds = await api.toggleSavedJob(jobId, isCurrentlySaved);
        if (Array.isArray(updatedIds)) {
          setSavedJobIds(updatedIds);
        }
        return !isCurrentlySaved;
      } catch (err) {
        // Rollback optimistic change on failure
        setSavedJobIds(previousSavedIds);
        throw err;
      }
    },
    [token, user, role, savedJobIds]
  );

  const isJobSaved = useCallback((jobId) => savedJobIds.includes(jobId), [savedJobIds]);

  const openLoginModal = useCallback(() => {
    setAuthModalMode('login');
    setAuthModalOpen(true);
  }, []);

  const openRegisterModal = useCallback(() => {
    setAuthModalMode('register');
    setAuthModalOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      user,
      role,
      token,
      isAuthenticated: Boolean(token && user),
      isRecruiter: Boolean(token && user && role === 'recruiter'),
      isSeeker: Boolean(token && user && role === 'seeker'),
      authSessionChecking,
      authError,
      switchRole,
      login,
      register,
      logout,
      savedJobIds,
      toggleSaveJob,
      isJobSaved,
      authModalOpen,
      setAuthModalOpen,
      authModalMode,
      setAuthModalMode,
      openLoginModal,
      openRegisterModal,
      authLoading
    }),
    [
      user,
      role,
      token,
      authSessionChecking,
      authError,
      switchRole,
      login,
      register,
      logout,
      savedJobIds,
      toggleSaveJob,
      isJobSaved,
      authModalOpen,
      authModalMode,
      openLoginModal,
      openRegisterModal,
      authLoading
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
