import { describe, it, expect } from 'vitest';
import { projectGoal } from '../services/goalPlanner';

describe('goal planner', () => {
  const now = new Date('2026-01-01T00:00:00Z');

  it('solves the required monthly contribution for a 10-year target', () => {
    const p = projectGoal(
      {
        targetAmount: 10000000,
        currentAmount: 0,
        monthlyContribution: 0,
        expectedReturnPct: 12,
        targetDate: new Date('2036-01-01T00:00:00Z'),
      },
      now
    );
    expect(p.monthsRemaining).toBe(120);
    expect(p.horizonLabel).toBe('LONG');
    // PMT at 12% effective (monthly ~0.9489%) for 1cr over 120 months ≈ ₹43.5k
    expect(p.requiredMonthlyContribution).toBeGreaterThan(40000);
    expect(p.requiredMonthlyContribution).toBeLessThan(47000);
    expect(p.onTrack).toBe(false);
    expect(p.shortfall).toBe(10000000);
  });

  it('projects corpus from lump sum plus contributions', () => {
    const p = projectGoal(
      {
        targetAmount: 1000000,
        currentAmount: 500000,
        monthlyContribution: 10000,
        expectedReturnPct: 12,
        targetDate: new Date('2027-01-01T00:00:00Z'),
      },
      now
    );
    expect(p.monthsRemaining).toBe(12);
    expect(p.projectedFromCurrent).toBeGreaterThan(500000);
    expect(p.projectedFromContributions).toBeGreaterThan(120000);
    expect(p.projectedCorpus).toBe(p.projectedFromCurrent + p.projectedFromContributions);
    expect(p.progressPercent).toBe(50);
  });

  it('handles zero return with straight-line math', () => {
    const p = projectGoal(
      {
        targetAmount: 120000,
        currentAmount: 0,
        monthlyContribution: 0,
        expectedReturnPct: 0,
        targetDate: new Date('2027-01-01T00:00:00Z'),
      },
      now
    );
    expect(p.requiredMonthlyContribution).toBe(10000);
    expect(p.horizonLabel).toBe('SHORT');
  });

  it('reports on-track when current corpus plus growth covers the target', () => {
    const p = projectGoal(
      {
        targetAmount: 100000,
        currentAmount: 100000,
        monthlyContribution: 0,
        expectedReturnPct: 10,
        targetDate: new Date('2027-01-01T00:00:00Z'),
      },
      now
    );
    expect(p.onTrack).toBe(true);
    expect(p.requiredMonthlyContribution).toBe(0);
    expect(p.shortfall).toBe(0);
    expect(p.progressPercent).toBe(100);
  });

  it('classifies horizon labels by years remaining', () => {
    const base = { targetAmount: 100000, currentAmount: 0, monthlyContribution: 1000, expectedReturnPct: 10 };
    expect(projectGoal({ ...base, targetDate: '2028-01-01' }, now).horizonLabel).toBe('SHORT');
    expect(projectGoal({ ...base, targetDate: '2031-01-01' }, now).horizonLabel).toBe('MEDIUM');
    expect(projectGoal({ ...base, targetDate: '2036-01-01' }, now).horizonLabel).toBe('LONG');
  });

  it('handles an overdue target date without negative months', () => {
    const p = projectGoal(
      {
        targetAmount: 100000,
        currentAmount: 10000,
        monthlyContribution: 0,
        expectedReturnPct: 12,
        targetDate: new Date('2025-01-01T00:00:00Z'),
      },
      now
    );
    expect(p.monthsRemaining).toBe(0);
    expect(p.requiredMonthlyContribution).toBe(90000);
  });
});
