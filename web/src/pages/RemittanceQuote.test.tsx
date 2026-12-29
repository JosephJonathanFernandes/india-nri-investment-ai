import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RemittanceQuote from './RemittanceQuote';
import { api } from '@/lib/api';
import { AuthProvider } from '@/context/AuthContext';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

function renderPage() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/remittance/quote/test-token']}>
        <Routes>
          <Route path="/remittance/quote/:token" element={<RemittanceQuote />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Remittance Quote Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders a verified quote snapshot', async () => {
    vi.mocked(api.get).mockResolvedValue({
      verified: true,
      mode: 'receive',
      amount: 500000,
      fromCurrency: 'USD',
      toCurrency: 'INR',
      midRate: 83.5,
      version: '2026.2-illustrative',
      bestChannelId: 'broker-fx',
      rows: [
        { channelId: 'broker-fx', label: 'Brokerage FX transfer', receivedInr: 500000, totalCostInr: 4801, costPercent: 0.95, sendAmount: 6054.32, savingsVsWorstInr: 9000 },
      ],
      issuedAt: '2026-12-29T00:00:00.000Z',
    } as any);

    renderPage();
    expect(await screen.findByText(/Verified/)).toBeInTheDocument();
    expect(screen.getByText(/Brokerage FX transfer/)).toBeInTheDocument();
    expect(screen.getByText(/Target ₹5,00,000/)).toBeInTheDocument();
  });

  it('shows an invalid state for a bad token', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('invalid'));
    renderPage();
    expect(await screen.findByText(/invalid or expired/)).toBeInTheDocument();
  });
});
