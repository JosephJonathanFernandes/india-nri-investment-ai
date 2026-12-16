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
    vi.mocked(api.get).mockResolvedValue({ documents: DOCUMENTS } as any);
  });

  it('renders heading and upload controls', () => {
    render(<BrowserRouter><DocumentVault /></BrowserRouter>);
    expect(screen.getByRole('heading', { name: /Document Vault/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Document file/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Run OCR on image/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload & extract fields/i })).toBeInTheDocument();
  });

  it('shows extracted fields and checklist mapping', async () => {
    render(<BrowserRouter><DocumentVault /></BrowserRouter>);
    expect(await screen.findByText('PAN card')).toBeInTheDocument();
    expect(screen.getByText(/AAAPL1234C/)).toBeInTheDocument();
    expect(screen.getByText(/Counts toward checklist: PAN card copy/)).toBeInTheDocument();
  });
});
