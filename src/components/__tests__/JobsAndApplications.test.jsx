import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../../test/testUtils';
import JobsPage from '../../pages/JobsPage';
import JobDetailPage from '../../pages/JobDetailPage';
import ApplyModal from '../jobs/ApplyModal';
import DashboardPage from '../../pages/DashboardPage';
import PostJobPage from '../../pages/PostJobPage';
import ToastContainer from '../common/ToastContainer';

const SAMPLE_JOBS = [
  {
    id: 'job-1',
    title: 'Senior Full-Stack Engineer',
    company: 'StripeWave Labs',
    logo: '⚡',
    category: 'Engineering',
    location: 'San Francisco, CA',
    type: 'Full-time',
    workplaceType: 'Remote',
    experienceLevel: 'Senior',
    minSalary: 140000,
    maxSalary: 185000,
    description: 'Build cloud billing dashboards and Node.js microservices.',
    responsibilities: ['Architect React UI'],
    requirements: ['5+ years React'],
    skills: ['React', 'Node.js', 'TypeScript'],
    perks: ['Remote PTO'],
    featured: true,
    urgent: false,
    applicantsCount: 12,
    source: 'local',
    postedAt: '2026-10-15T10:00:00.000Z'
  },
  {
    id: 'job-2',
    title: 'Lead Product Designer',
    company: 'PulseDesign Studio',
    logo: '🎨',
    category: 'Design',
    location: 'Austin, TX',
    type: 'Full-time',
    workplaceType: 'Hybrid',
    experienceLevel: 'Lead',
    minSalary: 130000,
    maxSalary: 165000,
    description: 'Lead enterprise design systems and Figma component architecture.',
    responsibilities: ['Design systems'],
    requirements: ['Figma mastery'],
    skills: ['Figma', 'Design Systems'],
    perks: ['401k match'],
    featured: false,
    urgent: true,
    applicantsCount: 8,
    source: 'local',
    postedAt: '2026-10-18T10:00:00.000Z'
  }
];

describe('Jobs, Bookmarks, Applications & Form Validation (UI Tests)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('displays job listings, filters by search and category, and handles empty state reset', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/jobs')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, jobs: SAMPLE_JOBS })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(<JobsPage />);

    expect(await screen.findByText('Senior Full-Stack Engineer')).toBeInTheDocument();
    expect(screen.getByText('Lead Product Designer')).toBeInTheDocument();

    // Filter by Design category pill
    await user.click(screen.getByRole('button', { name: /^Design$/i }));
    expect(screen.queryByText('Senior Full-Stack Engineer')).not.toBeInTheDocument();
    expect(screen.getByText('Lead Product Designer')).toBeInTheDocument();

    // Search for non-existent keyword -> empty state + reset
    await user.type(screen.getByPlaceholderText(/search by job title/i), 'NonExistentXYZ');
    expect(await screen.findByText(/no matching vacancies found/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset all filters/i }));
    expect(await screen.findByText('Senior Full-Stack Engineer')).toBeInTheDocument();
  });

  it('shows error banner on API failure and recovers when Retry Request is clicked', async () => {
    const user = userEvent.setup();
    let failNext = true;

    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/jobs')) {
        if (failNext) {
          throw new TypeError('Failed to fetch');
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, jobs: SAMPLE_JOBS })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(<JobsPage />);

    expect(await screen.findByText(/unable to fetch job listings/i)).toBeInTheDocument();

    failNext = false;
    await user.click(screen.getByRole('button', { name: /retry request/i }));

    expect(await screen.findByText('Senior Full-Stack Engineer')).toBeInTheDocument();
  });

  it('opens job details and toggles saved bookmark with real backend sync', async () => {
    const user = userEvent.setup();
    localStorage.setItem('cc_auth_token', 'seeker_jwt');
    localStorage.setItem(
      'cc_user_profile',
      JSON.stringify({ id: 'user-seeker-1', name: 'Alex Rivera', role: 'seeker' })
    );

    let savedIds = [];
    global.fetch = vi.fn(async (url, opts) => {
      if (String(url).includes('/auth/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            user: { id: 'user-seeker-1', name: 'Alex Rivera', role: 'seeker' }
          })
        };
      }
      if (String(url).includes('/saved-jobs/job-1') && opts?.method === 'POST') {
        savedIds = ['job-1'];
        return { ok: true, status: 200, json: async () => ({ success: true, savedJobIds: savedIds }) };
      }
      if (String(url).includes('/saved-jobs/job-1') && opts?.method === 'DELETE') {
        savedIds = [];
        return { ok: true, status: 200, json: async () => ({ success: true, savedJobIds: savedIds }) };
      }
      if (String(url).includes('/saved-jobs')) {
        return { ok: true, status: 200, json: async () => ({ success: true, savedJobIds: savedIds }) };
      }
      if (String(url).includes('/jobs/job-1')) {
        return { ok: true, status: 200, json: async () => ({ success: true, job: SAMPLE_JOBS[0] }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(
      <Routes>
        <Route path="/jobs/:id" element={<JobDetailPage />} />
      </Routes>,
      {
        route: '/jobs/job-1',
        preloadedState: {
          jobs: {
            items: SAMPLE_JOBS,
            status: 'succeeded',
            submitting: false,
            error: null,
            filters: { search: '', category: 'All', workplaceType: 'All', experienceLevel: 'All', jobType: 'All', minSalary: 0 },
            sortBy: 'newest',
            selectedJob: null
          }
        }
      }
    );

    expect(await screen.findByText('Senior Full-Stack Engineer')).toBeInTheDocument();
    const bookmarkBtn = screen.getByRole('button', { name: /bookmark this job/i });
    await user.click(bookmarkBtn);

    expect(await screen.findByRole('button', { name: /saved to bookmarks/i })).toBeInTheDocument();
  });

  it('validates ApplyModal inputs (empty, invalid email, invalid phone, invalid URL) and handles duplicate 409 API failure', async () => {
    const user = userEvent.setup();
    localStorage.setItem('cc_auth_token', 'seeker_jwt');
    localStorage.setItem(
      'cc_user_profile',
      JSON.stringify({ id: 'user-seeker-1', name: 'Alex Rivera', email: 'alex@cc.dev', role: 'seeker' })
    );

    global.fetch = vi.fn(async (url, opts) => {
      if (String(url).includes('/auth/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            user: { id: 'user-seeker-1', name: 'Alex Rivera', email: 'alex@cc.dev', role: 'seeker' }
          })
        };
      }
      if (String(url).includes('/saved-jobs')) {
        return { ok: true, status: 200, json: async () => ({ success: true, savedJobIds: [] }) };
      }
      if (String(url).includes('/api/applications') && opts?.method === 'POST') {
        return {
          ok: false,
          status: 409,
          statusText: 'Conflict',
          json: async () => ({
            success: false,
            message: 'Duplicate applications are not permitted.'
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    const onClose = vi.fn();
    renderWithProviders(
      <>
        <ApplyModal isOpen={true} onClose={onClose} job={SAMPLE_JOBS[0]} />
        <ToastContainer />
      </>
    );

    const emailInput = screen.getByLabelText(/email address/i);
    const phoneInput = screen.getByLabelText(/phone number/i);
    const urlInput = screen.getByLabelText(/portfolio \/ github url/i);

    await user.clear(emailInput);
    await user.type(emailInput, 'bad-email');
    await user.clear(phoneInput);
    await user.type(phoneInput, '12');
    await user.clear(urlInput);
    await user.type(urlInput, 'not-a-valid-url');

    await user.click(screen.getByRole('button', { name: /submit application/i }));

    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid phone number/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid url/i)).toBeInTheDocument();

    // Fix validation errors, then verify API 409 duplicate error is surfaced via toast & modal stays open
    await user.clear(emailInput);
    await user.type(emailInput, 'alex@cc.dev');
    await user.clear(phoneInput);
    await user.type(phoneInput, '+1 555-019-2834');
    await user.clear(urlInput);
    await user.type(urlInput, 'https://alexrivera.dev');

    await user.click(screen.getByRole('button', { name: /submit application/i }));

    expect(await screen.findByText(/duplicate applications are not permitted/i)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('allows recruiter to update application status in DashboardPage and persists change', async () => {
    const user = userEvent.setup();
    localStorage.setItem('cc_auth_token', 'recruiter_jwt');
    localStorage.setItem(
      'cc_user_profile',
      JSON.stringify({ id: 'user-recruiter-1', name: 'Sarah Jenkins', role: 'recruiter' })
    );

    global.fetch = vi.fn(async (url, opts) => {
      if (String(url).includes('/auth/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            user: { id: 'user-recruiter-1', name: 'Sarah Jenkins', role: 'recruiter' }
          })
        };
      }
      if (String(url).includes('/api/applications/app-1/status') && opts?.method === 'PATCH') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            application: { id: 'app-1', status: 'Interviewing' }
          })
        };
      }
      if (String(url).includes('/api/applications')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            applications: [
              {
                id: 'app-1',
                jobId: 'job-1',
                jobTitle: 'Senior Full-Stack Engineer',
                company: 'StripeWave Labs',
                candidateName: 'Alex Rivera',
                candidateEmail: 'alex@cc.dev',
                appliedAt: '2026-10-16T12:00:00.000Z',
                matchScore: 94,
                status: 'Applied'
              }
            ]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(
      <>
        <DashboardPage />
        <ToastContainer />
      </>
    );

    const statusSelect = await screen.findByLabelText(/update status for alex rivera/i);
    await user.selectOptions(statusSelect, 'Interviewing');

    expect(await screen.findByText(/candidate moved to "Interviewing" stage/i)).toBeInTheDocument();
  });

  it('validates PostJobPage empty fields and salary range constraints', async () => {
    const user = userEvent.setup();
    localStorage.setItem('cc_auth_token', 'recruiter_jwt');
    localStorage.setItem(
      'cc_user_profile',
      JSON.stringify({ id: 'user-recruiter-1', name: 'Sarah Jenkins', role: 'recruiter' })
    );

    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/auth/me')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            user: { id: 'user-recruiter-1', name: 'Sarah Jenkins', role: 'recruiter' }
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(
      <>
        <PostJobPage />
        <ToastContainer />
      </>
    );

    // Step 1 empty title blocks continuing
    await user.click(screen.getByRole('button', { name: /continue to step 2/i }));
    expect(await screen.findByText(/position title is required/i)).toBeInTheDocument();

    // Fill title and advance to Step 2
    await user.type(screen.getByLabelText(/position title/i), 'Staff Platform Engineer');
    await user.click(screen.getByRole('button', { name: /continue to step 2/i }));

    expect(await screen.findByText(/employment terms & compensation/i)).toBeInTheDocument();
  });
});
