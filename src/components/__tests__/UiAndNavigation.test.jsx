import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/testUtils';
import Navbar from '../common/Navbar';
import Modal from '../common/Modal';
import ConnectionBanner from '../common/ConnectionBanner';
import ToastContainer from '../common/ToastContainer';

describe('UI Components, Theme, Notifications, Modal & Connection Banner', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
  });

  it('toggles light/dark theme and persists preference to localStorage', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);

    const themeBtn = screen.getByRole('button', { name: /switch to dark mode/i });
    await user.click(themeBtn);

    expect(localStorage.getItem('cc_theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightBtn = screen.getByRole('button', { name: /switch to light mode/i });
    await user.click(lightBtn);

    expect(localStorage.getItem('cc_theme')).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('toggles mobile navigation drawer and navigates cleanly', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);

    const menuTrigger = screen.getByRole('button', { name: /open navigation menu/i });
    await user.click(menuTrigger);

    expect(screen.getByRole('button', { name: /close navigation menu/i })).toBeInTheDocument();
    expect(screen.getAllByText(/explore jobs/i).length).toBeGreaterThanOrEqual(2);
  });

  it('handles NotificationCenter mark all read and clear all actions', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Navbar />);

    await user.click(screen.getByRole('button', { name: /open notifications/i }));
    expect(screen.getByText(/notifications/i)).toBeInTheDocument();
    expect(screen.getByText(/2 unread/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(screen.queryByText(/unread/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear all/i }));
    expect(screen.getByText(/no notifications to display/i)).toBeInTheDocument();
  });

  it('opens and closes Modal via close button and Escape key', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderWithProviders(
      <Modal isOpen={true} onClose={onClose} title="Test Modal Title">
        <p>Modal body content</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Test Modal Title')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /close modal/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('shows ConnectionBanner when disconnected and recovers on Retry Connection', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/health')) {
        return { ok: true, status: 200, json: async () => ({ status: 'healthy' }) };
      }
      if (String(url).includes('/api/jobs')) {
        return { ok: true, status: 200, json: async () => ({ success: true, jobs: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true }) };
    });

    renderWithProviders(
      <>
        <ConnectionBanner />
        <ToastContainer />
      </>,
      {
        preloadedState: {
          asyncState: {
            latencyMs: 0,
            simulateError: false,
            errorMessage: '',
            connectionStatus: 'disconnected',
            lastError: 'Unable to reach backend server',
            lastCheckedAt: null,
            requestHistory: []
          }
        }
      }
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/backend disconnected/i);
    await user.click(screen.getByRole('button', { name: /retry connection/i }));

    expect(await screen.findByText(/backend disconnected/i).catch(() => null)).toBeNull();
  });
});
