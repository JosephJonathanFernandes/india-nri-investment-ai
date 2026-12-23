import { Router } from 'express';
import { z } from 'zod';
import { compareRemittance, MID_RATES_TO_INR } from '../services/remittance';
import { validate } from '../middleware/validation';
import { optionalAuth } from '../middleware/auth';

const router = Router();

const compareSchema = z.object({
  amount: z.number().positive('Amount must be positive'),
  fromCurrency: z.enum(Object.keys(MID_RATES_TO_INR) as [string, ...string[]]),
  toCurrency: z.enum(Object.keys(MID_RATES_TO_INR) as [string, ...string[]]).optional(),
  mode: z.enum(['send', 'receive']).optional(),
});

/** POST /api/remittance/compare */
router.post('/compare', optionalAuth, validate(compareSchema), async (req, res) => {
  const { amount, fromCurrency, toCurrency, mode } = req.body as z.infer<typeof compareSchema>;
  res.json({ comparison: compareRemittance(amount, fromCurrency, toCurrency ?? 'INR', mode ?? 'send') });
});

/** GET /api/remittance/currencies */
router.get('/currencies', async (_req, res) => {
  res.json({ currencies: Object.keys(MID_RATES_TO_INR) });
});

export default router;
