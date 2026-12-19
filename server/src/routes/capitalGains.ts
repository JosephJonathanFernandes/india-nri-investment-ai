import { Router } from 'express';
import { z } from 'zod';
import {
  buildCapitalGainsReport,
  CAPITAL_GAINS_VERSION,
  type AssetType,
} from '../services/capitalGains';
import { validate } from '../middleware/validation';
import { parseLang } from '../services/serverI18n';
import { optionalAuth, AuthRequest } from '../middleware/auth';

const router = Router();

const dateString = z
  .string()
  .refine((v) => !isNaN(new Date(v).getTime()), 'Enter a valid date (YYYY-MM-DD)');

const lotSchema = z.object({
  label: z.string().max(120).optional(),
  assetType: z.enum([
    'EQUITY_MF',
    'LISTED_EQUITY',
    'DEBT_MF',
    'PROPERTY',
    'FIXED_DEPOSIT',
    'OTHER',
  ]),
  purchaseValue: z.number().nonnegative('Purchase value must be non-negative'),
  saleValue: z.number().nonnegative('Sale value must be non-negative'),
  purchaseDate: dateString,
  saleDate: dateString,
  expenses: z.number().nonnegative().optional(),
  tdsPaid: z.number().nonnegative().optional(),
});

const reportSchema = z.object({
  lots: z.array(lotSchema).min(1, 'Add at least one lot').max(50, 'Maximum 50 lots per report'),
  countryOfTaxResidence: z.string().optional(),
  financialYear: z.string().max(20).optional(),
  lang: z.enum(['en', 'hi']).optional(),
});

/** POST /api/capital-gains/report */
router.post(
  '/report',
  optionalAuth,
  validate(reportSchema),
  async (req: AuthRequest, res) => {
    const input = req.body as z.infer<typeof reportSchema>;
    const report = buildCapitalGainsReport(
      {
        lots: input.lots.map((lot) => ({ ...lot, assetType: lot.assetType as AssetType })),
        countryOfTaxResidence: input.countryOfTaxResidence,
        financialYear: input.financialYear,
      },
      parseLang(input.lang, req.headers['accept-language'] as string | undefined)
    );
    res.json({ report, version: CAPITAL_GAINS_VERSION });
  }
);

export default router;
