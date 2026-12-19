import { Router } from 'express';
import { db } from '../db';
import { buildComplianceCalendar } from '../services/complianceCalendar';
import { optionalAuth, AuthRequest } from '../middleware/auth';
import { parseLang } from '../services/serverI18n';

const router = Router();

/**
 * GET /api/compliance/calendar
 * Uses the signed-in user's profile when available; query parameters can
 * override for anonymous use.
 */
router.get('/calendar', optionalAuth, async (req: AuthRequest, res) => {
  const profile = req.user
    ? await db.findUserProfileByUserId(req.user.userId)
    : null;

  const q = req.query as any;
  const calendar = buildComplianceCalendar({
    residencyStatus: profile?.residencyStatus ?? q.residencyStatus,
    countryOfResidence: profile?.countryOfResidence ?? q.countryOfResidence,
    lang: parseLang(q.lang, req.headers['accept-language'] as string | undefined),
  });
  res.json(calendar);
});

export default router;
