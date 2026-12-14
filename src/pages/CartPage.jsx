import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import confetti from 'canvas-confetti';
import {
  selectCartItems,
  removeFromCart,
  updateCartItemNote,
  clearCart
} from '../store/slices/cartSlice';
import { batchApplyFromCart } from '../store/slices/applicationsSlice';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  ShoppingBag,
  Trash2,
  Send,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  LogIn,
  AlertTriangle
} from 'lucide-react';

export const CartPage = () => {
  const dispatch = useDispatch();
  const cartItems = useSelector(selectCartItems);
  const lastCheckedOut = useSelector((state) => state.cart.lastCheckedOut);
  const isSubmitting = useSelector((state) => state.applications.submitting);
  const { user, isAuthenticated, isRecruiter, openLoginModal } = useAuth();
  const { addToast } = useToast();

  const [checkoutComplete, setCheckoutComplete] = useState(false);

  const handleRemove = (jobId, title) => {
    dispatch(removeFromCart(jobId));
    addToast({
      type: 'info',
      title: 'Item Removed',
      message: `${title} removed from your Job Basket.`
    });
  };

  const handleClear = () => {
    dispatch(clearCart());
    addToast({
      type: 'info',
      title: 'Cart Emptied',
      message: 'All items removed from your Job Basket.'
    });
  };

  const handleNoteChange = (jobId, note) => {
    dispatch(updateCartItemNote({ jobId, coverNote: note }));
  };

  const handleResumeChange = (jobId, customResume) => {
    dispatch(updateCartItemNote({ jobId, customResume }));
  };

  const handleBatchCheckout = async () => {
    if (cartItems.length === 0) return;

    if (!isAuthenticated || !user) {
      addToast({
        type: 'info',
        title: 'Sign In Required',
        message: 'Please sign in as a candidate to submit your application basket.'
      });
      openLoginModal();
      return;
    }

    if (isRecruiter) {
      addToast({
        type: 'warning',
        title: 'Candidate Account Required',
        message: 'Recruiter accounts cannot submit job applications.'
      });
      return;
    }

    try {
      const result = await dispatch(
        batchApplyFromCart({
          cartItems,
          candidateData: {
            name: user.name,
            email: user.email,
            resumeName: user.resumeName || user.resume_name || 'Alex_Rivera_Resume_2026.pdf',
            defaultCoverNote: 'Batch application submitted via CareerConnect Application Basket.'
          }
        })
      ).unwrap();

      const createdCount = result?.applications?.length || 0;
      const skippedCount = result?.skippedJobs?.length || 0;

      if (createdCount > 0) {
        confetti({
          particleCount: 120,
          spread: 90,
          origin: { y: 0.55 }
        });
      }

      setCheckoutComplete(true);
      addToast({
        type: createdCount > 0 ? 'success' : 'warning',
        title: createdCount > 0 ? 'Batch Applications Dispatched!' : 'No New Applications Submitted',
        message:
          result?.message ||
          `Submitted ${createdCount} application(s).${skippedCount > 0 ? ` ${skippedCount} skipped.` : ''}`
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Batch Checkout Failed',
        message: err || 'Could not process batch applications. Please try again.'
      });
    }
  };

  if (isRecruiter) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center animate-fade-in space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
          <ShieldAlert size={30} />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Candidate Feature Only
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          The Application Basket is designed for job seekers to queue and batch-apply for roles. As a recruiter, manage vacancies and applicants from your Dashboard.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Go to Recruiter Dashboard
          </Link>
          <Link
            to="/post-job"
            className="rounded-2xl border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Post a Vacancy
          </Link>
        </div>
      </div>
    );
  }

  const avgSalary =
    cartItems.length > 0
      ? Math.round(
          cartItems.reduce((acc, curr) => acc + (curr.maxSalary || 0), 0) / cartItems.length
        )
      : 0;

  const receiptApps = Array.isArray(lastCheckedOut)
    ? lastCheckedOut
    : (lastCheckedOut?.applications || []);
  const skippedJobs = Array.isArray(lastCheckedOut) ? [] : (lastCheckedOut?.skippedJobs || []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Application Basket
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {cartItems.length} {cartItems.length === 1 ? 'position' : 'positions'} queued for batch submission
          </p>
        </div>

        {cartItems.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-semibold text-rose-500 hover:text-rose-700 transition"
          >
            <Trash2 size={13} />
            <span>Clear Entire Basket</span>
          </button>
        )}
      </div>

      {/* Checkout Receipt Screen */}
      {checkoutComplete && lastCheckedOut && (
        <div className="rounded-3xl border border-emerald-300 bg-white p-6 sm:p-8 shadow-xl dark:border-emerald-800 dark:bg-slate-900 text-center space-y-5 animate-slide-up">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            {receiptApps.length > 0 ? <CheckCircle2 size={36} /> : <AlertTriangle size={36} className="text-amber-500" />}
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {receiptApps.length > 0 ? 'Batch Applications Submitted!' : 'Positions Already Applied'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mt-1">
              {receiptApps.length > 0
                ? 'Your applications have been persisted to the database and routed to hiring managers.'
                : 'All selected positions were skipped because you have already applied to them.'}
            </p>
          </div>

          {receiptApps.length > 0 && (
            <div className="mx-auto max-w-lg rounded-2xl bg-slate-50 p-4 text-left dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs space-y-2">
              <p className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                Submission Receipt ({receiptApps.length})
              </p>
              {receiptApps.map((app) => (
                <div key={app.id} className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/50 dark:border-slate-700/50 last:border-0">
                  <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                    {app.jobTitle} ({app.company})
                  </span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">
                    {app.id}
                  </span>
                </div>
              ))}
            </div>
          )}

          {skippedJobs.length > 0 && (
            <div className="mx-auto max-w-lg rounded-2xl bg-amber-50 p-4 text-left dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
              <p className="font-bold mb-1">Skipped Duplicate / Unavailable Positions:</p>
              <ul className="list-disc pl-5 space-y-0.5">
                {skippedJobs.map((title, idx) => (
                  <li key={idx}>{title}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-600/30 hover:bg-indigo-700"
            >
              <span>View Dashboard Pipeline</span>
              <ArrowRight size={14} />
            </Link>
            <button
              type="button"
              onClick={() => setCheckoutComplete(false)}
              className="rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Dismiss Receipt
            </button>
          </div>
        </div>
      )}

      {/* Main Cart Content */}
      {cartItems.length === 0 ? (
        !checkoutComplete && (
          <div className="rounded-3xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-800">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 dark:bg-indigo-950/50">
              <ShoppingBag size={28} />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
              Your Application Basket is Empty
            </h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Browse open positions and click the basket icon to queue multiple roles for 1-click batch application.
            </p>
            <div className="mt-6">
              <Link
                to="/jobs"
                className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-indigo-700"
              >
                <span>Explore Vacancies</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items List */}
          <div className="lg:col-span-2 space-y-4">
            {cartItems.map((item) => (
              <div
                key={item.jobId}
                className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4 transition hover:border-indigo-200"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-2xl shadow-inner dark:bg-slate-800">
                      {item.logo || '🏢'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white truncate">
                        <Link to={`/jobs/${item.jobId}`} className="hover:text-indigo-600">
                          {item.title}
                        </Link>
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                        {item.company} • {item.location} ({item.workplaceType})
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemove(item.jobId, item.title)}
                    aria-label={`Remove ${item.title} from basket`}
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/40 shrink-0"
                    title="Remove position from basket"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    ${((item.minSalary || 0) / 1000).toFixed(0)}k - ${((item.maxSalary || 0) / 1000).toFixed(0)}k / yr
                  </span>
                  <span>•</span>
                  <span>{item.type}</span>
                  <span>•</span>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700 font-medium dark:bg-indigo-950 dark:text-indigo-300">
                    {item.category}
                  </span>
                </div>

                {/* Per-job customized note & resume */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`note-${item.jobId}`}
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Customized Pitch for {item.company} (Optional)
                    </label>
                    <input
                      id={`note-${item.jobId}`}
                      type="text"
                      value={item.coverNote || ''}
                      onChange={(e) => handleNoteChange(item.jobId, e.target.value)}
                      placeholder="e.g. Highlighted 3+ years in React state optimization..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`resume-${item.jobId}`}
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Resume File
                    </label>
                    <input
                      id={`resume-${item.jobId}`}
                      type="text"
                      value={item.customResume || ''}
                      onChange={(e) => handleResumeChange(item.jobId, e.target.value)}
                      placeholder="Resume_2026.pdf"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Checkout Summary Card */}
          <div>
            <div className="sticky top-24 rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Batch Application Summary
              </h2>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Queued Vacancies:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{cartItems.length}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Target Compensation Average:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    ${avgSalary.toLocaleString()} / yr
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Applicant Account:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                    {user ? user.name : 'Sign in required'}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                {!isAuthenticated ? (
                  <button
                    type="button"
                    onClick={openLoginModal}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-700 active:scale-95"
                  >
                    <LogIn size={15} />
                    <span>Sign In to Submit Basket ({cartItems.length})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBatchCheckout}
                    disabled={isSubmitting || cartItems.length === 0}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-700 disabled:opacity-50 active:scale-95"
                  >
                    <Send size={15} />
                    <span>
                      {isSubmitting
                        ? 'Dispatching Batch Applications...'
                        : `Checkout & Apply to All (${cartItems.length})`}
                    </span>
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-slate-50 p-3.5 text-[11px] text-slate-500 dark:bg-slate-800/40 leading-relaxed">
                <span className="font-bold text-slate-700 dark:text-slate-300">Fast-Track Guarantee:</span> Each company receives your tailored note and verified candidate profile in a single atomic transaction.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CartPage;
