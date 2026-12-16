import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import CapitalGains from './CapitalGains';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

const REPORT_FIXTURE = {
  version: '2026.1-illustrative',
  available: true,
  financialYear: null,
  lots: [
    {
      label: 'Equity mutual fund lot',
      assetType: 'EQUITY_MF',
      holdingDays: 880,
      holdingMonths: 28.9,
      classification: 'LONG_TERM',
      gain: 300000,
      rateLabel: 'Long-term equity (illustrative 12.5%)',
      notes: [],
    },
  ],
  totals: {
    proceeds: 800000,
    cost: 500000,
    netGains: 300000,
    shortTermEquityGains: 0,
    longTermEquityGains: 300000,
    longTermPropertyGains: 0,
    slabTaxedGains: 0,
    equityLtcgExemption: 125000,
    taxableLongTermEquity: 175000,
    estimatedTaxBeforeCess: 21875,
    cess: 875,
    estimatedTax: 22750,
    tdsPaid: 0,
    netTaxPayable: 22750,
  },
  dtaa: { country: null, note: 'Treaty note.', documents: ['Tax Residency Certificate (TRC)'] },
  repatriation: {
    accountRoute: 'NRE proceeds are generally repatriable.',
    steps: ['Confirm the account route.', 'File Form 15CA.'],
    documents: ['Form 15CA acknowledgment and Form 15CB CA certificate'],
    limits: 'USD 1 million per financial year from NRO accounts.',
  },
  assumptions: ['Amounts are in INR.'],
  limitations: ['Educational illustration only.'],
};

describe('Capital Gains Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders the form with one lot', () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <CapitalGains />
        </BrowserRouter>
      </AuthProvider>
    );
    expect(
      screen.getByRole('heading', { name: /Capital Gains & Repatriation Report/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Lot 1 purchase value/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Lot 1 sale date/)).toBeInTheDocument();
  });

  it('adds another lot', () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <CapitalGains />
        </BrowserRouter>
      </AuthProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: /Add lot/i }));
    expect(screen.getByLabelText(/Lot 2 purchase value/)).toBeInTheDocument();
  });

  it('renders the estimated report after submitting', async () => {
    vi.mocked(api.post).mockResolvedValue({ report: REPORT_FIXTURE } as any);

    render(
      <AuthProvider>
        <BrowserRouter>
          <CapitalGains />
        </BrowserRouter>
      </AuthProvider>
    );

    fireEvent.change(screen.getByLabelText(/Lot 1 purchase value/), { target: { value: '500000' } });
    fireEvent.change(screen.getByLabelText(/Lot 1 sale value/), { target: { value: '800000' } });
    fireEvent.change(screen.getByLabelText(/Lot 1 purchase date/), { target: { value: '2020-01-01' } });
    fireEvent.change(screen.getByLabelText(/Lot 1 sale date/), { target: { value: '2022-06-01' } });

    fireEvent.click(screen.getByRole('button', { name: /Estimate tax & repatriation/i }));

    expect(await screen.findByText(/Illustrative summary/i)).toBeInTheDocument();
    expect(screen.getByText(/Repatriation checklist/i)).toBeInTheDocument();
    expect(screen.getByText(/DTAA \/ foreign tax credit/i)).toBeInTheDocument();
    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      '/capital-gains/report',
      expect.objectContaining({
        lots: [expect.objectContaining({ purchaseValue: 500000, saleValue: 800000 })],
      })
    );
  });
});
