import { describe, it, expect } from 'vitest';
import { extractFieldsFromText, expiryStatus } from '../services/documentOcr';

const PAN_TEXT = `INCOME TAX DEPARTMENT
Permanent Account Number Card
NAME: Priya Sharma
PERMANENT ACCOUNT NUMBER
AAAPL1234C
DATE OF BIRTH 12/05/1990
`;

const PASSPORT_TEXT = `REPUBLIC OF INDIA
PASSPORT
SURNAME: Sharma
GIVEN NAMES: Priya
PASSPORT NO: Z4567890
DATE OF BIRTH 12/05/1990
DATE OF EXPIRY 03/11/2031
`;

describe('document extraction', () => {
  it('extracts PAN details with high confidence', () => {
    const fields = extractFieldsFromText(PAN_TEXT, 'PAN_CARD');
    expect(fields.panNumber).toBe('AAAPL1234C');
    expect(fields.fullName).toBe('Priya Sharma');
    expect(fields.dateOfBirth).toBe('1990-05-12');
    expect(fields.confidence).toBe('HIGH');
  });

  it('extracts passport number, names and expiry', () => {
    const fields = extractFieldsFromText(PASSPORT_TEXT, 'PASSPORT');
    expect(fields.passportNumber).toBe('Z4567890');
    expect(fields.dateOfBirth).toBe('1990-05-12');
    expect(fields.expiryDate).toBe('2031-11-03');
    expect(fields.confidence).toBe('HIGH');
  });

  it('masks bank account numbers', () => {
    const fields = extractFieldsFromText(
      'State Bank of India\nAccount No: 123456789012\nIFSC SBIN0001234',
      'BANK_STATEMENT'
    );
    expect(fields.accountNumberMasked).toBe('••••9012');
  });

  it('extracts email and phone', () => {
    const fields = extractFieldsFromText('Contact priya@example.com or +91 98765 43210', 'OTHER');
    expect(fields.email).toBe('priya@example.com');
    expect(fields.phone).toContain('98765');
  });

  it('returns LOW confidence for empty/unrelated text', () => {
    const fields = extractFieldsFromText('some random scan noise', 'OTHER');
    expect(fields.confidence).toBe('LOW');
    expect(fields.panNumber).toBeUndefined();
  });
});

describe('expiry status', () => {
  const now = new Date('2026-12-19T00:00:00Z');

  it('flags expired, soon and valid documents', () => {
    expect(expiryStatus('2026-01-01', now).label).toBe('EXPIRED');
    expect(expiryStatus('2027-01-15', now).label).toBe('EXPIRING_SOON');
    expect(expiryStatus('2027-06-01', now).label).toBe('VALID');
    expect(expiryStatus(null, now).label).toBe('UNKNOWN');
  });
});
