import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Login from './Login';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

const verifyMfa = vi.fn(async () => undefined);
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    login: vi.fn(async () => ({ mfaRequired: true, mfaToken: 'mfa-challenge-token' })),
    verifyMfa,
    isLoading: false,
  }),
}));

function renderPage() {
  return render(
    <BrowserRouter>
      <Login />
    </BrowserRouter>
  );
}

describe('Login MFA step', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  function clickFormSignIn() {
    // Navbar also renders a "Sign in" button; the form submit is the last match.
    const buttons = screen.getAllByRole('button', { name: /^Sign in$/i });
    fireEvent.click(buttons[buttons.length - 1]);
  }

  it('shows the authenticator step after password when MFA is required', async () => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText(/you@example.com/), {
      target: { value: 'mfa@example.com' },
    });
    clickFormSignIn();

    expect(await screen.findByText(/Password accepted/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('123456')).toBeTruthy();
  });

  it('submits the entered code through verifyMfa', async () => {
    renderPage();
    clickFormSignIn();
    await screen.findByText(/Password accepted/i);

    fireEvent.change(screen.getByPlaceholderText('123456'), { target: { value: '654321' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & sign in/i }));

    expect(verifyMfa).toHaveBeenCalledWith('mfa-challenge-token', { code: '654321' });
  });
});
