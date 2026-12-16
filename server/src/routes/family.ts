import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';

const router = Router();
router.use(requireAuth);

const relationshipEnum = z.enum(['Spouse', 'Parent', 'Child', 'Sibling', 'Other']);

const familySchema = z.object({
  name: z.string().min(1, 'Name is required').max(120).trim(),
  relationship: relationshipEnum,
  countryOfResidence: z.string().min(1, 'Country of residence is required'),
  residencyStatus: z.string().min(1, 'Residency status is required'),
  dateOfBirth: z.string().optional(),
  notes: z.string().max(500).optional(),
});

const patchSchema = familySchema.partial();

async function assertOwned(req: AuthRequest, id: string, res: any) {
  const profile = await db.findFamilyProfileById(id);
  if (!profile) {
    apiError(res, 404, 'not_found', 'Family profile not found.');
    return null;
  }
  if (req.user!.role !== 'ADMIN' && profile.ownerUserId !== req.user!.userId) {
    apiError(res, 403, 'forbidden', 'You can only access your own family profiles.');
    return null;
  }
  return profile;
}

/** GET /api/family */
router.get('/', async (req: AuthRequest, res) => {
  const profiles = await db.listFamilyProfilesByOwner(req.user!.userId);
  res.json({ profiles });
});

/** POST /api/family */
router.post('/', validate(familySchema), auditLog('FAMILY_CREATE', 'FamilyProfile'), async (req: AuthRequest, res) => {
  const data = req.body as z.infer<typeof familySchema>;
  const profile = await db.createFamilyProfile({
    ...data,
    dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
    ownerUserId: req.user!.userId,
  });
  res.status(201).json({ profile });
});

/** PUT /api/family/:id */
router.put('/:id', validate(patchSchema), async (req: AuthRequest, res) => {
  const profile = await assertOwned(req, req.params.id, res);
  if (!profile) return;
  const data = req.body as z.infer<typeof patchSchema>;
  const updated = await db.updateFamilyProfile(profile.id, {
    ...data,
    ...(data.dateOfBirth !== undefined
      ? { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }
      : {}),
  });
  res.json({ profile: updated });
});

/** DELETE /api/family/:id */
router.delete('/:id', async (req: AuthRequest, res) => {
  const profile = await assertOwned(req, req.params.id, res);
  if (!profile) return;
  await db.deleteFamilyProfile(profile.id);
  res.json({ ok: true });
});

export default router;
