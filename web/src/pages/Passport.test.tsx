import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import Passport from './Passport';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

function renderPage() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/passport/test-token']}>
        <Routes>
          <Route path="/passport/:token" element={<Passport />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Passport Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders a verified passport snapshot', async () => {
    vi.mocked(api.get).mockResolvedValue({
      verified: true,
      checkId: 'c1',
      outcome: 'POTENTIALLY_ELIGIBLE',
      outcomeLabel: 'Potentially eligible',
      summary: 'General rules suggest this investment may be available.',
      countryOfResidence: 'United States',
      residencyStatus: 'NRI',
      category: 'Indian Mutual Funds',
      issuedAt: '2026-12-19T00:00:00.000Z',
      rules: [
        { ruleId: 'MF-US-001', outcome: 'POTENTIALLY_ELIGIBLE', version: 1, sourceName: 'SEBI', lastVerified: null },
      ],
    } as any);

    renderPage();
    expect(await screen.findByText(/Signature verified/)).toBeInTheDocument();
    expect(screen.getByText(/Potentially eligible/)).toBeInTheDocument();
    expect(screen.getByText(/MF-US-001/)).toBeInTheDocument();
  });

  it('shows an invalid state for a bad token', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('invalid'));
    renderPage();
    expect(await screen.findByText(/invalid or expired/)).toBeInTheDocument();
  });
});
