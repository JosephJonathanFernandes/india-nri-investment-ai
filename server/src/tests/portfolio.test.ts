import { describe, it, expect } from 'vitest';
import {
  parseHoldingsCsv,
  computePortfolioSummary,
  xirr,
} from '../services/portfolio';

describe('portfolio CSV import', () => {
  it('parses a valid CSV with aliases, quotes and typed values', () => {
    const csv = `name,symbol,assetType,units,avgCost,currentPrice,accountType,purchaseDate,notes
"HDFC Equity Fund",HDFCEQ,EQUITY_MF,150,85.4,112.6,NRE,2021-06-15,SIP holding
Reliance Industries,RELIANCE,LISTED_EQUITY,40,2450,2890,DEMAT,2020-11-02,
`;
    const { rows, errors } = parseHoldingsCsv(csv);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe('HDFC Equity Fund');
    expect(rows[0].assetType).toBe('EQUITY_MF');
    expect(rows[0].accountType).toBe('NRE');
    expect(rows[0].purchaseDate).toBeInstanceOf(Date);
    expect(rows[1].symbol).toBe('RELIANCE');
    expect(rows[1].currentPrice).toBe(2890);
  });

  it('reports per-row errors and keeps valid rows', () => {
    const csv = `name,assetType,units,avgCost
Bad Asset,UNKNOWN,10,5
No Units,EQUITY_MF,abc,5
,
Good,FIXED_DEPOSIT,5,10
`;
    const { rows, errors } = parseHoldingsCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe('Good');
    expect(errors.length).toBeGreaterThanOrEqual(3);
    expect(errors.some((e) => /asset type/i.test(e.message))).toBe(true);
    expect(errors.some((e) => /units/i.test(e.message))).toBe(true);
    expect(errors.some((e) => /name/i.test(e.message))).toBe(true);
  });

  it('rejects a CSV missing required columns', () => {
    const { rows, errors } = parseHoldingsCsv('name,units\nA,5');
    expect(rows).toHaveLength(0);
    expect(errors[0].message).toMatch(/assetType/);
    expect(errors[0].message).toMatch(/avgCost/);
  });
});

describe('portfolio summary', () => {
  it('computes invested value, gains and allocation', () => {
    const summary = computePortfolioSummary(
      [
        {
          name: 'Equity fund',
          assetType: 'EQUITY_MF',
          units: 100,
          avgCost: 10,
          currentPrice: 15,
          accountType: 'NRE',
          purchaseDate: '2021-01-01',
        },
        {
          name: 'Debt fund',
          assetType: 'DEBT_MF',
          units: 10,
          avgCost: 100,
          accountType: 'NRO',
        },
      ],
      new Date('2023-01-01')
    );

    expect(summary.holdingsCount).toBe(2);
    expect(summary.pricedHoldings).toBe(1);
    expect(summary.unpricedHoldings).toBe(1);
    expect(summary.totalInvested).toBe(2000);
    expect(summary.totalValue).toBe(2500);
    expect(summary.unrealizedGain).toBe(500);
    expect(summary.unrealizedGainPercent).toBe(25);

    const equity = summary.allocationByAssetType.find((s) => s.key === 'EQUITY_MF');
    expect(equity?.value).toBe(1500);
    expect(equity?.percent).toBe(60);
    expect(summary.allocationByAccount.map((s) => s.key)).toEqual(['NRE', 'NRO']);
  });

  it('computes a money-weighted return (XIRR) when dates exist', () => {
    const summary = computePortfolioSummary(
      [
        {
          name: 'Equity fund',
          assetType: 'EQUITY_MF',
          units: 100,
          avgCost: 10,
          currentPrice: 25,
          accountType: 'NRE',
          purchaseDate: '2021-01-01',
        },
      ],
      new Date('2023-01-01')
    );
    // 1000 invested, 2500 after exactly 2 years → sqrt(2.5) - 1 ≈ 58.11%
    expect(summary.xirr).not.toBeNull();
    expect(summary.xirr!).toBeCloseTo(Math.sqrt(2.5) - 1, 3);
    expect(summary.xirrPercent).toBeCloseTo(58.11, 1);
  });

  it('explains when XIRR cannot be computed', () => {
    const summary = computePortfolioSummary(
      [
        {
          name: 'No date',
          assetType: 'GOLD',
          units: 1,
          avgCost: 100,
          accountType: 'OTHER',
        },
      ],
      new Date('2023-01-01')
    );
    expect(summary.xirr).toBeNull();
    expect(summary.xirrNote).toMatch(/purchase dates/i);
  });
});

describe('xirr', () => {
  it('solves a simple one-year 10% return', () => {
    const rate = xirr([
      { date: new Date('2021-01-01'), amount: -1000 },
      { date: new Date('2022-01-01'), amount: 1100 },
    ]);
    expect(rate).not.toBeNull();
    expect(rate!).toBeCloseTo(0.1, 4);
  });

  it('returns null without both inflows and outflows', () => {
    expect(xirr([{ date: new Date('2021-01-01'), amount: -1000 }])).toBeNull();
    expect(
      xirr([
        { date: new Date('2021-01-01'), amount: 1000 },
        { date: new Date('2022-01-01'), amount: 1100 },
      ])
    ).toBeNull();
  });
});
