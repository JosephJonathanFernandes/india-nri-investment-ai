import { Router } from 'express';
import { z } from 'zod';
import {
  db,
  type StoreEligibilityCheck,
  type StoreEligibilityResult,
  type StoreInvestmentCategory,
} from '../db';
import {
  evaluateEligibility,
  outcomeLabels,
  type EligibilityInput,
} from '../services/eligibilityEngine';
import { parseLang } from '../services/serverI18n';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, optionalAuth, AuthRequest } from '../middleware/auth';

const router = Router();

const checkSchema = z.object({
  category: z.string().min(1, 'Investment category is required'),
  investmentAmount: z.string().optional(),
  repatriationPreference: z.string().optional(),
  lang: z.enum(['en', 'hi']).optional(),
});

const simulateScenarioSchema = z.object({
  label: z.string().max(80).optional(),
  countryOfResidence: z.string().min(1, 'Country of residence is required'),
  residencyStatus: z.string().min(1, 'Residency status is required'),
  category: z.string().min(1).optional(),
  repatriationPreference: z.string().optional(),
  investmentAmount: z.string().optional(),
  existingBanking: z.array(z.string()).optional(),
});

const simulateSchema = z.object({
  category: z.string().min(1).optional(),
  lang: z.enum(['en', 'hi']).optional(),
  scenarios: z.array(simulateScenarioSchema).min(1).max(5),
});

/** POST /api/eligibility/check */
router.post('/check', optionalAuth, validate(checkSchema), async (req: AuthRequest, res) => {
  const profile = await (req.user ? db.findUserProfileByUserId(req.user.userId) : null);

  const countryOfResidence = profile?.countryOfResidence || req.body.countryOfResidence || '';
  const residencyStatus = profile?.residencyStatus || req.body.residencyStatus || '';

  if (!countryOfResidence || !residencyStatus) {
    apiError(
      res,
      400,
      'profile_incomplete',
      'Complete your onboarding profile before running an eligibility check.'
    );
    return;
  }

  const input: EligibilityInput = {
    countryOfResidence,
    residencyStatus,
    category: req.body.category,
    investmentAmount: req.body.investmentAmount ?? undefined,
    repatriationPreference:
      req.body.repatriationPreference ?? profile?.repatriationPreference ?? undefined,
    existingBanking: profile?.existingBanking ?? [],
  };

  const lang = parseLang(req.body.lang, req.headers['accept-language'] as string | undefined);
  const labels = outcomeLabels(lang);
  const result = await evaluateEligibility(input, lang);

  // Persist check + results (for authenticated users only).
  let checkId: string | null = null;
  if (req.user) {
    const categories = await db.listInvestmentCategories(true);
    const category = categories.find(
      (c: StoreInvestmentCategory) =>
        c.name.toLowerCase() === input.category.toLowerCase() || c.slug === input.category
    );
    const check = await db.createEligibilityCheck({
      userId: req.user.userId,
      categoryId: category?.id ?? null,
      countryOfResidence: input.countryOfResidence,
      residencyStatus: input.residencyStatus,
      investmentAmount: input.investmentAmount ? String(input.investmentAmount) : null,
      repatriationPreference: input.repatriationPreference ?? null,
      overallOutcome: result.overallOutcome,
      summary: result.summary,
    });
    checkId = check.id;

    for (const rule of result.rules) {
      await db.createEligibilityResult({
        checkId,
        ruleId: rule.ruleId || undefined,
        category: rule.category,
        outcome: rule.outcome,
        explanation: rule.explanation,
        conditions: rule.conditions ?? undefined,
        exceptions: rule.exceptions ?? undefined,
        accountType: rule.accountType ?? undefined,
        documentation: rule.documentation ?? undefined,
        repatriation: rule.repatriation ?? undefined,
        taxConsiderations: rule.taxConsiderations ?? undefined,
        sourceUrl: rule.sourceUrl ?? undefined,
        sourceName: rule.sourceName ?? undefined,
        effectiveFrom: rule.effectiveFrom ?? undefined,
        effectiveTo: rule.effectiveTo ?? undefined,
        lastVerified: rule.lastVerified ?? undefined,
        status: rule.status,
        reviewStatus:
          rule.status === 'PUBLISHED' ? 'VERIFIED' : rule.status === 'ARCHIVED' ? 'OUTDATED' : 'ILLUSTRATIVE',
        version: rule.version,
        isIllustrative: rule.isIllustrative,
      });
    }
  }

  res.json({
    checkId,
    overallOutcome: result.overallOutcome,
    overallLabel: labels[result.overallOutcome] ?? result.overallOutcome,
    unresolved: result.unresolved,
    summary: result.summary,
    conflicts: result.conflicts,
    missingInputs: result.missingInputs,
    rulesConsidered: result.rulesConsidered,
    results: result.rules.map((r) => ({
      ruleId: r.ruleId,
      category: r.category,
      outcome: r.outcome,
      label: labels[r.outcome] ?? r.outcome,
      explanation: r.explanation,
      conditions: r.conditions,
      exceptions: r.exceptions,
      accountType: r.accountType,
      documentation: r.documentation,
      repatriation: r.repatriation,
      taxConsiderations: r.taxConsiderations,
      sourceUrl: r.sourceUrl,
      sourceName: r.sourceName,
      effectiveFrom: r.effectiveFrom,
      effectiveTo: r.effectiveTo,
      lastVerified: r.lastVerified, reviewStatus: (r as any).reviewStatus,
      status: r.status,
      version: r.version,
      isIllustrative: r.isIllustrative,
      matchReasons: r.matchReasons,
    })),
  });
});

/**
 * POST /api/eligibility/simulate
 *
 * Runs the same deterministic rules engine for up to five hypothetical
 * profiles side by side ("what if I moved to the UAE?", "NRI vs OCI?").
 * Nothing is persisted: this is a comparison sandbox.
 */
router.post('/simulate', optionalAuth, validate(simulateSchema), async (req, res) => {
  const { category, scenarios, lang: bodyLang } = req.body as z.infer<typeof simulateSchema>;
  const lang = parseLang(bodyLang, req.headers['accept-language'] as string | undefined);
  const labels = outcomeLabels(lang);

  const evaluated = [];
  for (const scenario of scenarios) {
    const scenarioCategory = scenario.category ?? category;
    if (!scenarioCategory) {
      apiError(
        res,
        400,
        'category_required',
        'Provide an investment category for the request or for every scenario.'
      );
      return;
    }

    const input: EligibilityInput = {
      countryOfResidence: scenario.countryOfResidence,
      residencyStatus: scenario.residencyStatus,
      category: scenarioCategory,
      investmentAmount: scenario.investmentAmount,
      repatriationPreference: scenario.repatriationPreference,
      existingBanking: scenario.existingBanking ?? [],
    };

    const result = await evaluateEligibility(input, lang);
    evaluated.push({
      label: scenario.label ?? `${scenario.countryOfResidence} · ${scenario.residencyStatus}`,
      input: {
        countryOfResidence: input.countryOfResidence,
        residencyStatus: input.residencyStatus,
        category: input.category,
        repatriationPreference: input.repatriationPreference ?? null,
        investmentAmount: input.investmentAmount ?? null,
        existingBanking: input.existingBanking ?? [],
      },
      overallOutcome: result.overallOutcome,
      overallLabel: labels[result.overallOutcome] ?? result.overallOutcome,
      unresolved: result.unresolved,
      summary: result.summary,
      conflicts: result.conflicts,
      missingInputs: result.missingInputs,
      rulesConsidered: result.rulesConsidered,
      results: result.rules.map((r) => ({
        ruleId: r.ruleId,
        category: r.category,
        outcome: r.outcome,
        label: labels[r.outcome] ?? r.outcome,
        explanation: r.explanation,
        sourceUrl: r.sourceUrl,
        sourceName: r.sourceName,
        lastVerified: r.lastVerified, reviewStatus: (r as any).reviewStatus,
        version: r.version,
        isIllustrative: r.isIllustrative,
        matchReasons: r.matchReasons,
      })),
    });
  }

  res.json({ scenarios: evaluated, evaluatedAt: new Date().toISOString() });
});

/** GET /api/eligibility/history */
router.get('/history', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const checks = await db.listEligibilityChecksByUser(userId);

  const enriched = await Promise.all(
    checks.map(async (check: StoreEligibilityCheck) => {
      const results = await db.listEligibilityResultsByCheck(check.id);
      return {
        id: check.id,
        categoryId: check.categoryId,
        countryOfResidence: check.countryOfResidence,
        residencyStatus: check.residencyStatus,
        investmentAmount: check.investmentAmount,
        repatriationPreference: check.repatriationPreference,
        overallOutcome: check.overallOutcome,
        summary: check.summary,
        createdAt: check.createdAt,
        resultsCount: results.length,
        results: results.map((r: StoreEligibilityResult) => ({
          id: r.id,
          category: r.category,
          outcome: r.outcome,
          explanation: r.explanation,
          conditions: r.conditions,
          exceptions: r.exceptions,
          accountType: r.accountType,
          documentation: r.documentation,
          repatriation: r.repatriation,
          taxConsiderations: r.taxConsiderations,
          sourceUrl: r.sourceUrl,
          sourceName: r.sourceName,
          effectiveFrom: r.effectiveFrom,
          effectiveTo: r.effectiveTo,
          lastVerified: r.lastVerified, reviewStatus: (r as any).reviewStatus,
          status: r.status,
          version: r.version,
          isIllustrative: r.isIllustrative,
        })),
      };
    })
  );

  res.json({ checks: enriched });
});

export default router;
