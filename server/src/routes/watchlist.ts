import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';

const router = Router();
router.use(requireAuth);

const createSchema = z.object({
  country: z.string().min(1, 'Country is required').trim(),
  residencyStatus: z.string().min(1, 'Residency status is required').trim(),
  emailAlerts: z.boolean().optional(),
});

/** GET /api/watchlist - list the current user's subscriptions */
router.get('/', async (req: AuthRequest, res) => {
  const subscriptions = await db.listWatchlistSubscriptionsByUser(req.user!.userId);
  res.json({ subscriptions });
});

/** POST /api/watchlist - subscribe to regulatory changes for a profile */
router.post(
  '/',
  validate(createSchema),
  auditLog('WATCHLIST_ADD', 'WatchlistSubscription'),
  async (req: AuthRequest, res) => {
    const { country, residencyStatus, emailAlerts } = req.body as z.infer<typeof createSchema>;
    const userId = req.user!.userId;

    const existing = (await db.listWatchlistSubscriptionsByUser(userId)).find(
      (s: any) =>
        s.country.toLowerCase() === country.toLowerCase() &&
        s.residencyStatus.toLowerCase() === residencyStatus.toLowerCase()
    );
    if (existing) {
      res.status(200).json({ subscription: existing, alreadyExists: true });
      return;
    }

    const subscription = await db.createWatchlistSubscription({
      userId,
      country,
      residencyStatus,
      emailAlerts: emailAlerts ?? true,
    });
    res.status(201).json({ subscription });
  }
);

/** DELETE /api/watchlist/:id - remove a subscription (owner or admin) */
router.delete('/:id', async (req: AuthRequest, res) => {
  const sub = await db.findWatchlistSubscriptionById(req.params.id);
  if (!sub) {
    apiError(res, 404, 'not_found', 'Subscription not found.');
    return;
  }
  if (req.user!.role !== 'ADMIN' && sub.userId !== req.user!.userId) {
    apiError(res, 403, 'forbidden', 'You can only remove your own subscriptions.');
    return;
  }
  await db.deleteWatchlistSubscription(sub.id);
  res.json({ ok: true });
});

export default router;
