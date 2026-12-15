import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import Simulator from './Simulator';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

function renderPage() {
  return render(
    <AuthProvider>
      <BrowserRouter>
        <Simulator />
      </BrowserRouter>
    </AuthProvider>
  );
}

const SCENARIO_RESULT = (label: string, country: string, outcome: string, summary: string) => ({
  label,
  input: {
    countryOfResidence: country,
    residencyStatus: 'NRI',
    category: 'Indian Mutual Funds',
    repatriationPreference: null,
    investmentAmount: null,
    existingBanking: [],
  },
  overallOutcome: outcome,
  overallLabel: outcome,
  unresolved: false,
  summary,
  conflicts: [],
  missingInputs: [],
  rulesConsidered: 2,
  results: [
    {
      ruleId: 'MF-US-001',
      category: 'Indian Mutual Funds',
      outcome,
      label: outcome,
      explanation: 'Example rule explanation.',
    },
  ],
});

describe('Simulator Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({
      categories: [{ name: 'Indian Mutual Funds' }, { name: 'Fixed Deposits' }],
    } as any);
  });

  it('renders the page heading and scenario cards', () => {
    renderPage();
    expect(screen.getByText(/What-if Scenario Simulator/i)).toBeInTheDocument();
    expect(screen.getAllByLabelText(/Scenario label/i).length).toBe(2);
  });

  it('renders the run comparison button', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /Run comparison/i })).toBeInTheDocument();
  });

  it('shows results and highlights divergence after running', async () => {
    vi.mocked(api.post).mockResolvedValue({
      scenarios: [
        SCENARIO_RESULT('US NRI', 'United States', 'POTENTIALLY_ELIGIBLE', 'May be available.'),
        SCENARIO_RESULT('Canada NRI', 'Canada', 'VERIFICATION_REQUIRED', 'Needs verification.'),
      ],
      evaluatedAt: new Date().toISOString(),
    } as any);

    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Run comparison/i }));

    expect(await screen.findByText(/Profiles diverge/i)).toBeInTheDocument();
    expect(screen.getByText('US NRI')).toBeInTheDocument();
    expect(screen.getByText('Canada NRI')).toBeInTheDocument();
    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      '/eligibility/simulate',
      expect.objectContaining({ category: 'Indian Mutual Funds' })
    );
  });
});
