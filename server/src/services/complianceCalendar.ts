/**
 * Compliance calendar for NRI investors.
 *
 * Computes the next 12 months of recurring Indian tax/reporting deadlines
 * plus event-driven obligations (remittance forms, treaty documents) from
 * the user's profile. Dates are statutory reference points that can move
 * (extensions are common), so every event is advisory, not legal advice.
 */

export type CalendarCategory = 'TAX' | 'REPORTING' | 'DOCUMENT';

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  category: CalendarCategory;
  dueDate: string; // YYYY-MM-DD
  recurring: 'ANNUAL' | 'QUARTERLY' | 'EVENT';
  sourceUrl?: string;
  actionPath?: string;
  notes?: string;
}

export interface ComplianceCalendar {
  events: CalendarEvent[];
  eventDriven: CalendarEvent[];
  generatedAt: string;
  disclaimer: string;
}

import { localizeCalendarEvent, calendarDisclaimer, type ServerLang } from './serverI18n';

interface BuildOptions {
  residencyStatus?: string;
  countryOfResidence?: string;
  now?: Date;
  lang?: ServerLang;
}

const ITR_URL = 'https://www.incometax.gov.in/';
const RBI_URL = 'https://www.rbi.org.in/';

/** Next occurrence of month/day: this year if still ahead, otherwise next year. */
function nextOccurrence(now: Date, month: number, day: number): Date {
  const candidate = new Date(Date.UTC(now.getUTCFullYear(), month - 1, day));
  if (candidate.getTime() < startOfToday(now).getTime()) {
    return new Date(Date.UTC(now.getUTCFullYear() + 1, month - 1, day));
  }
  return candidate;
}

function startOfToday(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function buildComplianceCalendar(opts: BuildOptions = {}): ComplianceCalendar {
  const now = opts.now ?? new Date();
  const horizon = new Date(now.getTime() + 365 * 86400000);
  const events: CalendarEvent[] = [];

  const add = (event: Omit<CalendarEvent, 'dueDate'>, month: number, day: number) => {
    const due = nextOccurrence(now, month, day);
    if (due.getTime() > horizon.getTime()) return;
    events.push({ ...event, dueDate: isoDate(due) });
  };

  // --- Annual income tax return (non-audit individuals) ---
  add(
    {
      id: 'itr-filing',
      title: 'Income tax return (ITR) filing',
      description:
        'File your Indian income tax return for the previous financial year. NRIs with Indian income (capital gains, rent, interest) generally file ITR-2 or ITR-3.',
      category: 'TAX',
      recurring: 'ANNUAL',
      sourceUrl: ITR_URL,
      actionPath: '/capital-gains',
    },
    7,
    31
  );

  // --- Belated return ---
  add(
    {
      id: 'itr-belated',
      title: 'Belated return deadline',
      description:
        'Last date for a belated return (with late fee) for the previous financial year, subject to extension.',
      category: 'TAX',
      recurring: 'ANNUAL',
      sourceUrl: ITR_URL,
    },
    12,
    31
  );

  // --- Advance tax installments ---
  const advanceTax = [
    { month: 6, day: 15, pct: '15%', label: 'Q1 (15%)' },
    { month: 9, day: 15, pct: '45%', label: 'Q2 (45%)' },
    { month: 12, day: 15, pct: '75%', label: 'Q3 (75%)' },
    { month: 3, day: 15, pct: '100%', label: 'Q4 (100%)' },
  ];
  for (const installment of advanceTax) {
    add(
      {
        id: `advance-tax-${installment.month}`,
        title: `Advance tax ${installment.label}`,
        description:
          'Cumulative advance tax installment if your Indian tax liability exceeds the threshold. Rent, dividends and capital gains generally feed this.',
        category: 'TAX',
        recurring: 'QUARTERLY',
        sourceUrl: ITR_URL,
      },
      installment.month,
      installment.day
    );
  }

  // --- Quarterly TDS / 26AS reconciliation ---
  const tdsQuarters = [
    { month: 7, day: 31, q: 'Q1' },
    { month: 10, day: 31, q: 'Q2' },
    { month: 1, day: 31, q: 'Q3' },
    { month: 5, day: 31, q: 'Q4' },
  ];
  for (const quarter of tdsQuarters) {
    add(
      {
        id: `tds-review-${quarter.month}`,
        title: `${quarter.q} TDS statement / Form 26AS review`,
        description:
          'Reconcile TDS deducted on your Indian income against Form 26AS/AIS and collect Form 16A certificates for your foreign tax credit.',
        category: 'REPORTING',
        recurring: 'QUARTERLY',
        sourceUrl: ITR_URL,
      },
      quarter.month,
      quarter.day
    );
  }

  events.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // --- Event-driven obligations (no fixed date) ---
  const eventDriven: CalendarEvent[] = [
    {
      id: 'remittance-15ca-15cb',
      title: 'Form 15CA / 15CB before repatriation',
      description:
        'Before remitting funds from an NRO account, file Form 15CA online and obtain Form 15CB from a chartered accountant where required.',
      category: 'REPORTING',
      dueDate: '',
      recurring: 'EVENT',
      sourceUrl: ITR_URL,
      actionPath: '/capital-gains',
    },
    {
      id: 'trc-renewal',
      title: 'Tax Residency Certificate (TRC) renewal',
      description:
        'Renew your TRC each year and keep Form 10F ready before claiming DTAA benefits on Indian income.',
      category: 'DOCUMENT',
      dueDate: '',
      recurring: 'EVENT',
    },
    {
      id: 'fatca-crs-update',
      title: 'FATCA/CRS declaration update',
      description:
        'Update your bank/broker tax-residence declaration whenever your country of residence or status changes.',
      category: 'DOCUMENT',
      dueDate: '',
      recurring: 'EVENT',
    },
    {
      id: 'residential-status-review',
      title: 'Re-check your Indian residential status',
      description:
        'NRI/RNOR/ROR status changes your Indian tax scope. Review days-of-stay thresholds each financial year.',
      category: 'TAX',
      dueDate: '',
      recurring: 'EVENT',
      sourceUrl: ITR_URL,
    },
  ];

  if (opts.residencyStatus) {
    const status = opts.residencyStatus.toLowerCase();
    if (status.includes('nri') || status.includes('oci')) {
      eventDriven.push({
        id: 'nre-nro-check',
        title: 'NRE/NRO account and FEMA classification check',
        description:
          'Confirm which accounts are repatriable (NRE) versus non-repatriable without tax evidence (NRO), and keep bank records current.',
        category: 'DOCUMENT',
        dueDate: '',
        recurring: 'EVENT',
        sourceUrl: RBI_URL,
      });
    }
  }

  if (opts.countryOfResidence) {
    eventDriven.push({
      id: 'foreign-tax-credit',
      title: `Foreign tax credit filing in ${opts.countryOfResidence}`,
      description:
        'Claim credit for Indian tax paid on your home-country return. Deadlines depend on your country of residence.',
      category: 'REPORTING',
      dueDate: '',
      recurring: 'EVENT',
    });
  }

  const lang: ServerLang = opts.lang ?? 'en';
  const localize = (e: CalendarEvent): CalendarEvent => ({
    ...e,
    ...localizeCalendarEvent(lang, e),
  });

  return {
    events: events.map(localize),
    eventDriven: eventDriven.map(localize),
    generatedAt: now.toISOString(),
    disclaimer: calendarDisclaimer(lang),
  };
}
