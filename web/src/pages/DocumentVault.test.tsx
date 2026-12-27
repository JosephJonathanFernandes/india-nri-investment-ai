import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import DocumentVault from './DocumentVault';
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

const DOCUMENTS = [
  {
    id: 'd1',
    name: 'PAN card',
    documentType: 'PAN_CARD',
    typeLabel: 'PAN card',
    fileName: 'pan.pdf',
    status: 'EXTRACTED',
    hasContent: true,
    expiresAt: null,
    expiry: { label: 'UNKNOWN', daysRemaining: null },
    extractedFields: {
      panNumber: 'AAAPL1234C',
      fullName: 'Priya Sharma',
      dateOfBirth: '1990-05-12',
      confidence: 'HIGH',
      matchedPatterns: ['PAN number (AAAAA0000A)'],
    },
  },
];

describe('Document Vault Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(api.get).mockImplementation(async (url: string) =>
      url.includes('readiness')
        ? ({
            scorePercent: 25,
            combinedScorePercent: 35,
            items: [
              { documentType: 'PAN_CARD', status: 'PRESENT', score: 1, count: 1, nearestExpiry: null },
              { documentType: 'PASSPORT', status: 'MISSING', score: 0, count: 0, nearestExpiry: null },
            ],
            documentsTotal: DOCUMENTS.length,
            checklist: {
              scorePercent: 50, itemsTotal: 4, itemsDone: 2, requiredTotal: 2, requiredDone: 1,
              incompleteRequired: [{ checklistId: 'c1', checklistTitle: 'My checklist', itemId: 'i1', title: 'Passport' }],
            },
          } as any)
        : ({ documents: DOCUMENTS } as any)
    );
  });

  it('renders heading and upload controls', () => {
    render(<BrowserRouter><DocumentVault /></BrowserRouter>);
    expect(screen.getByRole('heading', { name: /Document Vault/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Document file/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Run OCR on image/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload & extract fields/i })).toBeInTheDocument();
  });

  it('shows the document readiness score', async () => {
    render(<BrowserRouter><DocumentVault /></BrowserRouter>);
    expect(await screen.findByText(/Readiness score: 25%/)).toBeInTheDocument();
    expect(screen.getByText(/Combined readiness.*35%/)).toBeInTheDocument();
    expect(screen.getByText(/2\/4 items done/)).toBeInTheDocument();
    expect(screen.getByText(/Still missing/)).toBeInTheDocument();
    expect(
      screen.getAllByText((_content, el) => (el?.textContent ?? '').trim() === 'Passport · My checklist').length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/PRESENT/)).toBeInTheDocument();
  });

  it('shows extracted fields and checklist mapping', async () => {
    render(<BrowserRouter><DocumentVault /></BrowserRouter>);
    expect(await screen.findByText(/AAAPL1234C/)).toBeInTheDocument();
    expect(screen.getByText(/Counts toward checklist: PAN card copy/)).toBeInTheDocument();
  });
});
