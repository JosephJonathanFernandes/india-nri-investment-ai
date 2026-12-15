import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import RuleExplorer from './RuleExplorer';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

function renderPage() {
  return render(
    <AuthProvider>
      <BrowserRouter>
        <RuleExplorer />
      </BrowserRouter>
    </AuthProvider>
  );
}

describe('Rule Explorer Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockResolvedValue({
      rules: [
        {
          id: 'r1',
          ruleId: 'MF-US-001',
          categoryId: 'c1',
          categoryName: 'Indian Mutual Funds',
          jurisdiction: 'United States',
          investorCategory: 'NRI',
          outcome: 'POTENTIALLY_ELIGIBLE',
          explanation: 'US NRIs may invest in Indian mutual funds subject to KYC.',
          sourceName: 'SEBI',
          sourceUrl: 'https://sebi.gov.in',
          lastVerified: new Date().toISOString(),
          status: 'PUBLISHED',
          version: 2,
        },
      ],
      total: 1,
      limit: 10,
      offset: 0,
      hasMore: false,
      categories: [{ id: 'c1', name: 'Indian Mutual Funds', slug: 'indian-mutual-funds' }],
    } as any);
  });

  it('renders the page heading', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /Rule Explorer/i })).toBeInTheDocument();
  });

  it('renders a rule returned by the API', async () => {
    renderPage();
    expect(await screen.findByText('MF-US-001')).toBeInTheDocument();
    expect(
      screen.getByText(/US NRIs may invest in Indian mutual funds subject to KYC/)
    ).toBeInTheDocument();
  });

  it('renders search and filter controls', () => {
    renderPage();
    expect(screen.getByLabelText(/Search rules/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Country filter/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Category filter/i)).toBeInTheDocument();
  });
});
