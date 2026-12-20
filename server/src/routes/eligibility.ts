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
import { generatePassportToken, verifyPassportToken } from '../auth';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, optionalAuth, AuthRequest } from '../middleware/auth';

const router = Router();

const asOfSchema = z
  .string()
  .refine((v) => !isNaN(new Date(v).getTime()), 'Enter a valid date')
  .transform((v) => new Date(v));

const checkSchema = z.object({
  category: z.string().min(1, 'Investment category is required'),
  investmentAmount: z.string().optional(),
  repatriationPreference: z.string().optional(),
  lang: z.enum(['en', 'hi']).optional(),
  asOf: asOfSchema.optional(),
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
  asOf: asOfSchema.optional(),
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
  const asOf: Date | null = req.body.asOf ?? null;
  const result = await evaluateEligibility(input, lang, asOf);

  // Persist check + results (for authenticated users only; time-machine
  // evaluations are hypothetical and are not written to history).
  let checkId: string | null = null;
  if (req.user && !asOf) {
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
    asOf: result.asOf,
    mode: result.mode,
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
  const { category, scenarios, lang: bodyLang, asOf } = req.body as z.infer<typeof simulateSchema>;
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

    const result = await evaluateEligibility(input, lang, asOf ?? null);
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
      asOf: result.asOf,
      mode: result.mode,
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

const passportSchema = z.object({
  checkId: z.string().min(1, 'checkId is required'),
});

/**
 * POST /api/eligibility/passport
 * Mint a signed, shareable snapshot of one of the caller's checks.
 * The snapshot is self-contained (rule ids/versions/outcomes) and verifiable
 * publicly for 30 days without an account.
 */
router.post(
  '/passport',
  requireAuth,
  validate(passportSchema),
  async (req: AuthRequest, res) => {
    const { checkId } = req.body as z.infer<typeof passportSchema>;
    const check = await db.findEligibilityCheckById(checkId);
    if (!check || (req.user!.role !== 'ADMIN' && check.userId !== req.user!.userId)) {
      apiError(res, 404, 'not_found', 'Eligibility check not found.');
      return;
    }
    const results = await db.listEligibilityResultsByCheck(check.id);
    const categories = await db.listInvestmentCategories(true);
    const category = check.categoryId
      ? categories.find((c: StoreInvestmentCategory) => c.id === check.categoryId)
      : undefined;

    const token = generatePassportToken({
      checkId: check.id,
      userId: check.userId,
      outcome: check.overallOutcome,
      summary: check.summary ?? '',
      countryOfResidence: check.countryOfResidence,
      residencyStatus: check.residencyStatus,
      category: category?.name ?? results[0]?.category ?? null,
      rules: results.map((r: StoreEligibilityResult) => ({
        ruleId: r.ruleId ?? null,
        outcome: r.outcome,
        version: r.version,
        sourceName: r.sourceName ?? null,
        lastVerified: r.lastVerified ? new Date(r.lastVerified).toISOString() : null,
      })),
    });

    res.status(201).json({ token, path: `/passport/${token}` });
  }
);

/** GET /api/eligibility/passport/:token - public verification of a passport */
router.get('/passport/:token', async (req, res) => {
  const payload = verifyPassportToken(req.params.token);
  if (!payload) {
    apiError(res, 401, 'invalid_passport', 'This passport link is invalid or expired.');
    return;
  }
  const labels = outcomeLabels(parseLang((req.query as any)?.lang, req.headers['accept-language'] as string | undefined));
  res.json({
    verified: true,
    checkId: payload.checkId,
    outcome: payload.outcome,
    outcomeLabel: labels[payload.outcome as keyof typeof labels] ?? payload.outcome,
    summary: payload.summary,
    countryOfResidence: payload.countryOfResidence,
    residencyStatus: payload.residencyStatus,
    category: payload.category,
    rules: payload.rules,
    issuedAt: payload.issuedAt,
  });
});

/**
 * GET /api/eligibility/changes
 * Diff the signed-in user's latest check against a fresh evaluation:
 * rules added/removed/changed since that check, and overall outcome drift.
 */
router.get('/changes', requireAuth, async (req: AuthRequest, res) => {
  const lang = parseLang((req.query as any)?.lang, req.headers['accept-language'] as string | undefined);
  const labels = outcomeLabels(lang);

  const checks = await db.listEligibilityChecksByUser(req.user!.userId);
  const latest = checks[0];
  if (!latest) {
    res.json({ hasPrevious: false, added: [], removed: [], changed: [], overallChanged: false });
    return;
  }

  const previousResults = await db.listEligibilityResultsByCheck(latest.id);
  const categories = await db.listInvestmentCategories(true);
  const category =
    (latest.categoryId && categories.find((c: StoreInvestmentCategory) => c.id === latest.categoryId)?.name) ||
    previousResults[0]?.category ||
    null;

  if (!category) {
    res.json({ hasPrevious: true, previous: { checkId: latest.id, at: latest.createdAt, outcome: latest.overallOutcome }, current: null, added: [], removed: [], changed: [], overallChanged: false });
    return;
  }

  const profile = await db.findUserProfileByUserId(req.user!.userId);
  const current = await evaluateEligibility(
    {
      countryOfResidence: latest.countryOfResidence,
      residencyStatus: latest.residencyStatus,
      category,
      investmentAmount: latest.investmentAmount ?? undefined,
      repatriationPreference: latest.repatriationPreference ?? undefined,
      existingBanking: profile?.existingBanking ?? [],
    },
    lang
  );

  const oldById = new Map<string, StoreEligibilityResult>();
  for (const r of previousResults) {
    if (r.ruleId) oldById.set(r.ruleId, r);
  }
  const newById = new Map(current.rules.map((r) => [r.ruleId, r]));

  const added = current.rules
    .filter((r) => !oldById.has(r.ruleId))
    .map((r) => ({ ruleId: r.ruleId, outcome: r.outcome, label: labels[r.outcome] ?? r.outcome, version: r.version }));

  const removed = previousResults
    .filter((r) => r.ruleId && !newById.has(r.ruleId))
    .map((r) => ({ ruleId: r.ruleId, outcome: r.outcome, version: r.version }));

  const changed = current.rules
    .filter((r) => {
      const old = oldById.get(r.ruleId);
      return old && (old.outcome !== r.outcome || old.version !== r.version);
    })
    .map((r) => {
      const old = oldById.get(r.ruleId)!;
      return {
        ruleId: r.ruleId,
        fromOutcome: old.outcome,
        toOutcome: r.outcome,
        fromVersion: old.version,
        toVersion: r.version,
      };
    });

  res.json({
    hasPrevious: true,
    previous: {
      checkId: latest.id,
      at: latest.createdAt,
      outcome: latest.overallOutcome,
      label: labels[latest.overallOutcome as keyof typeof labels] ?? latest.overallOutcome,
    },
    current: {
      outcome: current.overallOutcome,
      label: labels[current.overallOutcome] ?? current.overallOutcome,
    },
    overallChanged: latest.overallOutcome !== current.overallOutcome,
    added,
    removed,
    changed,
  });
});

export default router;
