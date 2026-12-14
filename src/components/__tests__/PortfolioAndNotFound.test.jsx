import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../../test/testUtils';
import PortfolioLayout from '../portfolio/PortfolioLayout';
import PortfolioOverview from '../portfolio/PortfolioOverview';
import PortfolioProjects from '../portfolio/PortfolioProjects';
import PortfolioExperience from '../portfolio/PortfolioExperience';
import PortfolioSkills from '../portfolio/PortfolioSkills';
import PortfolioResume from '../portfolio/PortfolioResume';
import NotFoundPage from '../../pages/NotFoundPage';
import DashboardPage from '../../pages/DashboardPage';
import ToastContainer from '../common/ToastContainer';

const MOCK_SKILLS = [
  { name: 'React.js', level: 95, category: 'Frontend', endorsements: 48 },
  { name: 'Node.js & Express', level: 82, category: 'Backend', endorsements: 28 }
];

describe('Portfolio Sub-Routes, NotFoundPage & Recruiter Inquiries (UI Tests)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders PortfolioLayout with nested PortfolioOverview content', () => {
    renderWithProviders(
      <Routes>
        <Route path="/portfolio" element={<PortfolioLayout />}>
          <Route index element={<PortfolioOverview />} />
        </Route>
      </Routes>,
      { route: '/portfolio' }
    );

    expect(screen.getByRole('heading', { name: /alex rivera/i })).toBeInTheDocument();
    expect(screen.getByText(/professional biography/i)).toBeInTheDocument();
    expect(screen.getByText(/education & credentials/i)).toBeInTheDocument();
    expect(screen.getByText(/university of california, berkeley/i)).toBeInTheDocument();
  });

  it('filters PortfolioProjects by tech tag and opens/closes Architecture modal', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioProjects />);

    expect(screen.getByText(/devcollab: real-time pair programming canvas/i)).toBeInTheDocument();
    expect(screen.getByText(/nexus ui: accessible design system/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^TypeScript$/i }));
    expect(screen.queryByText(/devcollab/i)).not.toBeInTheDocument();
    expect(screen.getByText(/nexus ui/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /deep architecture breakdown/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/engineering innovations/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /close modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders PortfolioExperience timeline milestones', () => {
    renderWithProviders(<PortfolioExperience />);

    expect(screen.getByRole('heading', { name: /professional experience/i })).toBeInTheDocument();
    expect(screen.getByText(/veloce digital systems/i)).toBeInTheDocument();
    expect(screen.getByText(/technovus solutions/i)).toBeInTheDocument();
  });

  it('loads PortfolioSkills from API, filters categories, endorses skill, and rolls back on failure', async () => {
    const user = userEvent.setup();
    let failEndorse = false;

    global.fetch = vi.fn(async (url, opts) => {
      if (String(url).includes('/portfolio/skills') && opts?.method === 'POST') {
        if (failEndorse) {
          return {
            ok: false,
            status: 500,
            statusText: 'Internal Server Error',
            json: async () => ({ success: false, message: 'Endorsement write failed' })
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            skill: { name: 'React.js', level: 95, category: 'Frontend', endorsements: 49 }
          })
        };
      }
      if (String(url).includes('/portfolio/skills')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, skills: MOCK_SKILLS })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(
      <>
        <PortfolioSkills />
        <ToastContainer />
      </>
    );

    expect(await screen.findByText('React.js')).toBeInTheDocument();
    expect(screen.getByText('48 Endorsements')).toBeInTheDocument();

    // Filter to Backend
    await user.click(screen.getByRole('button', { name: /^Backend$/i }));
    expect(screen.queryByText('React.js')).not.toBeInTheDocument();
    expect(screen.getByText('Node.js & Express')).toBeInTheDocument();

    // Back to All and endorse React.js -> persists 49
    await user.click(screen.getByRole('button', { name: /^All$/i }));
    const endorseButtons = screen.getAllByRole('button', { name: /endorse/i });
    await user.click(endorseButtons[0]);

    expect(await screen.findByText('49 Endorsements')).toBeInTheDocument();

    // Next endorse fails -> rolls back to 49 and shows error toast
    failEndorse = true;
    await user.click(screen.getAllByRole('button', { name: /endorse/i })[0]);
    expect(await screen.findByText(/endorsement write failed/i)).toBeInTheDocument();
    expect(screen.getByText('49 Endorsements')).toBeInTheDocument();
  });

  it('renders PortfolioResume with print and ATS download actions', async () => {
    const user = userEvent.setup();
    window.print = vi.fn();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-resume');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-resume');
    }

    renderWithProviders(
      <>
        <PortfolioResume />
        <ToastContainer />
      </>
    );

    expect(screen.getByText(/executive summary/i)).toBeInTheDocument();
    expect(screen.getByText(/core technical competencies/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /print/i }));
    expect(window.print).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /download ats file/i }));
    expect(await screen.findByText(/downloading ats resume/i)).toBeInTheDocument();
  });

  it('renders NotFoundPage with navigation links back to Home and Jobs', () => {
    renderWithProviders(<NotFoundPage />);

    expect(screen.getByText(/error 404/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /return home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /browse all jobs/i })).toHaveAttribute('href', '/jobs');
  });

  it('allows recruiters to view incoming Portfolio Inquiries in DashboardPage', async () => {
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
      if (String(url).includes('/api/applications')) {
        return { ok: true, status: 200, json: async () => ({ success: true, applications: [] }) };
      }
      if (String(url).includes('/api/contact')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            inquiries: [
              {
                id: 'inq-1',
                recruiter_name: 'Elena Vance',
                work_email: 'elena@summit.io',
                company_name: 'Summit Labs',
                role_offered: 'Principal Frontend Architect',
                job_type: 'Full-time',
                estimated_salary: '$190,000',
                message: 'We reviewed your portfolio and would love to arrange an executive chat.',
                created_at: '2026-10-20T10:00:00.000Z'
              }
            ]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(<DashboardPage />);

    const tabBtn = await screen.findByRole('button', { name: /portfolio inquiries \(1\)/i });
    await user.click(tabBtn);

    expect(await screen.findByText(/principal frontend architect/i)).toBeInTheDocument();
    expect(screen.getByText(/summit labs/i)).toBeInTheDocument();
    expect(screen.getByText(/elena@summit\.io/i)).toBeInTheDocument();
  });
});
