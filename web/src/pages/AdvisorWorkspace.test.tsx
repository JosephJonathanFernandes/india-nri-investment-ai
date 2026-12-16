import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import AdvisorWorkspace from './AdvisorWorkspace';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'adv1', email: 'advisor@nrisimplifier.local', name: 'Demo Advisor', role: 'ADVISOR' },
    isAuthenticated: true,
    isLoading: false,
  }),
}));

describe('Advisor Workspace Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockImplementation(async (path: string) => {
      if (path === '/advisor/invites') return { invites: [] } as any;
      if (path === '/advisor/clients')
        return {
          clients: [
            {
              id: 'link1',
              status: 'ACTIVE',
              client: { id: 'c1', name: 'Test User', email: 'test@example.com', role: 'USER' },
            },
          ],
        } as any;
      return {} as any;
    });
  });

  it('renders heading, invite form and client list for advisors', async () => {
    render(<BrowserRouter><AdvisorWorkspace /></BrowserRouter>);
    expect(screen.getByRole('heading', { name: /Advisor Workspace/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/client@example.com/)).toBeInTheDocument();
    expect(await screen.findByText('Test User')).toBeInTheDocument();
    expect(screen.getByText(/test@example.com/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Workspace/i })).toBeInTheDocument();
  });
});
