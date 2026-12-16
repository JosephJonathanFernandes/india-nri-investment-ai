import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import ComplianceCalendar from './ComplianceCalendar';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

describe('Compliance Calendar Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({
      events: [
        {
          id: 'itr-filing',
          title: 'Income tax return (ITR) filing',
          description: 'File your Indian income tax return.',
          category: 'TAX',
          dueDate: '2027-07-31',
          recurring: 'ANNUAL',
        },
        {
          id: 'advance-tax-9',
          title: 'Advance tax Q2 (45%)',
          description: 'Cumulative advance tax installment.',
          category: 'TAX',
          dueDate: '2027-09-15',
          recurring: 'QUARTERLY',
        },
      ],
      eventDriven: [
        {
          id: 'remittance-15ca-15cb',
          title: 'Form 15CA / 15CB before repatriation',
          description: 'File before remitting NRO funds.',
          category: 'REPORTING',
          dueDate: '',
          recurring: 'EVENT',
        },
      ],
      generatedAt: new Date().toISOString(),
      disclaimer: 'Advisory calendar only.',
    } as any);
  });

  it('renders the page heading', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <ComplianceCalendar />
        </BrowserRouter>
      </AuthProvider>
    );
    expect(
      await screen.findByRole('heading', { name: /Compliance Calendar/i })
    ).toBeInTheDocument();
  });

  it('lists dated events and event-driven obligations', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <ComplianceCalendar />
        </BrowserRouter>
      </AuthProvider>
    );
    expect(await screen.findByText(/Income tax return \(ITR\) filing/)).toBeInTheDocument();
    expect(screen.getByText(/Advance tax Q2/)).toBeInTheDocument();
    expect(screen.getByText(/Form 15CA \/ 15CB before repatriation/)).toBeInTheDocument();
  });

  it('offers an .ics download', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <ComplianceCalendar />
        </BrowserRouter>
      </AuthProvider>
    );
    await screen.findByText(/Income tax return \(ITR\) filing/);
    expect(screen.getByRole('button', { name: /Download .ics/ })).toBeInTheDocument();
  });
});
