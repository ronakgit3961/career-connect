import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../../test/testUtils';
import Navbar from '../common/Navbar';
import ProtectedRoute from '../common/ProtectedRoute';

describe('Authentication & Protected Route Workflows (UI Tests)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('logs in with valid credentials, persists JWT, and logs out cleanly', async () => {
    const user = userEvent.setup();

    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/auth/login')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            token: 'valid_jwt_token_123',
            user: {
              id: 'user-seeker-1',
              name: 'Alex Rivera',
              email: 'alex.rivera@careerconnect.dev',
              role: 'seeker',
              title: 'Full-Stack Software Engineer'
            }
          })
        };
      }
      if (String(url).includes('/saved-jobs')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, savedJobIds: ['job-1'] })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(<Navbar />);

    // Open login modal from Navbar
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'alex.rivera@careerconnect.dev');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in securely/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(localStorage.getItem('cc_auth_token')).toBe('valid_jwt_token_123');
    expect(screen.getByRole('button', { name: /account menu/i })).toBeInTheDocument();

    // Open account menu and sign out
    await user.click(screen.getByRole('button', { name: /account menu/i }));
    await user.click(screen.getByRole('menuitem', { name: /sign out/i }));

    await waitFor(() => {
      expect(localStorage.getItem('cc_auth_token')).toBeNull();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
  });

  it('displays server error on login with invalid credentials', async () => {
    const user = userEvent.setup();

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({
        success: false,
        message: 'Invalid email or password.'
      })
    });

    renderWithProviders(<Navbar />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await user.type(screen.getByLabelText(/email address/i), 'wrong@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in securely/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(localStorage.getItem('cc_auth_token')).toBeNull();
  });

  it('validates registration form and registers a new recruiter account', async () => {
    const user = userEvent.setup();

    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/auth/register')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            token: 'new_recruiter_jwt',
            user: {
              id: 'user-rec-99',
              name: 'Jordan Taylor',
              email: 'jordan@acme.io',
              role: 'recruiter',
              company: 'Acme Tech'
            }
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(<Navbar />);

    await user.click(screen.getByRole('button', { name: /register/i }));

    // Empty submit shows validation message
    await user.click(screen.getByRole('button', { name: /create account/i, hidden: false }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/full name/i);

    await user.type(screen.getByLabelText(/full name/i), 'Jordan Taylor');
    await user.click(screen.getByRole('button', { name: /^recruiter$/i }));
    await user.type(screen.getByLabelText(/email address/i), 'jordan@acme.io');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(localStorage.getItem('cc_auth_token')).toBe('new_recruiter_jwt');
    });
  });

  it('blocks candidate users from recruiter-only ProtectedRoute and allows verified recruiters', async () => {
    // 1. Authenticated candidate is blocked
    localStorage.setItem('cc_auth_token', 'seeker_token');
    localStorage.setItem(
      'cc_user_profile',
      JSON.stringify({ id: 'user-seeker-1', name: 'Alex Rivera', role: 'seeker' })
    );

    global.fetch = vi.fn(async (url) => {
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
      if (String(url).includes('/saved-jobs')) {
        return { ok: true, status: 200, json: async () => ({ success: true, savedJobIds: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    const { unmount } = renderWithProviders(
      <Routes>
        <Route
          path="/post-job"
          element={
            <ProtectedRoute allowedRoles={['recruiter']}>
              <div>Secret Recruiter Publisher</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { route: '/post-job' }
    );

    expect(await screen.findByText(/recruiter access required/i)).toBeInTheDocument();
    expect(screen.queryByText('Secret Recruiter Publisher')).not.toBeInTheDocument();
    unmount();

    // 2. Authenticated recruiter is granted access
    localStorage.setItem('cc_auth_token', 'recruiter_token');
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
      <Routes>
        <Route
          path="/post-job"
          element={
            <ProtectedRoute allowedRoles={['recruiter']}>
              <div>Secret Recruiter Publisher</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { route: '/post-job' }
    );

    expect(await screen.findByText('Secret Recruiter Publisher')).toBeInTheDocument();
  });
});
