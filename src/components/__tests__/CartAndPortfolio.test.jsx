import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/testUtils';
import CartPage from '../../pages/CartPage';
import PortfolioContact from '../portfolio/PortfolioContact';
import PostJobPage from '../../pages/PostJobPage';
import ToastContainer from '../common/ToastContainer';

describe('CartPage, PortfolioContact & PostJobPage Salary/Error Workflows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('allows candidate to edit cover note, remove item, and submit batch applications from CartPage', async () => {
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
      if (String(url).includes('/applications/batch') && opts?.method === 'POST') {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            message: 'Successfully submitted 1 application(s).',
            applications: [
              { id: 'app-batch-1', jobId: 'job-1', jobTitle: 'Senior Engineer', company: 'StripeWave' }
            ],
            skippedJobs: []
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(
      <>
        <CartPage />
        <ToastContainer />
      </>,
      {
        preloadedState: {
          cart: {
            items: [
              {
                jobId: 'job-1',
                title: 'Senior Engineer',
                company: 'StripeWave',
                location: 'Remote',
                workplaceType: 'Remote',
                type: 'Full-time',
                category: 'Engineering',
                minSalary: 140000,
                maxSalary: 180000,
                coverNote: '',
                customResume: 'Alex_Resume.pdf'
              },
              {
                jobId: 'job-2',
                title: 'UI Designer',
                company: 'PulseDesign',
                location: 'Austin, TX',
                workplaceType: 'Hybrid',
                type: 'Full-time',
                category: 'Design',
                minSalary: 110000,
                maxSalary: 140000,
                coverNote: '',
                customResume: 'Alex_Resume.pdf'
              }
            ],
            lastCheckedOut: null
          }
        }
      }
    );

    // Remove second item
    await user.click(screen.getByRole('button', { name: /remove ui designer from basket/i }));
    expect(screen.queryByText('UI Designer')).not.toBeInTheDocument();

    // Update cover note for first item
    const noteInput = screen.getByLabelText(/customized pitch for stripewave/i);
    await user.type(noteInput, 'Strong React and Node.js background');

    // Submit batch checkout
    await user.click(screen.getByRole('button', { name: /checkout & apply to all \(1\)/i }));

    expect(await screen.findByText(/batch applications submitted!/i)).toBeInTheDocument();
    expect(screen.getByText('app-batch-1')).toBeInTheDocument();
  });

  it('validates PortfolioContact form fields and handles API failure cleanly', async () => {
    const user = userEvent.setup();

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ success: false, message: 'Database unavailable' })
    });

    renderWithProviders(
      <>
        <PortfolioContact />
        <ToastContainer />
      </>
    );

    // Empty name & email should show validation errors
    await user.click(screen.getByRole('button', { name: /send direct inquiry/i }));
    expect(await screen.findByText(/please enter your name or recruiter title/i)).toBeInTheDocument();
    expect(screen.getByText(/work email is required/i)).toBeInTheDocument();

    // Fill invalid email
    await user.type(screen.getByLabelText(/your name \/ title/i), 'Sarah Jenkins');
    await user.type(screen.getByLabelText(/corporate email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/company name/i), 'TechWave');
    await user.click(screen.getByRole('button', { name: /send direct inquiry/i }));
    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();

    // Fix email -> hits mocked 500 -> error toast surfaced
    const emailInput = screen.getByLabelText(/corporate email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'sarah@techwave.io');
    await user.click(screen.getByRole('button', { name: /send direct inquiry/i }));

    expect(await screen.findByText(/database unavailable/i)).toBeInTheDocument();
  });

  it('blocks advancing Step 2 in PostJobPage when minSalary exceeds maxSalary', async () => {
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

    await user.type(screen.getByLabelText(/position title/i), 'Principal React Engineer');
    await user.click(screen.getByRole('button', { name: /continue to step 2/i }));

    const minSlider = await screen.findByLabelText(/minimum annual salary floor/i);
    const maxSlider = screen.getByLabelText(/maximum annual salary ceiling/i);

    fireEvent.change(maxSlider, { target: { value: '80000' } });
    fireEvent.change(minSlider, { target: { value: '150000' } });

    expect(await screen.findByText(/min salary cannot exceed max salary/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /continue to step 3/i }));
    expect(await screen.findByText(/invalid salary bounds/i)).toBeInTheDocument();
  });
});
