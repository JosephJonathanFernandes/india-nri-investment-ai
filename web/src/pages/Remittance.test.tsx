import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Remittance from './Remittance';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', email: 'test@example.com', name: 'Test User', role: 'USER' },
    isAuthenticated: true,
    isLoading: false,
    logout: vi.fn(),
  }),
}));

const COMPARISON = {
  version: '2026.1-illustrative',
  mode: 'send',
  amount: 5000,
  fromCurrency: 'USD',
  toCurrency: 'INR',
  midRate: 83.5,
  bestChannelId: 'broker-fx',
  rows: [
    {
      channelId: 'broker-fx',
      label: 'Brokerage FX transfer',
      note: 'Requires a brokerage account.',
      feeInr: 4175,
      fxMarkupCostInr: 626,
      totalCostInr: 4801,
      receivedInr: 412699,
      effectiveRate: 82.54,
      costPercent: 1.15,
    },
  ],
  assumptions: ['Mid-market rates are illustrative.'],
  disclaimer: 'Educational only.',
};

describe('Remittance Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockImplementation(async (url: string) =>
      url.includes('currencies') ? ({ currencies: ['USD', 'EUR'] } as any) : ({} as any)
    );
    vi.mocked(api.post).mockResolvedValue({ comparison: COMPARISON } as any);
  });

  it('renders channels with the best-value badge', async () => {
    render(<BrowserRouter><Remittance /></BrowserRouter>);
    expect(await screen.findByText(/Brokerage FX transfer/)).toBeInTheDocument();
    expect(screen.getByText(/Best value/)).toBeInTheDocument();
    expect(screen.getByText(/Educational only/)).toBeInTheDocument();
  });

  it('renders reverse (receive-target) mode', async () => {
    vi.mocked(api.post).mockResolvedValue({
      comparison: {
        ...COMPARISON,
        mode: 'receive',
        amount: 500000,
        rows: [
          { ...COMPARISON.rows[0], sendAmount: 6054.32, savingsVsWorstInr: 12345, receivedInr: 500000 },
        ],
      },
    } as any);
    render(<BrowserRouter><Remittance /></BrowserRouter>);
    expect(await screen.findByText(/6,054\.32 USD/)).toBeInTheDocument();
    expect(screen.getByText(/Saves vs priciest channel/)).toBeInTheDocument();
  });
});
