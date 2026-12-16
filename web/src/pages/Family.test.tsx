import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Family from './Family';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'test@example.com', name: 'Test User', role: 'USER' },
    isAuthenticated: true,
    isLoading: false,
  }),
}));

const PROFILES = [
  {
    id: 'f1',
    name: 'Anita Sharma',
    relationship: 'Spouse',
    countryOfResidence: 'United Kingdom',
    residencyStatus: 'OCI',
    dateOfBirth: '1992-05-10',
  },
];

describe('Family Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({ profiles: PROFILES } as any);
  });

  it('renders heading and the add form', () => {
    render(<BrowserRouter><Family /></BrowserRouter>);
    expect(screen.getByRole('heading', { name: /Family Profiles/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add profile/i })).toBeInTheDocument();
  });

  it('lists profiles with a simulator shortcut', async () => {
    render(<BrowserRouter><Family /></BrowserRouter>);
    expect(await screen.findByText('Anita Sharma')).toBeInTheDocument();
    expect(screen.getByText(/United Kingdom · OCI/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Compare in simulator/i })).toBeInTheDocument();
  });

  it('navigates to a prefilled simulator for a member', async () => {
    render(<BrowserRouter><Family /></BrowserRouter>);
    await screen.findByText('Anita Sharma');
    fireEvent.click(screen.getByRole('button', { name: /Compare in simulator/i }));
    expect(window.location.pathname).toContain('/simulator');
    expect(window.location.search).toContain('country=United+Kingdom');
    expect(window.location.search).toContain('residency=OCI');
  });
});
