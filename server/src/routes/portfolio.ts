import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';
import {
  computePortfolioSummary,
  parseHoldingsCsv,
  CSV_TEMPLATE,
} from '../services/portfolio';

const router = Router();

/** GET /api/portfolio/template - downloadable CSV template (public) */
router.get('/template', (_req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="nri-portfolio-template.csv"');
  res.send(CSV_TEMPLATE);
});

router.use(requireAuth);

const assetTypeEnum = z.enum([
  'EQUITY_MF',
  'LISTED_EQUITY',
  'DEBT_MF',
  'PROPERTY',
  'FIXED_DEPOSIT',
  'GOLD',
  'OTHER',
]);
const accountTypeEnum = z.enum(['NRE', 'NRO', 'DEMAT', 'OTHER']);

const holdingSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200).trim(),
  symbol: z.string().max(40).optional(),
  assetType: assetTypeEnum,
  units: z.number().positive('Units must be positive'),
  avgCost: z.number().nonnegative('Average cost must be zero or more'),
  currentPrice: z.number().nonnegative().optional(),
  accountType: accountTypeEnum.optional(),
  purchaseDate: z.string().optional(),
  notes: z.string().max(500).optional(),
});

const updateSchema = holdingSchema.partial();

const importSchema = z.object({
  csv: z.string().min(1, 'CSV content is required').max(200000),
});

function toDate(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return isNaN(date.getTime()) ? undefined : date;
}

/** GET /api/portfolio - holdings + computed summary */
router.get('/', async (req: AuthRequest, res) => {
  const holdings = await db.listHoldingsByUser(req.user!.userId);
  res.json({ holdings, summary: computePortfolioSummary(holdings) });
});

/** POST /api/portfolio/holdings - add a holding */
router.post(
  '/holdings',
  validate(holdingSchema),
  auditLog('HOLDING_CREATE', 'Holding'),
  async (req: AuthRequest, res) => {
    const data = req.body as z.infer<typeof holdingSchema>;
    const holding = await db.createHolding({
      ...data,
      accountType: data.accountType ?? 'NRO',
      purchaseDate: toDate(data.purchaseDate) ?? null,
      userId: req.user!.userId,
    });
    res.status(201).json({ holding });
  }
);

/** PUT /api/portfolio/holdings/:id - update a holding */
router.put('/holdings/:id', validate(updateSchema), async (req: AuthRequest, res) => {
  const holding = await db.findHoldingById(req.params.id);
  if (!holding) {
    apiError(res, 404, 'not_found', 'Holding not found.');
    return;
  }
  if (req.user!.role !== 'ADMIN' && holding.userId !== req.user!.userId) {
    apiError(res, 403, 'forbidden', 'You can only edit your own holdings.');
    return;
  }
  const data = req.body as z.infer<typeof updateSchema>;
  const updated = await db.updateHolding(holding.id, {
    ...data,
    ...(data.purchaseDate !== undefined
      ? { purchaseDate: toDate(data.purchaseDate) ?? null }
      : {}),
  });
  res.json({ holding: updated });
});

/** DELETE /api/portfolio/holdings/:id */
router.delete('/holdings/:id', async (req: AuthRequest, res) => {
  const holding = await db.findHoldingById(req.params.id);
  if (!holding) {
    apiError(res, 404, 'not_found', 'Holding not found.');
    return;
  }
  if (req.user!.role !== 'ADMIN' && holding.userId !== req.user!.userId) {
    apiError(res, 403, 'forbidden', 'You can only delete your own holdings.');
    return;
  }
  await db.deleteHolding(holding.id);
  res.json({ ok: true });
});

/** POST /api/portfolio/import - import holdings from CSV text */
router.post(
  '/import',
  validate(importSchema),
  auditLog('HOLDING_IMPORT', 'Holding'),
  async (req: AuthRequest, res) => {
    const { csv } = req.body as z.infer<typeof importSchema>;
    const parsed = parseHoldingsCsv(csv);

    for (const row of parsed.rows) {
      await db.createHolding({
        ...row,
        purchaseDate: row.purchaseDate ?? null,
        userId: req.user!.userId,
      });
    }

    const holdings = await db.listHoldingsByUser(req.user!.userId);
    res.json({
      imported: parsed.rows.length,
      errors: parsed.errors,
      holdings,
      summary: computePortfolioSummary(holdings),
    });
  }
);

export default router;
