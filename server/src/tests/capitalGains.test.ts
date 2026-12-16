import { describe, it, expect } from 'vitest';
import { buildCapitalGainsReport } from '../services/capitalGains';
import { buildComplianceCalendar } from '../services/complianceCalendar';

describe('capital gains report', () => {
  it('classifies a long-held equity lot as long-term and applies the exemption', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'EQUITY_MF',
          purchaseValue: 500000,
          saleValue: 800000,
          purchaseDate: '2020-01-01',
          saleDate: '2022-06-01',
        },
      ],
    });
    expect(report.lots[0].classification).toBe('LONG_TERM');
    expect(report.totals.longTermEquityGains).toBe(300000);
    expect(report.totals.taxableLongTermEquity).toBe(175000); // 300000 - 125000 exemption
    // 175000 * 12.5% = 21875, + 4% cess = 22750
    expect(report.totals.estimatedTax).toBe(22750);
  });

  it('taxes short-term equity gains without the exemption', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'LISTED_EQUITY',
          purchaseValue: 100000,
          saleValue: 150000,
          purchaseDate: '2025-01-01',
          saleDate: '2025-06-01',
        },
      ],
    });
    expect(report.lots[0].classification).toBe('SHORT_TERM');
    // 50000 * 20% = 10000, + 4% cess = 10400
    expect(report.totals.estimatedTax).toBe(10400);
  });

  it('never produces negative tax on a loss', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'EQUITY_MF',
          purchaseValue: 200000,
          saleValue: 150000,
          purchaseDate: '2020-01-01',
          saleDate: '2022-01-01',
        },
      ],
    });
    expect(report.totals.netGains).toBe(-50000);
    expect(report.totals.estimatedTax).toBe(0);
    expect(report.lots[0].notes.join(' ')).toMatch(/set-off/i);
  });

  it('classifies property by the 24-month holding period', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'PROPERTY',
          purchaseValue: 3000000,
          saleValue: 4000000,
          purchaseDate: '2020-01-01',
          saleDate: '2023-01-01',
        },
      ],
    });
    expect(report.lots[0].classification).toBe('LONG_TERM');
    expect(report.totals.longTermPropertyGains).toBe(1000000);
    // 1000000 * 12.5% = 125000, + 4% cess = 130000
    expect(report.totals.estimatedTax).toBe(130000);
  });

  it('marks debt lots as slab-taxed without a numeric tax', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'DEBT_MF',
          purchaseValue: 100000,
          saleValue: 120000,
          purchaseDate: '2020-01-01',
          saleDate: '2023-01-01',
        },
      ],
    });
    expect(report.lots[0].classification).toBe('SLAB');
    expect(report.totals.slabTaxedGains).toBe(20000);
    expect(report.totals.estimatedTax).toBe(0);
  });

  it('reduces net payable by TDS already paid', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'EQUITY_MF',
          purchaseValue: 100000,
          saleValue: 150000,
          purchaseDate: '2025-01-01',
          saleDate: '2025-06-01',
          tdsPaid: 5000,
        },
      ],
    });
    expect(report.totals.tdsPaid).toBe(5000);
    expect(report.totals.netTaxPayable).toBe(5400); // 10400 - 5000
  });

  it('includes repatriation documents and a DTAA note for the residence country', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'EQUITY_MF',
          purchaseValue: 100000,
          saleValue: 120000,
          purchaseDate: '2024-01-01',
          saleDate: '2025-06-01',
        },
      ],
      countryOfTaxResidence: 'United States',
    });
    expect(report.dtaa.country).toBe('United States');
    expect(report.dtaa.note).toMatch(/United States/);
    expect(report.repatriation.documents.join(' ')).toMatch(/15CB/);
    expect(report.limitations.length).toBeGreaterThan(0);
  });

  it('flags invalid dates instead of classifying silently', () => {
    const report = buildCapitalGainsReport({
      lots: [
        {
          assetType: 'EQUITY_MF',
          purchaseValue: 100000,
          saleValue: 120000,
          purchaseDate: 'not-a-date',
          saleDate: '2025-06-01',
        },
      ],
    });
    expect(report.lots[0].notes.join(' ')).toMatch(/invalid/i);
  });
});

describe('compliance calendar', () => {
  const now = new Date('2026-12-16T00:00:00Z');

  it('returns dated events sorted within the next 12 months', () => {
    const calendar = buildComplianceCalendar({ now });
    expect(calendar.events.length).toBeGreaterThan(0);
    const dates = calendar.events.map((e) => e.dueDate);
    expect([...dates].sort()).toEqual(dates);
    for (const event of calendar.events) {
      expect(new Date(event.dueDate).getTime()).toBeGreaterThanOrEqual(
        new Date('2026-12-16').getTime()
      );
      expect(new Date(event.dueDate).getTime()).toBeLessThanOrEqual(
        new Date('2027-12-16').getTime()
      );
    }
  });

  it('schedules the next ITR deadline correctly', () => {
    const calendar = buildComplianceCalendar({ now });
    const itr = calendar.events.find((e) => e.id === 'itr-filing');
    expect(itr).toBeDefined();
    expect(itr!.dueDate).toBe('2027-07-31'); // July 31 2026 already passed
  });

  it('includes all four advance-tax installments', () => {
    const calendar = buildComplianceCalendar({ now });
    const installments = calendar.events.filter((e) => e.id.startsWith('advance-tax'));
    expect(installments.length).toBe(4);
  });

  it('lists event-driven obligations such as 15CA/15CB', () => {
    const calendar = buildComplianceCalendar({ now });
    expect(calendar.eventDriven.some((e) => e.id === 'remittance-15ca-15cb')).toBe(true);
    expect(calendar.eventDriven.every((e) => e.recurring === 'EVENT')).toBe(true);
  });

  it('personalizes event-driven items from profile fields', () => {
    const calendar = buildComplianceCalendar({
      now,
      residencyStatus: 'NRI',
      countryOfResidence: 'United States',
    });
    expect(calendar.eventDriven.some((e) => e.id === 'nre-nro-check')).toBe(true);
    expect(calendar.eventDriven.some((e) => e.id === 'foreign-tax-credit')).toBe(true);
  });
});
