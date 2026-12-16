import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Goals from './Goals';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'test@example.com', name: 'Test User', role: 'USER' },
    profile: { countryOfResidence: 'United States', residencyStatus: 'NRI' },
    isAuthenticated: true,
    isLoading: false,
  }),
}));

const GOALS = [
  {
    id: 'g1',
    name: 'Retirement corpus',
    targetAmount: 10000000,
    currentAmount: 500000,
    monthlyContribution: 30000,
    expectedReturnPct: 12,
    targetDate: '2036-01-01',
    suggestedCategories: ['Indian Mutual Funds'],
    projection: {
      monthsRemaining: 120,
      yearsRemaining: 10,
      requiredMonthlyContribution: 43500,
      projectedCorpus: 8000000,
      shortfall: 2000000,
      onTrack: false,
      progressPercent: 5,
      horizonLabel: 'LONG',
      suggestion: 'Long horizon: equity exposure has time to compound.',
    },
    eligibilityPreview: [
      { category: 'Indian Mutual Funds', outcome: 'POTENTIALLY_ELIGIBLE', label: 'Potentially eligible' },
    ],
  },
];

describe('Goals Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({ goals: GOALS } as any);
  });

  it('renders the page heading and create form', () => {
    render(<BrowserRouter><Goals /></BrowserRouter>);
    expect(screen.getByRole('heading', { name: /Goal Planner/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create goal/i })).toBeInTheDocument();
  });

  it('shows a goal with projection and eligibility preview', async () => {
    render(<BrowserRouter><Goals /></BrowserRouter>);
    expect(await screen.findByText('Retirement corpus')).toBeInTheDocument();
    expect(screen.getByText(/Needs more/)).toBeInTheDocument();
    expect(screen.getByText(/Potentially eligible/)).toBeInTheDocument();
    expect(screen.getByText(/Required \/ month/)).toBeInTheDocument();
  });
});
