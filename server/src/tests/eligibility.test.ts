import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { memory, db, usePrisma } from '../db';
import { evaluateEligibility } from '../services/eligibilityEngine';
import { seedDemoData } from '../seed';

describe('eligibility engine', () => {
  beforeAll(async () => {
    await seedDemoData();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('US NRI + mutual funds is potentially eligible and illustrative', async () => {
    const res = await evaluateEligibility({
      countryOfResidence: 'United States',
      residencyStatus: 'NRI',
      category: 'Indian Mutual Funds',
    });
    expect(res.overallOutcome).toBe('POTENTIALLY_ELIGIBLE');
    expect(res.rules.length).toBeGreaterThan(0);
    expect(res.rules[0].isIllustrative).toBe(false);
    expect(res.unresolved).toBe(false);
  });

  it('US OTHER + listed equities is a potential restriction', async () => {
    const res = await evaluateEligibility({
      countryOfResidence: 'United States',
      residencyStatus: 'OTHER',
      category: 'Listed Indian Equities',
    });
    expect(res.overallOutcome).toBe('POTENTIAL_RESTRICTION');
  });

  it('Canada NRI + mutual funds requires verification', async () => {
    const res = await evaluateEligibility({
      countryOfResidence: 'Canada',
      residencyStatus: 'NRI',
      category: 'Indian Mutual Funds',
    });
    expect(res.overallOutcome).toBe('VERIFICATION_REQUIRED');
  });

  it('unsupported country + mutual funds is insufficient info', async () => {
    const res = await evaluateEligibility({
      countryOfResidence: 'France',
      residencyStatus: 'NRI',
      category: 'Indian Mutual Funds',
    });
    expect(res.overallOutcome).toBe('INSUFFICIENT_INFO');
  });

  it('real estate US NRI requires verification', async () => {
    const res = await evaluateEligibility({
      countryOfResidence: 'United States',
      residencyStatus: 'NRI',
      category: 'Real Estate',
    });
    expect(res.overallOutcome).toBe('VERIFICATION_REQUIRED');
  });

  it('fixed deposits any NRI is potentially eligible', async () => {
    const res = await evaluateEligibility({
      countryOfResidence: 'Singapore',
      residencyStatus: 'NRI',
      category: 'Fixed Deposits',
    });
    expect(res.overallOutcome).toBe('POTENTIALLY_ELIGIBLE');
  });

  it('stores rules with review status and source', async () => {
    const rules = await db.listEligibilityRules({ isActive: true });
    const usRule = rules.find((r) => r.ruleId === 'MF-US-001');
    expect(usRule).toBeDefined();
    expect(usRule.status).toBe('PUBLISHED');
    expect(usRule.sourceUrl).toContain('sebi.gov.in');
  });

  it('in-memory store exposes rules', async () => {
    // usePrisma should be false in test env (no DATABASE_URL)
    expect(usePrisma).toBe(false);
    const rules = await memory.listEligibilityRules({ isActive: true });
    expect(rules.length).toBeGreaterThan(0);
  });

  describe('explainability', () => {
    const createdRuleIds: string[] = [];
    let categoryName = '';

    beforeAll(async () => {
      const categories = await db.listInvestmentCategories(true);
      const category = categories[0];
      categoryName = category.name;
      const base = {
        categoryId: category.id,
        jurisdiction: 'France',
        investorCategory: 'NRI',
        conditions: [{ key: 'countryOfResidence', operator: 'eq', value: 'France' }],
        explanation: 'Explainability test rule',
        status: 'PUBLISHED',
        isActive: true,
        version: 1,
      };
      const a = await db.createEligibilityRule({
        ...base,
        ruleId: 'EXPL-001',
        outcome: 'POTENTIALLY_ELIGIBLE',
      });
      const b = await db.createEligibilityRule({
        ...base,
        ruleId: 'EXPL-002',
        outcome: 'POTENTIAL_RESTRICTION',
      });
      const c = await db.createEligibilityRule({
        ...base,
        ruleId: 'EXPL-003',
        outcome: 'POTENTIALLY_ELIGIBLE',
        conditions: [
          { key: 'repatriationPreference', operator: 'eq', value: 'Prefer full repatriation where legally permitted' },
        ],
      });
      createdRuleIds.push(a.id, b.id, c.id);
    });

    afterAll(async () => {
      for (const id of createdRuleIds) await db.deleteEligibilityRule(id);
    });

    it('reports conflicting rule outcomes and flags the verdict unresolved', async () => {
      const res = await evaluateEligibility({
        countryOfResidence: 'France',
        residencyStatus: 'NRI',
        category: categoryName,
      });
      expect(res.overallOutcome).toBe('UNRESOLVED');
      expect(res.unresolved).toBe(true);
      expect(res.rulesConsidered).toBe(3);
      expect(res.conflicts.length).toBe(2);
      const outcomes = res.conflicts.map((c) => c.outcome).sort();
      expect(outcomes).toEqual(['POTENTIALLY_ELIGIBLE', 'POTENTIAL_RESTRICTION']);
    });

    it('reports missing inputs that blocked a rule from being evaluated', async () => {
      const res = await evaluateEligibility({
        countryOfResidence: 'France',
        residencyStatus: 'NRI',
        category: categoryName,
      });
      expect(res.missingInputs).toContain('repatriationPreference');
    });

    it('no longer reports the input as missing once provided', async () => {
      const res = await evaluateEligibility({
        countryOfResidence: 'France',
        residencyStatus: 'NRI',
        category: categoryName,
        repatriationPreference: 'Prefer full repatriation where legally permitted',
      });
      expect(res.missingInputs).not.toContain('repatriationPreference');
    });
  });
});
