import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchApplications, updateApplicationStatus } from '../store/slices/applicationsSlice';
import { deleteJob } from '../store/slices/jobsSlice';
import { api } from '../services/api';
import { TableSkeleton } from '../components/common/LoadingSkeleton';
import ErrorBanner from '../components/common/ErrorBanner';
import Modal from '../components/common/Modal';
import {
  Bookmark,
  PlusCircle,
  UserCheck,
  Trash2,
  LogIn,
  Building2,
  FileText,
  Search,
  Mail,
  MessageSquare,
  DollarSign
} from 'lucide-react';

const STATUS_COLORS = {
  Applied: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'Under Review': 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Reviewing: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Interviewing: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  Offered: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  Rejected: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800'
};

export const DashboardPage = () => {
  const dispatch = useDispatch();
  const {
    user,
    role,
    isAuthenticated,
    switchRole,
    isRecruiter,
    savedJobIds,
    openLoginModal
  } = useAuth();
  const { addToast } = useToast();

  const applications = useSelector((state) => state.applications.items);
  const appStatus = useSelector((state) => state.applications.status);
  const appError = useSelector((state) => state.applications.error);
  const jobs = useSelector((state) => state.jobs.items);

  const [activeTab, setActiveTab] = useState('pipeline'); // 'pipeline' | 'saved' | 'vacancies' | 'inquiries'
  const [vacancySearch, setVacancySearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesStatus, setInquiriesStatus] = useState('idle'); // 'idle' | 'loading' | 'succeeded' | 'failed'
  const [inquiriesError, setInquiriesError] = useState(null);

  const loadInquiries = React.useCallback(async () => {
    setInquiriesStatus('loading');
    setInquiriesError(null);
    try {
      const data = await api.fetchContactInquiries();
      setInquiries(data);
      setInquiriesStatus('succeeded');
    } catch (err) {
      setInquiriesError(err.message || 'Could not load portfolio contact inquiries.');
      setInquiriesStatus('failed');
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchApplications());
      if (isRecruiter) {
        loadInquiries();
      } else {
        setInquiries([]);
        setInquiriesStatus('idle');
      }
    }
  }, [isAuthenticated, isRecruiter, role, dispatch, loadInquiries]);

  useEffect(() => {
    if (isRecruiter && activeTab === 'saved') {
      setActiveTab('pipeline');
    } else if (!isRecruiter && (activeTab === 'vacancies' || activeTab === 'inquiries')) {
      setActiveTab('pipeline');
    }
  }, [isRecruiter, activeTab]);

  const handleDemoLogin = async (targetRole) => {
    try {
      await switchRole(targetRole);
      addToast({
        type: 'success',
        title: 'Signed In',
        message:
          targetRole === 'recruiter'
            ? 'Signed in as Sarah Jenkins (Recruiter).'
            : 'Signed in as Alex Rivera (Candidate).'
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Sign In Failed',
        message: err.message || 'Could not authenticate demo account.'
      });
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:py-20 text-center animate-fade-in space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
          <LogIn size={30} />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Sign In to Access Your Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Track submitted applications, saved vacancies, and recruiter hiring pipelines in real time.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={openLoginModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-indigo-700 transition"
          >
            <LogIn size={15} />
            <span>Sign In / Register</span>
          </button>
          <button
            type="button"
            onClick={() => handleDemoLogin('seeker')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <UserCheck size={15} />
            <span>Demo Candidate</span>
          </button>
          <button
            type="button"
            onClick={() => handleDemoLogin('recruiter')}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Building2 size={15} />
            <span>Demo Recruiter</span>
          </button>
        </div>
      </div>
    );
  }

  const handleStatusChange = async (appId, newStatus) => {
    try {
      await dispatch(updateApplicationStatus({ appId, newStatus })).unwrap();
      addToast({
        type: 'success',
        title: 'Status Updated',
        message: `Candidate moved to "${newStatus}" stage.`
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Status Update Failed',
        message: err || 'Could not update application status.'
      });
    }
  };

  const handleConfirmDeleteJob = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await dispatch(deleteJob(deleteTarget.id)).unwrap();
      addToast({
        type: 'success',
        title: 'Vacancy Deleted',
        message: `"${deleteTarget.title}" has been removed from active listings.`
      });
      setDeleteTarget(null);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: err || 'Could not delete the vacancy.'
      });
    } finally {
      setDeleting(false);
    }
  };

  const savedJobs = jobs.filter((j) => savedJobIds.includes(j.id));
  const filteredVacancies = jobs.filter((j) => {
    if (!vacancySearch.trim()) return true;
    const q = vacancySearch.toLowerCase();
    return (
      j.title?.toLowerCase().includes(q) ||
      j.company?.toLowerCase().includes(q) ||
      j.category?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-8">
      {/* Header Profile Summary */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'}
              alt={user.name}
              className="h-16 w-16 rounded-2xl object-cover ring-2 ring-indigo-500/20 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                  {user.name}
                </h1>
                <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 capitalize">
                  {user.role === 'recruiter' ? 'Recruiter' : 'Candidate'}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                {user.title} {user.company ? `at ${user.company}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleDemoLogin(role === 'seeker' ? 'recruiter' : 'seeker')}
              className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200 transition"
              title="Switch to pre-seeded demo account"
            >
              Switch to {isRecruiter ? 'Demo Candidate' : 'Demo Recruiter'}
            </button>
            {isRecruiter ? (
              <Link
                to="/post-job"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-indigo-700"
              >
                <PlusCircle size={14} />
                <span>Post New Vacancy</span>
              </Link>
            ) : (
              <Link
                to="/portfolio"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-indigo-700"
              >
                <UserCheck size={14} />
                <span>View My Portfolio</span>
              </Link>
            )}
          </div>
        </div>

        {/* 4 Metrics Cards */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 font-medium">
              {isRecruiter ? 'Total Applicants' : 'Applications Sent'}
            </p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {applications.length}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 font-medium">
              {isRecruiter ? 'Open Vacancies' : 'Saved Bookmarks'}
            </p>
            <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
              {isRecruiter ? jobs.length : savedJobIds.length}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 font-medium">Interviews Scheduled</p>
            <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
              {applications.filter((a) => a.status === 'Interviewing').length}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/40">
            <p className="text-xs text-slate-500 font-medium">Offers / Placed</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {applications.filter((a) => a.status === 'Offered').length}
            </p>
          </div>
        </div>
      </div>

      {/* Main Tab View */}
      <div className="space-y-6">
        <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 gap-6 text-sm font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('pipeline')}
            className={`pb-3 border-b-2 whitespace-nowrap transition ${
              activeTab === 'pipeline'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            {isRecruiter ? 'Applicant Hiring Pipeline' : 'My Active Applications'} ({applications.length})
          </button>
          {isRecruiter ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('vacancies')}
                className={`pb-3 border-b-2 whitespace-nowrap transition ${
                  activeTab === 'vacancies'
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Manage Posted Vacancies ({jobs.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inquiries')}
                className={`pb-3 border-b-2 whitespace-nowrap transition ${
                  activeTab === 'inquiries'
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Portfolio Inquiries ({inquiries.length})
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`pb-3 border-b-2 whitespace-nowrap transition ${
                activeTab === 'saved'
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Saved Jobs ({savedJobs.length})
            </button>
          )}
        </div>

        {/* Tab 1: Pipeline */}
        {activeTab === 'pipeline' && (
          <div className="space-y-4">
            {appStatus === 'loading' && <TableSkeleton rows={4} />}

            {appStatus === 'failed' && (
              <ErrorBanner
                title="Failed to Load Applications"
                message={appError || 'Could not retrieve applications from the CareerConnect server.'}
                onRetry={() => dispatch(fetchApplications())}
              />
            )}

            {appStatus !== 'loading' && appStatus !== 'failed' && (
              <div className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {isRecruiter ? 'Candidate Applications Pipeline' : 'Submitted Applications'}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isRecruiter
                        ? 'Review incoming candidates and transition their hiring status'
                        : 'Track your application status and interview invitations'}
                    </p>
                  </div>
                </div>

                {applications.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <FileText size={28} className="mx-auto text-slate-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      No applications yet
                    </h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {isRecruiter
                        ? 'Candidates who apply to your vacancies will appear here for review.'
                        : 'Explore open vacancies and submit your first application to track progress here.'}
                    </p>
                    {!isRecruiter && (
                      <Link
                        to="/jobs"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Browse Open Jobs
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[680px]">
                      <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold border-b border-slate-100 dark:border-slate-800">
                        <tr>
                          <th className="py-3.5 px-6">Role / Company</th>
                          <th className="py-3.5 px-6">Candidate</th>
                          <th className="py-3.5 px-6">Applied Date</th>
                          <th className="py-3.5 px-6">Match Fit</th>
                          <th className="py-3.5 px-6">Current Status</th>
                          {isRecruiter && <th className="py-3.5 px-6 text-right">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {applications.map((app) => (
                          <tr key={app.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                            <td className="py-4 px-6">
                              <Link to={`/jobs/${app.jobId}`} className="font-bold text-slate-900 hover:text-indigo-600 dark:text-white">
                                {app.jobTitle}
                              </Link>
                              <p className="text-slate-500 font-medium">{app.company}</p>
                            </td>
                            <td className="py-4 px-6">
                              <p className="font-semibold text-slate-800 dark:text-slate-200">
                                {app.candidateName}
                              </p>
                              <p className="text-slate-400 text-[11px]">{app.candidateEmail}</p>
                            </td>
                            <td className="py-4 px-6 text-slate-500">
                              {new Date(app.appliedAt).toLocaleDateString()}
                            </td>
                            <td className="py-4 px-6">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {app.matchScore || 92}%
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <span
                                className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                                  STATUS_COLORS[app.status] || STATUS_COLORS.Applied
                                }`}
                              >
                                {app.status}
                              </span>
                            </td>
                            {isRecruiter && (
                              <td className="py-4 px-6 text-right">
                                <label htmlFor={`status-${app.id}`} className="sr-only">
                                  Update status for {app.candidateName}
                                </label>
                                <select
                                  id={`status-${app.id}`}
                                  value={app.status}
                                  onChange={(e) => handleStatusChange(app.id, e.target.value)}
                                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                >
                                  <option value="Applied">Applied</option>
                                  <option value="Under Review">Under Review</option>
                                  <option value="Interviewing">Interviewing</option>
                                  <option value="Offered">Offered</option>
                                  <option value="Rejected">Rejected</option>
                                </select>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Saved Jobs */}
        {activeTab === 'saved' && !isRecruiter && (
          <div className="space-y-4">
            {savedJobs.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-800">
                <Bookmark size={24} className="mx-auto text-slate-400" />
                <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-300">
                  No saved vacancies yet
                </p>
                <p className="text-xs text-slate-400">Click the bookmark icon on any job card to save it here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedJobs.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white truncate">
                        <Link to={`/jobs/${j.id}`} className="hover:text-indigo-600">
                          {j.title}
                        </Link>
                      </h3>
                      <p className="text-xs text-slate-500 truncate">{j.company} • {j.location}</p>
                    </div>
                    <Link
                      to={`/jobs/${j.id}`}
                      className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 shrink-0"
                    >
                      View
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Recruiter Posted Vacancies Management */}
        {activeTab === 'vacancies' && isRecruiter && (
          <div className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Active Vacancies Management
                </h2>
                <p className="text-xs text-slate-500">
                  Inspect, edit, and manage job openings published to the marketplace.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={vacancySearch}
                    onChange={(e) => setVacancySearch(e.target.value)}
                    placeholder="Filter vacancies..."
                    aria-label="Filter posted vacancies"
                    className="rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <Link
                  to="/post-job"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  <PlusCircle size={14} />
                  <span>Post Vacancy</span>
                </Link>
              </div>
            </div>

            {filteredVacancies.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <p className="text-sm font-bold text-slate-900 dark:text-white">No matching vacancies found</p>
                <p className="text-xs text-slate-500">Try clearing the filter or post a new vacancy.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-semibold border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="py-3.5 px-6">Role & Company</th>
                      <th className="py-3.5 px-6">Location & Type</th>
                      <th className="py-3.5 px-6">Salary Bounds</th>
                      <th className="py-3.5 px-6">Applicants</th>
                      <th className="py-3.5 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredVacancies.slice(0, 30).map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                        <td className="py-4 px-6">
                          <Link to={`/jobs/${j.id}`} className="font-bold text-slate-900 hover:text-indigo-600 dark:text-white">
                            {j.title}
                          </Link>
                          <p className="text-slate-500">{j.company} • {j.category}</p>
                        </td>
                        <td className="py-4 px-6 text-slate-600 dark:text-slate-300">
                          {j.location} ({j.workplaceType || 'Remote'})
                        </td>
                        <td className="py-4 px-6 font-semibold text-emerald-600 dark:text-emerald-400">
                          ${(j.minSalary || 0).toLocaleString()} - ${(j.maxSalary || 0).toLocaleString()}
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                            {j.applicantsCount || 0} applied
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/jobs/${j.id}`}
                              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                            >
                              View
                            </Link>
                            <Link
                              to={`/edit-job/${j.id}`}
                              className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ id: j.id, title: j.title })}
                              aria-label={`Delete ${j.title}`}
                              className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-400"
                              title="Delete vacancy"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Recruiter Incoming Portfolio Contact Inquiries */}
        {activeTab === 'inquiries' && isRecruiter && (
          <div className="space-y-4">
            {inquiriesStatus === 'loading' && <TableSkeleton rows={3} />}

            {inquiriesStatus === 'failed' && (
              <ErrorBanner
                title="Failed to Load Portfolio Inquiries"
                message={inquiriesError || 'Unable to retrieve contact inquiries.'}
                onRetry={loadInquiries}
              />
            )}

            {inquiriesStatus !== 'loading' && inquiriesStatus !== 'failed' && (
              <div className="rounded-3xl border border-slate-200/80 bg-white overflow-hidden shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Incoming Candidate Portfolio Inquiries
                    </h2>
                    <p className="text-xs text-slate-500">
                      Outreach messages submitted through the Candidate Portfolio contact pipeline
                    </p>
                  </div>
                </div>

                {inquiries.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <MessageSquare size={26} className="mx-auto text-slate-400" />
                    <p className="text-sm font-bold text-slate-900 dark:text-white">No contact inquiries yet</p>
                    <p className="text-xs text-slate-500">
                      Messages sent from the Candidate Portfolio Hire/Inquire form will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {inquiries.map((inq) => (
                      <div key={inq.id} className="p-6 space-y-2 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                              {inq.role_offered} • <span className="text-indigo-600 dark:text-indigo-400">{inq.company_name}</span>
                            </h3>
                            <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{inq.recruiter_name}</span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <Mail size={12} />
                                {inq.work_email}
                              </span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            {inq.job_type && (
                              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {inq.job_type}
                              </span>
                            )}
                            {inq.estimated_salary && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                <DollarSign size={11} />
                                {inq.estimated_salary}
                              </span>
                            )}
                            <span className="text-slate-400">
                              {new Date(inq.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                          {inq.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Job Vacancy"
        subtitle="This action permanently removes the vacancy from active listings."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to delete <strong className="text-slate-900 dark:text-white">{deleteTarget?.title}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDeleteJob}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete Vacancy'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default DashboardPage;
