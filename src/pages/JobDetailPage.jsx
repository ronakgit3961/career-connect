import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { mockApi } from '../services/mockApi';
import { deleteJob } from '../store/slices/jobsSlice';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { addToCart, removeFromCart, selectIsInCart } from '../store/slices/cartSlice';
import ApplyModal from '../components/jobs/ApplyModal';
import JobCard from '../components/jobs/JobCard';
import Modal from '../components/common/Modal';
import { JobDetailSkeleton } from '../components/common/LoadingSkeleton';
import ErrorBanner from '../components/common/ErrorBanner';
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  DollarSign,
  Clock,
  Bookmark,
  ShoppingBag,
  Send,
  CheckCircle2,
  Gift,
  Share2,
  ExternalLink,
  Trash2
} from 'lucide-react';

export const JobDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isJobSaved, toggleSaveJob, isRecruiter, isAuthenticated, openLoginModal } = useAuth();
  const { addToast } = useToast();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const inCart = useSelector(selectIsInCart(id));
  const allJobs = useSelector((state) => state.jobs.items);
  const applications = useSelector((state) => state.applications.items);
  const hasApplied = applications.some((app) => app.jobId === id);
  const isSaved = isJobSaved(id);

  const loadJob = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await mockApi.fetchJobById(id);
      setJob(data);
    } catch (err) {
      setError(err.message || 'Job vacancy not found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const relatedJobs = useMemo(() => {
    if (!job || !allJobs.length) return [];
    return allJobs
      .filter((other) => other.id !== job.id && (other.category === job.category || other.workplaceType === job.workplaceType))
      .slice(0, 3);
  }, [job, allJobs]);

  const handleCartToggle = () => {
    if (!job || isRecruiter) return;
    if (inCart) {
      dispatch(removeFromCart(job.id));
      addToast({
        type: 'info',
        title: 'Removed from Basket',
        message: `${job.title} removed from your Job Cart.`
      });
    } else {
      dispatch(addToCart(job));
      addToast({
        type: 'success',
        title: 'Added to Job Basket',
        message: `${job.title} added! You can batch apply from the Cart page.`
      });
    }
  };

  const handleBookmarkClick = async () => {
    if (!job) return;
    try {
      const nextSaved = await toggleSaveJob(job.id);
      addToast({
        type: 'info',
        title: nextSaved ? 'Bookmarked' : 'Removed',
        message: nextSaved ? 'Added to your saved bookmarks.' : 'Removed from bookmarks.'
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Bookmark Failed',
        message: err.message || 'Could not update bookmark.'
      });
    }
  };

  const handleApplyClick = () => {
    if (!isAuthenticated) {
      addToast({
        type: 'info',
        title: 'Sign In Required',
        message: 'Please sign in with a candidate account to submit an application.'
      });
      openLoginModal();
      return;
    }
    setIsApplyOpen(true);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    addToast({
      type: 'info',
      title: 'Link Copied',
      message: 'Job posting URL copied to clipboard.'
    });
  };

  const handleConfirmDeleteJob = async () => {
    if (!job) return;
    setDeleting(true);
    try {
      await dispatch(deleteJob(job.id)).unwrap();
      setDeleteConfirmOpen(false);
      addToast({
        type: 'success',
        title: 'Vacancy Deleted',
        message: `"${job.title}" has been deleted.`
      });
      navigate('/dashboard');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: err || 'Could not delete job.'
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <JobDetailSkeleton />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <ErrorBanner
          title="Could Not Load Job Vacancy"
          message={error || `Could not find job posting #${id}`}
          onRetry={loadJob}
        />
        <div className="text-center">
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <ArrowLeft size={14} />
            <span>Back to all vacancies</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-10">
      <div>
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 transition"
        >
          <ArrowLeft size={14} />
          <span>Back to all jobs</span>
        </Link>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Job Content */}
        <div className="lg:col-span-2 space-y-8">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-3xl shadow-inner dark:bg-slate-800">
                  {job.logo || '💼'}
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white break-words">
                    {job.title}
                  </h1>
                  <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {job.company}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleShare}
                aria-label="Share job posting link"
                className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-700 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 shrink-0"
                title="Share job"
              >
                <Share2 size={16} />
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <MapPin size={13} className="text-slate-400" />
                {job.location} ({job.workplaceType})
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Briefcase size={13} className="text-slate-400" />
                {job.type} • {job.experienceLevel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-500/20">
                <DollarSign size={13} />
                ${job.minSalary?.toLocaleString()} - ${job.maxSalary?.toLocaleString()} / year
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Clock size={13} />
                Posted {new Date(job.postedAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Role Overview</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {job.description}
              </p>
            </div>

            {job.responsibilities?.length > 0 && (
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
                  Key Responsibilities
                </h2>
                <ul className="space-y-2">
                  {job.responsibilities.map((resp, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      <CheckCircle2 size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                      <span>{resp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {job.requirements?.length > 0 && (
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">
                  Skills & Candidate Requirements
                </h2>
                <ul className="space-y-2">
                  {job.requirements.map((req, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {job.skills?.length > 0 && (
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Required Technologies
                </h2>
                <div className="flex flex-wrap gap-2">
                  {job.skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {job.perks?.length > 0 && (
              <div className="rounded-2xl bg-slate-50 p-6 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                  <Gift size={16} className="text-violet-500" />
                  Benefits & Perks
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                  {job.perks.map((p, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-500 shrink-0" />
                      <span>{p}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Sidebar */}
        <div className="space-y-6">
          <div className="sticky top-24 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
            <div>
              <p className="text-xs font-medium text-slate-400">Total Compensation</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                ${(job.minSalary / 1000).toFixed(0)}k - ${(job.maxSalary / 1000).toFixed(0)}k
                <span className="text-xs font-normal text-slate-400"> / year</span>
              </p>
            </div>

            <div className="space-y-2.5">
              {!isRecruiter && (
                <>
                  {hasApplied ? (
                    <div className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 py-3.5 text-sm font-bold text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 size={16} />
                      <span>Application Submitted</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyClick}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-700 active:scale-95"
                    >
                      <Send size={16} />
                      <span>Apply with CareerConnect</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCartToggle}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-semibold transition ${
                      inCart
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ShoppingBag size={14} />
                    <span>{inCart ? 'In Your Job Basket (Remove)' : 'Add to Application Basket'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBookmarkClick}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold transition ${
                      isSaved
                        ? 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                    <span>{isSaved ? 'Saved to Bookmarks' : 'Bookmark this Job'}</span>
                  </button>
                </>
              )}

              {job.externalUrl && (
                <a
                  href={job.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-sky-300 bg-sky-50 py-2.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300 transition"
                >
                  <ExternalLink size={14} />
                  <span>View Original Board Posting</span>
                </a>
              )}

              {isRecruiter && (
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/40 dark:bg-indigo-950/20 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-900 dark:text-indigo-300">
                    <span>Recruiter Actions</span>
                    <span className="rounded bg-indigo-200/60 px-1.5 py-0.5 text-[10px] text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200">
                      Manage
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to={`/edit-job/${job.id}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 transition"
                    >
                      <Briefcase size={14} />
                      <span>Edit Vacancy</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 transition"
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Applicants</span>
                <span className="font-bold text-slate-900 dark:text-white">{job.applicantsCount || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Category</span>
                <span className="font-bold text-slate-900 dark:text-white">{job.category}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Source</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400 capitalize">{job.source || 'local'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Jobs */}
      {relatedJobs.length > 0 && (
        <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Related Opportunities</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Similar roles in {job.category} and {job.workplaceType} tracks
              </p>
            </div>
            <Link
              to={`/jobs?category=${encodeURIComponent(job.category)}`}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              More in {job.category} →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedJobs.map((rel) => (
              <JobCard
                key={rel.id}
                job={rel}
                onQuickApply={() => navigate(`/jobs/${rel.id}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Apply Modal */}
      {isApplyOpen && (
        <ApplyModal
          isOpen={isApplyOpen}
          onClose={() => setIsApplyOpen(false)}
          job={job}
        />
      )}

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Job Vacancy"
        subtitle="This action permanently removes the vacancy from the database."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to delete <strong className="text-slate-900 dark:text-white">{job.title}</strong> at {job.company}?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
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

export default JobDetailPage;
