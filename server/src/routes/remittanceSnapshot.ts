import { Router } from 'express';
import { z } from 'zod';
import { compareRemittance, MID_RATES_TO_INR } from '../services/remittance';
import { generateRemittanceSnapshotToken, verifyRemittanceSnapshotToken } from '../auth';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

const snapshotSchema = z.object({
  amount: z.number().positive('Amount must be positive'),
  fromCurrency: z.enum(Object.keys(MID_RATES_TO_INR) as [string, ...string[]]),
  toCurrency: z.enum(Object.keys(MID_RATES_TO_INR) as [string, ...string[]]).optional(),
  mode: z.enum(['send', 'receive']).optional(),
});

/** POST /api/remittance/snapshot — mint a signed, shareable comparison snapshot (auth required). */
router.post('/snapshot', requireAuth, validate(snapshotSchema), async (req: AuthRequest, res) => {
  const { amount, fromCurrency, toCurrency, mode } = req.body as z.infer<typeof snapshotSchema>;
  const cmp = compareRemittance(amount, fromCurrency, toCurrency ?? 'INR', mode ?? 'send');
  const token = generateRemittanceSnapshotToken({
    userId: req.user!.userId,
    mode: cmp.mode,
    amount: cmp.amount,
    fromCurrency: cmp.fromCurrency,
    toCurrency: cmp.toCurrency,
    midRate: cmp.midRate,
    version: cmp.version,
    bestChannelId: cmp.bestChannelId,
    rows: cmp.rows.map((r) => ({
      channelId: r.channelId,
      label: r.label,
      receivedInr: r.receivedInr,
      totalCostInr: r.totalCostInr,
      costPercent: r.costPercent,
      ...(r.sendAmount !== undefined ? { sendAmount: r.sendAmount } : {}),
      ...(r.savingsVsWorstInr !== undefined ? { savingsVsWorstInr: r.savingsVsWorstInr } : {}),
    })),
  });
  res.status(201).json({ token, path: `/remittance/quote/${token}`, comparison: cmp });
});

/** GET /api/remittance/snapshot/:token — public verification of a snapshot. */
router.get('/snapshot/:token', async (req, res) => {
  const payload = verifyRemittanceSnapshotToken(req.params.token);
  if (!payload) {
    apiError(res, 401, 'invalid_snapshot', 'This remittance quote link is invalid or expired.');
    return;
  }
  res.json({
    verified: true,
    mode: payload.mode,
    amount: payload.amount,
    fromCurrency: payload.fromCurrency,
    toCurrency: payload.toCurrency,
    midRate: payload.midRate,
    version: payload.version,
    bestChannelId: payload.bestChannelId,
    rows: payload.rows,
    issuedAt: payload.issuedAt,
  });
});

export default router;
