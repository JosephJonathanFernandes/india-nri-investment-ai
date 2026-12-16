import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Portfolio from './Portfolio';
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

const HOLDINGS = [
  {
    id: 'h1',
    name: 'HDFC Equity Fund',
    assetType: 'EQUITY_MF',
    accountType: 'NRE',
    units: 150,
    avgCost: 85.4,
    currentPrice: 112.6,
    purchaseDate: '2021-06-15',
  },
];

const SUMMARY = {
  holdingsCount: 1,
  pricedHoldings: 1,
  unpricedHoldings: 0,
  totalInvested: 12810,
  totalValue: 16890,
  unrealizedGain: 4080,
  unrealizedGainPercent: 31.85,
  allocationByAssetType: [
    { key: 'EQUITY_MF', label: 'Equity mutual fund', value: 16890, percent: 100 },
  ],
  allocationByAccount: [{ key: 'NRE', label: 'NRE', value: 16890, percent: 100 }],
  xirr: 0.2,
  xirrPercent: 20,
};

describe('Portfolio Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({ holdings: HOLDINGS, summary: SUMMARY } as any);
  });

  it('renders the page heading', () => {
    render(
      <BrowserRouter>
        <Portfolio />
      </BrowserRouter>
    );
    expect(screen.getByRole('heading', { name: /Portfolio Tracker/i })).toBeInTheDocument();
  });

  it('shows holdings and summary metrics', async () => {
    render(
      <BrowserRouter>
        <Portfolio />
      </BrowserRouter>
    );
    expect(await screen.findByText('HDFC Equity Fund')).toBeInTheDocument();
    expect(screen.getByText(/31.85%/)).toBeInTheDocument();
    expect(screen.getByText('20%')).toBeInTheDocument();
  });

  it('renders allocation sections', async () => {
    render(
      <BrowserRouter>
        <Portfolio />
      </BrowserRouter>
    );
    await screen.findByText('HDFC Equity Fund');
    expect(screen.getByText(/Allocation by asset type/)).toBeInTheDocument();
    expect(screen.getByText(/Allocation by account/)).toBeInTheDocument();
    expect(screen.getAllByText('Equity mutual fund').length).toBeGreaterThan(0);
  });

  it('offers add and CSV import controls', async () => {
    render(
      <BrowserRouter>
        <Portfolio />
      </BrowserRouter>
    );
    await screen.findByText('HDFC Equity Fund');
    expect(screen.getByRole('button', { name: /Add holding/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Import holdings/ })).toBeInTheDocument();
  });
});
