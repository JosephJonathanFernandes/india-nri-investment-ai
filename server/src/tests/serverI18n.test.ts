import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  parseLang,
  outcomeLabels,
  engineSummary,
  hindiRuleExplanation,
  hindiCategoryFields,
} from '../services/serverI18n';
import { estimateTax } from '../services/taxEstimator';
import { projectGoal } from '../services/goalPlanner';
import { buildComplianceCalendar } from '../services/complianceCalendar';
import { db } from '../db';
import { seedDemoData } from '../seed';
import { evaluateEligibility } from '../services/eligibilityEngine';

describe('serverI18n', () => {
  it('parses explicit lang before Accept-Language', () => {
    expect(parseLang('hi')).toBe('hi');
    expect(parseLang('en', 'hi-IN')).toBe('en');
    expect(parseLang(undefined, 'hi-IN,en;q=0.9')).toBe('hi');
    expect(parseLang(undefined, 'en-US')).toBe('en');
    expect(parseLang('fr')).toBe('en');
  });

  it('provides Hindi outcome labels', () => {
    expect(outcomeLabels('hi').POTENTIALLY_ELIGIBLE).toBe('संभावित रूप से पात्र');
    expect(outcomeLabels('en').UNRESOLVED).toBe('Unresolved — manual review');
  });

  it('localizes engine summaries while keeping English identical', () => {
    const en = engineSummary('en', {
      outcome: 'POTENTIALLY_ELIGIBLE',
      unresolved: false,
      hasRestriction: false,
      hasVerification: false,
      noRules: false,
    });
    expect(en).toContain('may be available to you');
    const hi = engineSummary('hi', {
      outcome: 'UNRESOLVED',
      unresolved: true,
      hasRestriction: true,
      hasVerification: false,
      noRules: false,
    });
    expect(hi).toContain('मैनुअल समीक्षा');
  });

  it('translates single and loop-generated rule explanations', () => {
    expect(hindiRuleExplanation('MF-US-001')).toContain('म्युचुअल फंड');
    expect(hindiRuleExplanation('ETF-UnitedStates-001')).toContain('ETF');
    expect(hindiRuleExplanation('FD-Singapore-001')).toContain('सावधि जमा');
    expect(hindiRuleExplanation('REIT-Canada-001')).toContain('REIT');
    expect(hindiRuleExplanation('UNKNOWN-001')).toBeUndefined();
  });

  it('translates category guidance fields', () => {
    const fields = hindiCategoryFields('Indian Mutual Funds');
    expect(fields?.accountType).toContain('NRE');
    expect(fields?.conditionsDetail).toContain('SEBI');
    expect(hindiCategoryFields('No Such Category')).toBeUndefined();
  });
});

describe('localized services', () => {
  beforeAll(async () => {
    await seedDemoData();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('tax estimator returns Hindi narratives', () => {
    const est = estimateTax(
      {
        investmentType: 'Indian Mutual Funds (Equity)',
        investmentAmount: 1000000,
        purchaseValue: 800000,
        saleValue: 1000000,
        holdingPeriodYears: 2,
        countryOfTaxResidence: 'United States',
      },
      'hi'
    );
    expect(est.indianTaxConsiderations).toContain('दर्शनीय');
    expect(est.limitations[0]).toContain('शैक्षिक चित्रण');
    expect(est.repatriationQuestions[0]).toContain('NRE');
  });

  it('goal suggestion is localized', () => {
    const p = projectGoal(
      {
        targetAmount: 1000000,
        currentAmount: 0,
        monthlyContribution: 10000,
        expectedReturnPct: 12,
        targetDate: new Date(Date.now() + 10 * 365 * 86400000),
      },
      new Date(),
      'hi'
    );
    expect(p.suggestion).toContain('लंबी अवधि');
  });

  it('calendar events are localized', () => {
    const cal = buildComplianceCalendar({
      now: new Date('2026-12-16T00:00:00Z'),
      residencyStatus: 'NRI',
      countryOfResidence: 'United States',
      lang: 'hi',
    });
    const itr = cal.events.find((e) => e.id === 'itr-filing');
    expect(itr?.title).toContain('आयकर रिटर्न');
    expect(
      cal.eventDriven.some((e) => e.title.includes('15CA'))
    ).toBe(true);
    expect(cal.disclaimer).toContain('केवल सलाहकारी');
  });

  it('eligibility engine returns Hindi explanation and summary', async () => {
    const res = await evaluateEligibility(
      {
        countryOfResidence: 'United States',
        residencyStatus: 'NRI',
        category: 'Indian Mutual Funds',
      },
      'hi'
    );
    expect(res.summary).toContain('उपलब्ध हो सकता है');
    expect(res.rules.length).toBeGreaterThan(0);
    expect(res.rules[0].explanation).toContain('म्युचुअल फंड');
    expect(res.rules[0].accountType).toContain('NRE');
  });
});
