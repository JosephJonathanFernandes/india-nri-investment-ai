/**
 * Document field extraction from OCR text.
 *
 * Pure regex/heuristic extraction over text produced by browser OCR
 * (tesseract.js) or a PDF text layer. Every extracted value is a suggestion
 * the user confirms in the vault UI — nothing is written to downstream
 * records (PAN/passport numbers are never copied to profiles automatically).
 */

export const DOCUMENT_TYPES = [
  'PAN_CARD',
  'PASSPORT',
  'VISA',
  'OCI_CARD',
  'BANK_STATEMENT',
  'TAX_RETURN',
  'ADDRESS_PROOF',
  'OTHER',
] as const;

export const DOCUMENT_LABELS: Record<string, string> = {
  PAN_CARD: 'PAN card',
  PASSPORT: 'Passport',
  VISA: 'Visa / residence permit',
  OCI_CARD: 'OCI card',
  BANK_STATEMENT: 'Bank statement',
  TAX_RETURN: 'Tax return / Form 16A',
  ADDRESS_PROOF: 'Address proof',
  OTHER: 'Other document',
};

export interface ExtractedFields {
  panNumber?: string;
  passportNumber?: string;
  fullName?: string;
  dateOfBirth?: string;
  expiryDate?: string;
  email?: string;
  phone?: string;
  accountNumberMasked?: string;
  documentNumber?: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  matchedPatterns: string[];
}

function normalizeDate(raw: string): string | undefined {
  const text = raw.trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return text;
  const dmy = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmy) {
    let year = parseInt(dmy[3], 10);
    if (year < 100) year += year < 50 ? 2000 : 1900;
    const mm = dmy[2].padStart(2, '0');
    const dd = dmy[1].padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }
  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? undefined : parsed.toISOString().slice(0, 10);
}

function findDateAfter(text: string, labelPattern: RegExp): string | undefined {
  const match = text.match(labelPattern);
  if (!match) return undefined;
  const rest = text.slice(match.index! + match[0].length, match.index! + match[0].length + 40);
  const dateMatch = rest.match(/\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}/);
  return dateMatch ? normalizeDate(dateMatch[0]) : undefined;
}

export function extractFieldsFromText(
  rawText: string,
  documentType: string
): ExtractedFields {
  const text = rawText ?? '';
  const upper = text.toUpperCase();
  const matchedPatterns: string[] = [];
  const fields: Partial<ExtractedFields> = {};

  const pan = upper.match(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/);
  if (pan) {
    fields.panNumber = pan[0];
    matchedPatterns.push('PAN number (AAAAA0000A)');
  }

  // Indian passport: letter + 7 digits. Generic passports: 6-9 alphanumerics
  // on a line labelled passport number.
  const passportLabel = upper.match(/PASSPORT\s*(?:NO\.?|NUMBER)\s*[:\-]?\s*([A-Z0-9]{6,9})/);
  const indianPassport = upper.match(/\b[A-Z]\d{7}\b/);
  const passport = passportLabel?.[1] ?? indianPassport?.[0];
  if (passport) {
    fields.passportNumber = passport;
    matchedPatterns.push('Passport number');
  }

  if (!fields.panNumber && !fields.passportNumber) {
    const generic = upper.match(/(?:DOCUMENT|CARD|APPLICATION)\s*(?:NO\.?|NUMBER)\s*[:\-]?\s*([A-Z0-9]{6,15})/);
    if (generic) {
      fields.documentNumber = generic[1];
      matchedPatterns.push('Document number');
    }
  }

  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
  if (email) fields.email = email[0];

  const phone = text.match(/(?:\+?\d[\d\s-]{8,14}\d)/);
  if (phone && (phone[0].match(/\d/g) ?? []).length >= 10) {
    fields.phone = phone[0].trim();
    matchedPatterns.push('Phone number');
  }

  fields.dateOfBirth =
    findDateAfter(upper, /DATE\s*OF\s*BIRTH|D\.?O\.?B\.?/) ??
    findDateAfter(upper, /BORN/);
  fields.expiryDate =
    findDateAfter(upper, /EXPIRY|EXPIRATION|VALID\s*(?:UP\s*)?TO|DATE\s*OF\s*EXPIRY/);

  const account = text.match(/\b(?:A\/C|A\/cc|Account)\s*(?:No\.?|Number)?\s*[:\-]?\s*(\d{9,18})\b/i);
  if (account) {
    const digits = account[1];
    fields.accountNumberMasked = `••••${digits.slice(-4)}`;
    matchedPatterns.push('Account number (masked)');
  }

  // Name heuristic: a labelled line, else the first plausible ALL-CAPS line
  // that is not a known header word, for identity documents.
  const needsName = ['PAN_CARD', 'PASSPORT', 'OCI_CARD', 'VISA'].includes(documentType);
  if (needsName) {
    const labelled = text.match(/(?:^|\n)\s*(?:NAME|FULL NAME|SURNAME)\s*[:\-]\s*([A-Za-z][A-Za-z .']{2,60})/i);
    const candidate = labelled?.[1]?.trim();
    if (candidate && !/^(DATE|PLACE|NUMBER)/i.test(candidate)) {
      fields.fullName = candidate.replace(/\s+/g, ' ');
      matchedPatterns.push('Full name (labelled)');
    }
  }

  const identityHits = [fields.panNumber, fields.passportNumber, fields.documentNumber, fields.fullName].filter(Boolean).length;
  const confidence: ExtractedFields['confidence'] =
    identityHits >= 2 || (matchedPatterns.length >= 3 && identityHits >= 1)
      ? 'HIGH'
      : matchedPatterns.length >= 1 || fields.dateOfBirth || fields.expiryDate
        ? 'MEDIUM'
        : 'LOW';

  return {
    ...fields,
    confidence,
    matchedPatterns,
    ...(fields.dateOfBirth ? {} : {}),
  } as ExtractedFields;
}

/** Expiry status for reminder display. */
export function expiryStatus(expiresAt: Date | string | null | undefined, now: Date = new Date()): {
  label: 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'UNKNOWN';
  daysRemaining: number | null;
} {
  if (!expiresAt) return { label: 'UNKNOWN', daysRemaining: null };
  const date = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (isNaN(date.getTime())) return { label: 'UNKNOWN', daysRemaining: null };
  const days = Math.ceil((date.getTime() - now.getTime()) / 86400000);
  if (days < 0) return { label: 'EXPIRED', daysRemaining: days };
  if (days <= 90) return { label: 'EXPIRING_SOON', daysRemaining: days };
  return { label: 'VALID', daysRemaining: days };
}
