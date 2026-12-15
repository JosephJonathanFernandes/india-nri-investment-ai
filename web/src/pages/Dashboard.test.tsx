import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Dashboard from './Dashboard';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

// Dashboard is auth-gated: provide a signed-in user so the main content renders.
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'test@example.com', name: 'Test User', role: 'USER' },
    profile: {
      countryOfResidence: 'United States',
      residencyStatus: 'NRI',
      completedOnboarding: true,
    },
    fetchProfile: vi.fn(),
    isAuthenticated: true,
    isLoading: false,
  }),
}));

describe('Dashboard Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({ checks: [] } as any);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('greets the signed-in user', async () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(await screen.findByText(/Welcome back, Test User/)).toBeInTheDocument();
  });

  it('renders investment category cards', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(screen.getByText(/Indian Mutual Funds/)).toBeInTheDocument();
    expect(screen.getByText(/Listed Indian Equities/)).toBeInTheDocument();
  });

  it('renders quick actions section', () => {
    render(
      <BrowserRouter>
        <Dashboard />
      </BrowserRouter>
    );
    expect(screen.getByText(/Quick actions/)).toBeInTheDocument();
  });
});
