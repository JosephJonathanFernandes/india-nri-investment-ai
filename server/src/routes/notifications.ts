import { Router } from 'express';
import { db } from '../db';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { apiError } from '../middleware/validation';

const router = Router();
router.use(requireAuth);

/** GET /api/notifications - the current user's notifications + unread count */
router.get('/', async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const [notifications, unreadCount] = await Promise.all([
    db.listNotificationsByUser(userId),
    db.countUnreadNotifications(userId),
  ]);
  res.json({ notifications, unreadCount });
});

/** POST /api/notifications/:id/read - mark one notification as read */
router.post('/:id/read', async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const mine = await db.listNotificationsByUser(userId);
  if (!mine.some((n: any) => n.id === req.params.id)) {
    apiError(res, 404, 'not_found', 'Notification not found.');
    return;
  }
  const notification = await db.markNotificationRead(req.params.id);
  res.json({ notification });
});

/** POST /api/notifications/read-all - mark every notification as read */
router.post('/read-all', async (req: AuthRequest, res) => {
  const updated = await db.markAllNotificationsRead(req.user!.userId);
  res.json({ updated });
});

export default router;
