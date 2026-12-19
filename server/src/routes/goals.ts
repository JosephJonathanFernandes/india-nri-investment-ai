import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';
import { projectGoal } from '../services/goalPlanner';
import { evaluateEligibility, outcomeLabels } from '../services/eligibilityEngine';
import { parseLang, type ServerLang } from '../services/serverI18n';

const router = Router();
router.use(requireAuth);

const goalSchema = z.object({
  name: z.string().min(1, 'Name is required').max(120).trim(),
  targetAmount: z.number().positive('Target amount must be positive'),
  currentAmount: z.number().nonnegative().optional(),
  monthlyContribution: z.number().nonnegative().optional(),
  expectedReturnPct: z.number().min(0).max(40).optional(),
  targetDate: z.string().min(1, 'Target date is required'),
  notes: z.string().max(500).optional(),
  lang: z.enum(['en', 'hi']).optional(),
});

const patchSchema = goalSchema.partial();

const SUGGESTIONS: Record<string, string[]> = {
  SHORT: ['Fixed Deposits'],
  MEDIUM: ['Government Securities and Bonds', 'Indian Mutual Funds', 'Fixed Deposits'],
  LONG: ['Indian Mutual Funds', 'Listed Indian Equities', 'Exchange-Traded Funds (ETFs)'],
};

async function enrich(goal: any, lang: ServerLang = 'en') {
  const projection = projectGoal(goal, new Date(), lang);
  const labels = outcomeLabels(lang);
  const suggestedCategories = SUGGESTIONS[projection.horizonLabel] ?? [];

  // Best-effort eligibility preview for the signed-in profile.
  let eligibilityPreview: Array<{ category: string; outcome: string; label: string }> = [];
  const profile = await db.findUserProfileByUserId(goal.userId);
  if (profile?.countryOfResidence && profile?.residencyStatus) {
    for (const category of suggestedCategories) {
      try {
        const result = await evaluateEligibility(
          {
            countryOfResidence: profile.countryOfResidence,
            residencyStatus: profile.residencyStatus,
            category,
            existingBanking: profile.existingBanking ?? [],
          },
          lang
        );
        eligibilityPreview.push({
          category,
          outcome: result.overallOutcome,
          label: labels[result.overallOutcome] ?? result.overallOutcome,
        });
      } catch {
        // Preview is advisory; never fail the goal payload for it.
      }
    }
  }

  return { ...goal, projection, suggestedCategories, eligibilityPreview };
}

async function assertOwned(req: AuthRequest, id: string, res: any) {
  const goal = await db.findGoalById(id);
  if (!goal) {
    apiError(res, 404, 'not_found', 'Goal not found.');
    return null;
  }
  if (req.user!.role !== 'ADMIN' && goal.userId !== req.user!.userId) {
    apiError(res, 403, 'forbidden', 'You can only access your own goals.');
    return null;
  }
  return goal;
}

function langOf(req: AuthRequest): ServerLang {
  const q = (req.query as any)?.lang ?? (req.body as any)?.lang;
  return parseLang(q, req.headers['accept-language'] as string | undefined);
}

/** GET /api/goals */
router.get('/', async (req: AuthRequest, res) => {
  const lang = langOf(req);
  const goals = await db.listGoalsByUser(req.user!.userId);
  res.json({ goals: await Promise.all(goals.map((g) => enrich(g, lang))) });
});

/** POST /api/goals */
router.post('/', validate(goalSchema), auditLog('GOAL_CREATE', 'Goal'), async (req: AuthRequest, res) => {
  const { lang: _lang, ...data } = req.body as z.infer<typeof goalSchema>;
  const goal = await db.createGoal({
    ...data,
    targetDate: new Date(data.targetDate),
    userId: req.user!.userId,
  });
  res.status(201).json({ goal: await enrich(goal, langOf(req)) });
});

/** GET /api/goals/:id */
router.get('/:id', async (req: AuthRequest, res) => {
  const goal = await assertOwned(req, req.params.id, res);
  if (!goal) return;
  res.json({ goal: await enrich(goal, langOf(req)) });
});

/** PUT /api/goals/:id */
router.put('/:id', validate(patchSchema), async (req: AuthRequest, res) => {
  const goal = await assertOwned(req, req.params.id, res);
  if (!goal) return;
  const { lang: _lang, ...data } = req.body as z.infer<typeof patchSchema>;
  const updated = await db.updateGoal(goal.id, {
    ...data,
    ...(data.targetDate !== undefined ? { targetDate: new Date(data.targetDate) } : {}),
  });
  res.json({ goal: await enrich(updated, langOf(req)) });
});

/** DELETE /api/goals/:id */
router.delete('/:id', async (req: AuthRequest, res) => {
  const goal = await assertOwned(req, req.params.id, res);
  if (!goal) return;
  await db.deleteGoal(goal.id);
  res.json({ ok: true });
});

export default router;
