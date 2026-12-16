/**
 * Portfolio tracking.
 *
 * Parses broker-style CSV exports, computes allocation and unrealized gains,
 * and estimates a money-weighted return (XIRR) from dated cashflows. All
 * figures are informational: prices are user-supplied and no market data is
 * fetched.
 */

export const ASSET_TYPES = [
  'EQUITY_MF',
  'LISTED_EQUITY',
  'DEBT_MF',
  'PROPERTY',
  'FIXED_DEPOSIT',
  'GOLD',
  'OTHER',
] as const;

export type AssetType = (typeof ASSET_TYPES)[number];

export const ACCOUNT_TYPES = ['NRE', 'NRO', 'DEMAT', 'OTHER'] as const;

export const ASSET_LABELS: Record<string, string> = {
  EQUITY_MF: 'Equity mutual funds',
  LISTED_EQUITY: 'Listed equities',
  DEBT_MF: 'Debt funds',
  PROPERTY: 'Property',
  FIXED_DEPOSIT: 'Fixed deposits',
  GOLD: 'Gold',
  OTHER: 'Other',
};

export interface HoldingLike {
  id?: string;
  name: string;
  symbol?: string | null;
  assetType: string;
  units: number;
  avgCost: number;
  currentPrice?: number | null;
  accountType: string;
  purchaseDate?: Date | string | null;
  notes?: string | null;
}

export interface AllocationSlice {
  key: string;
  label: string;
  value: number;
  percent: number;
}

export interface PortfolioSummary {
  holdingsCount: number;
  pricedHoldings: number;
  unpricedHoldings: number;
  totalInvested: number;
  totalValue: number;
  unrealizedGain: number;
  unrealizedGainPercent: number | null;
  allocationByAssetType: AllocationSlice[];
  allocationByAccount: AllocationSlice[];
  xirr: number | null;
  xirrPercent: number | null;
  xirrNote?: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Money-weighted return for dated cashflows (XIRR).
 * Returns a decimal rate (0.12 = 12%) or null when it cannot be solved.
 */
export function xirr(cashflows: Array<{ date: Date; amount: number }>): number | null {
  if (cashflows.length < 2) return null;
  const hasPositive = cashflows.some((c) => c.amount > 0);
  const hasNegative = cashflows.some((c) => c.amount < 0);
  if (!hasPositive || !hasNegative) return null;

  const sorted = [...cashflows].sort((a, b) => a.date.getTime() - b.date.getTime());
  const t0 = sorted[0].date.getTime();
  const yearMs = 365 * 86400000;

  const npv = (rate: number) =>
    sorted.reduce(
      (acc, c) => acc + c.amount / Math.pow(1 + rate, (c.date.getTime() - t0) / yearMs),
      0
    );

  let lo = -0.9999;
  let hi = 10;
  let fLo = npv(lo);
  let fHi = npv(hi);
  if (!isFinite(fLo) || !isFinite(fHi) || fLo * fHi > 0) return null;

  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-7) return mid;
    if (fLo * fMid <= 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return (lo + hi) / 2;
}

export function computePortfolioSummary(
  holdings: HoldingLike[],
  now: Date = new Date()
): PortfolioSummary {
  let totalInvested = 0;
  let totalValue = 0;
  let pricedHoldings = 0;
  let unpricedHoldings = 0;
  const byAsset = new Map<string, number>();
  const byAccount = new Map<string, number>();
  const cashflows: Array<{ date: Date; amount: number }> = [];
  let holdingsWithDates = 0;

  for (const h of holdings) {
    const invested = h.units * h.avgCost;
    const priced = h.currentPrice !== undefined && h.currentPrice !== null;
    const value = h.units * (priced ? (h.currentPrice as number) : h.avgCost);
    totalInvested += invested;
    totalValue += value;
    if (priced) pricedHoldings++;
    else unpricedHoldings++;

    byAsset.set(h.assetType, (byAsset.get(h.assetType) ?? 0) + value);
    byAccount.set(h.accountType, (byAccount.get(h.accountType) ?? 0) + value);

    if (h.purchaseDate) {
      const date = h.purchaseDate instanceof Date ? h.purchaseDate : new Date(h.purchaseDate);
      if (!isNaN(date.getTime())) {
        cashflows.push({ date, amount: -invested });
        holdingsWithDates++;
      }
    }
  }

  // Terminal value of the whole portfolio today.
  cashflows.push({ date: now, amount: totalValue });

  const rate = holdingsWithDates > 0 ? xirr(cashflows) : null;

  const toSlices = (map: Map<string, number>, labeler: (k: string) => string): AllocationSlice[] =>
    [...map.entries()]
      .map(([key, value]) => ({
        key,
        label: labeler(key),
        value: round2(value),
        percent: totalValue > 0 ? round2((value / totalValue) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value);

  return {
    holdingsCount: holdings.length,
    pricedHoldings,
    unpricedHoldings,
    totalInvested: round2(totalInvested),
    totalValue: round2(totalValue),
    unrealizedGain: round2(totalValue - totalInvested),
    unrealizedGainPercent:
      totalInvested > 0 ? round2(((totalValue - totalInvested) / totalInvested) * 100) : null,
    allocationByAssetType: toSlices(byAsset, (k) => ASSET_LABELS[k] ?? k),
    allocationByAccount: toSlices(byAccount, (k) => k),
    xirr: rate,
    xirrPercent: rate !== null ? round2(rate * 100) : null,
    ...(rate === null
      ? {
          xirrNote:
            holdingsWithDates > 0
              ? 'XIRR could not be solved from the current cashflows (it needs both investments and a positive value).'
              : 'Add purchase dates to your holdings to see a money-weighted return (XIRR).',
        }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------

export interface CsvRowError {
  row: number; // 1-based line number in the CSV (including the header)
  message: string;
}

export interface ParsedHolding {
  name: string;
  symbol?: string;
  assetType: AssetType;
  units: number;
  avgCost: number;
  currentPrice?: number;
  accountType: string;
  purchaseDate?: Date;
  notes?: string;
}

export interface CsvParseResult {
  rows: ParsedHolding[];
  errors: CsvRowError[];
}

const ASSET_ALIASES: Record<string, AssetType> = {
  EQUITY_MF: 'EQUITY_MF',
  'EQUITY MUTUAL FUND': 'EQUITY_MF',
  'EQUITY MUTUAL FUNDS': 'EQUITY_MF',
  MUTUAL_FUND: 'EQUITY_MF',
  'MUTUAL FUND': 'EQUITY_MF',
  MF: 'EQUITY_MF',
  LISTED_EQUITY: 'LISTED_EQUITY',
  EQUITY: 'LISTED_EQUITY',
  STOCK: 'LISTED_EQUITY',
  STOCKS: 'LISTED_EQUITY',
  SHARES: 'LISTED_EQUITY',
  DEBT_MF: 'DEBT_MF',
  'DEBT MUTUAL FUND': 'DEBT_MF',
  DEBT: 'DEBT_MF',
  BOND: 'DEBT_MF',
  BONDS: 'DEBT_MF',
  PROPERTY: 'PROPERTY',
  REAL_ESTATE: 'PROPERTY',
  'REAL ESTATE': 'PROPERTY',
  FIXED_DEPOSIT: 'FIXED_DEPOSIT',
  FD: 'FIXED_DEPOSIT',
  'FIXED DEPOSIT': 'FIXED_DEPOSIT',
  GOLD: 'GOLD',
  OTHER: 'OTHER',
};

function normalizeAssetType(raw: string): AssetType | null {
  return ASSET_ALIASES[raw.trim().toUpperCase().replace(/-/g, '_')] ?? null;
}

function normalizeAccountType(raw: string | undefined): string {
  const value = (raw ?? '').trim().toUpperCase();
  return (ACCOUNT_TYPES as readonly string[]).includes(value) ? value : 'OTHER';
}

/** Minimal CSV line parser with quoted-field support. */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields.map((f) => f.trim());
}

const HEADER_ALIASES: Record<string, string> = {
  name: 'name',
  holding: 'name',
  security: 'name',
  instrument: 'name',
  symbol: 'symbol',
  ticker: 'symbol',
  assettype: 'assetType',
  asset_type: 'assetType',
  asset: 'assetType',
  type: 'assetType',
  category: 'assetType',
  units: 'units',
  quantity: 'units',
  qty: 'units',
  avgcost: 'avgCost',
  avg_cost: 'avgCost',
  average_cost: 'avgCost',
  cost: 'avgCost',
  price: 'avgCost',
  currentprice: 'currentPrice',
  current_price: 'currentPrice',
  marketprice: 'currentPrice',
  nav: 'currentPrice',
  accounttype: 'accountType',
  account_type: 'accountType',
  account: 'accountType',
  purchasedate: 'purchaseDate',
  purchase_date: 'purchaseDate',
  date: 'purchaseDate',
  notes: 'notes',
  note: 'notes',
};

export function parseHoldingsCsv(csv: string): CsvParseResult {
  const rows: ParsedHolding[] = [];
  const errors: CsvRowError[] = [];

  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length === 0) {
    return { rows, errors: [{ row: 0, message: 'CSV is empty.' }] };
  }

  const header = parseCsvLine(lines[0]).map(
    (h) => HEADER_ALIASES[h.toLowerCase().replace(/\s+/g, '')] ?? h
  );

  const required = ['name', 'assetType', 'units', 'avgCost'];
  const missing = required.filter((r) => !header.includes(r));
  if (missing.length > 0) {
    return {
      rows,
      errors: [{ row: 1, message: `Missing required column(s): ${missing.join(', ')}.` }],
    };
  }

  const index = (key: string) => header.indexOf(key);

  for (let i = 1; i < lines.length; i++) {
    const rowNumber = i + 1;
    if (rows.length >= 500) {
      errors.push({ row: rowNumber, message: 'Row limit (500) reached; remaining rows skipped.' });
      break;
    }
    const cells = parseCsvLine(lines[i]);
    const get = (key: string) => {
      const idx = index(key);
      return idx >= 0 ? cells[idx] : undefined;
    };

    const name = get('name')?.trim();
    if (!name) {
      errors.push({ row: rowNumber, message: 'Missing holding name.' });
      continue;
    }

    const assetType = normalizeAssetType(get('assetType') ?? '');
    if (!assetType) {
      errors.push({
        row: rowNumber,
        message: `Unknown asset type "${get('assetType')}". Use one of: ${ASSET_TYPES.join(', ')}.`,
      });
      continue;
    }

    const units = Number(get('units'));
    if (!isFinite(units) || units <= 0) {
      errors.push({ row: rowNumber, message: 'Units must be a positive number.' });
      continue;
    }

    const avgCost = Number(get('avgCost'));
    if (!isFinite(avgCost) || avgCost < 0) {
      errors.push({ row: rowNumber, message: 'Average cost must be zero or more.' });
      continue;
    }

    const rawCurrent = get('currentPrice');
    let currentPrice: number | undefined;
    if (rawCurrent !== undefined && rawCurrent !== '') {
      const parsed = Number(rawCurrent);
      if (!isFinite(parsed) || parsed < 0) {
        errors.push({ row: rowNumber, message: 'Current price must be zero or more.' });
        continue;
      }
      currentPrice = parsed;
    }

    const rawDate = get('purchaseDate');
    let purchaseDate: Date | undefined;
    if (rawDate) {
      const parsed = new Date(rawDate);
      if (isNaN(parsed.getTime())) {
        errors.push({ row: rowNumber, message: `Invalid purchase date "${rawDate}".` });
        continue;
      }
      purchaseDate = parsed;
    }

    rows.push({
      name,
      symbol: get('symbol') || undefined,
      assetType,
      units,
      avgCost,
      currentPrice,
      accountType: normalizeAccountType(get('accountType')),
      purchaseDate,
      notes: get('notes') || undefined,
    });
  }

  return { rows, errors };
}

export const CSV_TEMPLATE = `name,symbol,assetType,units,avgCost,currentPrice,accountType,purchaseDate,notes
HDFC Equity Fund,HDFCEQ,EQUITY_MF,150,85.4,112.6,NRE,2021-06-15,SIP holding
Reliance Industries,RELIANCE,LISTED_EQUITY,40,2450,2890,DEMAT,2020-11-02,
SBI Fixed Deposit,,FIXED_DEPOSIT,1,500000,500000,NRO,2024-04-01,5-year FD
`;
