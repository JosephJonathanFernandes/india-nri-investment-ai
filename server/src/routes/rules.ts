import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, requireAdmin, optionalAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';

const router = Router();

const ruleSchema = z.object({
  ruleId: z.string().min(1),
  categoryId: z.string().min(1),
  jurisdiction: z.string().min(1),
  investorCategory: z.string().min(1),
  conditions: z.array(z.record(z.string(), z.any())).min(1),
  outcome: z.string().min(1),
  explanation: z.string().min(1),
  conditionsDetail: z.string().optional(),
  exceptions: z.string().optional(),
  accountType: z.string().optional(),
  documentation: z.string().optional(),
  repatriation: z.string().optional(),
  taxConsiderations: z.string().optional(),
  sourceUrl: z.string().url().optional().nullable(),
  sourceName: z.string().optional(),
  effectiveFrom: z.string().datetime().optional().nullable(),
  effectiveTo: z.string().datetime().optional().nullable(),
  lastVerified: z.string().datetime().optional().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  version: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

/** GET /api/rules */
router.get('/', requireAuth, async (_req, res) => {
  const filter: any = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q = (_req as any).query;
  if (q.categoryId) filter.categoryId = q.categoryId;
  if (q.jurisdiction) filter.jurisdiction = q.jurisdiction;
  if (q.investorCategory) filter.investorCategory = q.investorCategory;
  if (q.isActive !== undefined) filter.isActive = q.isActive === 'true';
  if (q.status) filter.status = q.status;
  const rules = await db.listEligibilityRules(filter);
  res.json({ rules });
});

const reportSchema = z.object({
  reason: z.enum(['OUTDATED', 'INCORRECT', 'SOURCE_UNAVAILABLE', 'OTHER']),
  details: z.string().max(2000).optional(),
});

/**
 * GET /api/rules/explorer
 *
 * Public, read-only view of the rules database for transparency: only
 * published, active rules are exposed, with their sources and verification
 * dates. Supports search and filters with pagination.
 */
router.get('/explorer', optionalAuth, async (req, res) => {
  const q = req.query as any;
  const limit = Math.min(parseInt(q.limit ?? '20', 10) || 20, 50);
  const offset = Math.max(parseInt(q.offset ?? '0', 10) || 0, 0);

  const filter: any = { isActive: true };
  filter.status = q.status && q.status !== 'ALL' ? q.status : 'PUBLISHED';
  if (q.categoryId) filter.categoryId = q.categoryId;
  if (q.jurisdiction) filter.jurisdiction = q.jurisdiction;
  if (q.investorCategory) filter.investorCategory = q.investorCategory;

  const [allRules, categories] = await Promise.all([
    db.listEligibilityRules(filter),
    db.listInvestmentCategories(true),
  ]);
  const categoryMap = new Map(categories.map((c: any) => [c.id, c]));

  let rules = allRules.map((r: any) => ({
    id: r.id,
    ruleId: r.ruleId,
    categoryId: r.categoryId,
    categoryName: categoryMap.get(r.categoryId)?.name ?? 'Unknown category',
    jurisdiction: r.jurisdiction,
    investorCategory: r.investorCategory,
    outcome: r.outcome,
    explanation: r.explanation,
    conditionsDetail: r.conditionsDetail,
    exceptions: r.exceptions,
    accountType: r.accountType,
    documentation: r.documentation,
    repatriation: r.repatriation,
    taxConsiderations: r.taxConsiderations,
    sourceUrl: r.sourceUrl,
    sourceName: r.sourceName,
    effectiveFrom: r.effectiveFrom,
    effectiveTo: r.effectiveTo,
    lastVerified: r.lastVerified,
    status: r.status,
    version: r.version,
  }));

  if (q.q) {
    const needle = String(q.q).toLowerCase();
    rules = rules.filter(
      (r: any) =>
        r.ruleId.toLowerCase().includes(needle) ||
        r.explanation.toLowerCase().includes(needle) ||
        r.jurisdiction.toLowerCase().includes(needle) ||
        r.categoryName.toLowerCase().includes(needle) ||
        (r.sourceName ?? '').toLowerCase().includes(needle)
    );
  }

  const total = rules.length;
  const page = rules.slice(offset, offset + limit);

  res.json({
    rules: page,
    total,
    limit,
    offset,
    hasMore: offset + page.length < total,
    categories: categories.map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })),
  });
});

/** POST /api/rules/:id/report - flag a rule as outdated or incorrect */
router.post(
  '/:id/report',
  requireAuth,
  validate(reportSchema),
  auditLog('RULE_REPORT', 'RuleReport'),
  async (req: AuthRequest, res) => {
    const rule = await db.findEligibilityRuleById(req.params.id);
    if (!rule) {
      apiError(res, 404, 'not_found', 'Rule not found.');
      return;
    }
    const { reason, details } = req.body as z.infer<typeof reportSchema>;
    const report = await db.createRuleReport({
      ruleId: rule.ruleId,
      ruleInternalId: rule.id,
      userId: req.user!.userId,
      reason,
      details: details ?? null,
      status: 'OPEN',
    });
    res.status(201).json({ report });
  }
);

/** GET /api/rules/:id */
router.get('/:id', requireAuth, async (req, res) => {
  const rule = await db.findEligibilityRuleById(req.params.id);
  if (!rule) {
    apiError(res, 404, 'not_found', 'Rule not found.');
    return;
  }
  res.json({ rule });
});

/** POST /api/rules (admin) */
router.post('/', requireAuth, requireAdmin, validate(ruleSchema), async (req: AuthRequest, res) => {
  const data = req.body as z.infer<typeof ruleSchema>;
  const existing = await db.findEligibilityRuleByRuleId(data.ruleId);
  if (existing) {
    apiError(res, 409, 'rule_id_exists', 'A rule with this ruleId already exists.');
    return;
  }
  const rule = await db.createEligibilityRule({
    ...data,
    version: data.version ?? 1,
    isActive: data.isActive ?? true,
    effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : undefined,
    effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : undefined,
    lastVerified: data.lastVerified ? new Date(data.lastVerified) : undefined,
    status: data.status ?? 'DRAFT',
  });
  res.status(201).json({ rule });
});

/** PUT /api/rules/:id (admin) */
router.put(
  '/:id',
  requireAuth,
  requireAdmin,
  validate(ruleSchema),
  async (req: AuthRequest, res) => {
    const rule = await db.findEligibilityRuleById(req.params.id);
    if (!rule) {
      apiError(res, 404, 'not_found', 'Rule not found.');
      return;
    }
    const data = req.body as z.infer<typeof ruleSchema>;
    const updated = await db.updateEligibilityRule(rule.id, {
      ...data,
      effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : rule.effectiveFrom,
      effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : rule.effectiveTo,
      lastVerified: data.lastVerified ? new Date(data.lastVerified) : rule.lastVerified,
      status: data.status ?? rule.status,
    });
    res.json({ rule: updated });
  }
);

/** DELETE /api/rules/:id (admin) */
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const deleted = await db.deleteEligibilityRule(req.params.id);
  if (!deleted) {
    apiError(res, 404, 'not_found', 'Rule not found.');
    return;
  }
  res.json({ ok: true });
});

export default router;
