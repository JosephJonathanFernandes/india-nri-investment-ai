import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, requireAdvisor, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';
import { buildClientWorkspace } from '../services/advisorWorkspace';
import { parseLang } from '../services/serverI18n';

const router = Router();

const inviteSchema = z.object({
  email: z.string().email('Enter a valid client email').trim().toLowerCase(),
  note: z.string().max(500).optional(),
});

const noteSchema = z.object({
  body: z.string().min(1, 'Note body is required').max(2000),
});

async function linkForAdvisor(req: AuthRequest, res: any, linkId: string, requireActive = false) {
  const link = await db.findAdvisorClientById(linkId);
  if (!link || link.advisorUserId !== req.user!.userId) {
    apiError(res, 404, 'not_found', 'Client link not found.');
    return null;
  }
  if (requireActive && link.status !== 'ACTIVE') {
    apiError(res, 403, 'link_not_active', 'This client link is not active yet.');
    return null;
  }
  return link;
}

async function describeLink(link: any) {
  const client = await db.findUserById(link.clientUserId);
  const advisor = await db.findUserById(link.advisorUserId);
  const summarize = (u: any) =>
    u ? { id: u.id, email: u.email, name: u.name, role: u.role } : null;
  return { ...link, client: summarize(client), advisor: summarize(advisor) };
}

/** POST /api/advisor/clients - invite a client by email (advisor/admin) */
router.post(
  '/clients',
  requireAuth,
  requireAdvisor,
  validate(inviteSchema),
  auditLog('ADVISOR_INVITE', 'AdvisorClient'),
  async (req: AuthRequest, res) => {
    const { email, note } = req.body as z.infer<typeof inviteSchema>;
    const client = await db.findUserByEmail(email);
    if (!client) {
      apiError(res, 404, 'client_not_found', 'No user exists with that email. Ask the client to register first.');
      return;
    }
    if (client.id === req.user!.userId) {
      apiError(res, 400, 'cannot_link_self', 'You cannot link your own account as a client.');
      return;
    }
    const existing = await db.findAdvisorClient(req.user!.userId, client.id);
    if (existing) {
      res.status(200).json({ link: await describeLink(existing), alreadyExists: true });
      return;
    }
    const link = await db.createAdvisorClient({
      advisorUserId: req.user!.userId,
      clientUserId: client.id,
      status: 'PENDING',
      note: note ?? null,
    });
    res.status(201).json({ link: await describeLink(link) });
  }
);

/** GET /api/advisor/clients - my clients (advisor view) */
router.get('/clients', requireAuth, requireAdvisor, async (req: AuthRequest, res) => {
  const links = await db.listAdvisorClientsByAdvisor(req.user!.userId);
  res.json({ clients: await Promise.all(links.map(describeLink)) });
});

/** GET /api/advisor/invites - links where I am the client */
router.get('/invites', requireAuth, async (req: AuthRequest, res) => {
  const links = await db.listAdvisorClientsByClient(req.user!.userId);
  res.json({ invites: await Promise.all(links.map(describeLink)) });
});

/** GET /api/advisor/clients/:id/workspace - aggregated client view (active links) */
router.get('/clients/:id/workspace', requireAuth, requireAdvisor, async (req: AuthRequest, res) => {
  const link = await linkForAdvisor(req, res, req.params.id, true);
  if (!link) return;
  const workspace = await buildClientWorkspace(
    link.clientUserId,
    parseLang((req.query as any)?.lang, req.headers['accept-language'] as string | undefined)
  );
  res.json({ link: await describeLink(link), workspace });
});

/** GET /api/advisor/clients/:id/report - printable JSON report */
router.get('/clients/:id/report', requireAuth, requireAdvisor, async (req: AuthRequest, res) => {
  const link = await linkForAdvisor(req, res, req.params.id, true);
  if (!link) return;
  const workspace = await buildClientWorkspace(
    link.clientUserId,
    parseLang((req.query as any)?.lang, req.headers['accept-language'] as string | undefined)
  );
  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="nri-client-report-${workspace.client?.email ?? link.clientUserId}.json"`
  );
  res.json({
    generatedAt: new Date().toISOString(),
    generatedBy: req.user!.email,
    link: await describeLink(link),
    ...workspace,
    disclaimer:
      'Advisor report generated from client-provided data. Illustrative estimates only; not investment, tax, or legal advice.',
  });
});

/** POST /api/advisor/clients/:id/accept - client accepts an invite */
router.post('/clients/:id/accept', requireAuth, async (req: AuthRequest, res) => {
  const link = await db.findAdvisorClientById(req.params.id);
  if (!link || link.clientUserId !== req.user!.userId) {
    apiError(res, 404, 'not_found', 'Invite not found.');
    return;
  }
  if (link.status === 'REVOKED') {
    apiError(res, 409, 'link_revoked', 'This invite was revoked.');
    return;
  }
  const updated = await db.updateAdvisorClient(link.id, { status: 'ACTIVE' });
  res.json({ link: await describeLink(updated) });
});

/** POST /api/advisor/clients/:id/revoke - either party revokes the link */
router.post('/clients/:id/revoke', requireAuth, async (req: AuthRequest, res) => {
  const link = await db.findAdvisorClientById(req.params.id);
  if (!link || (link.advisorUserId !== req.user!.userId && link.clientUserId !== req.user!.userId)) {
    apiError(res, 404, 'not_found', 'Link not found.');
    return;
  }
  const updated = await db.updateAdvisorClient(link.id, { status: 'REVOKED' });
  res.json({ link: await describeLink(updated) });
});

/** GET /api/advisor/clients/:id/notes - either party reads notes on an active link */
router.get('/clients/:id/notes', requireAuth, async (req: AuthRequest, res) => {
  const link = await db.findAdvisorClientById(req.params.id);
  if (!link || (link.advisorUserId !== req.user!.userId && link.clientUserId !== req.user!.userId)) {
    apiError(res, 404, 'not_found', 'Link not found.');
    return;
  }
  if (link.status !== 'ACTIVE') {
    apiError(res, 403, 'link_not_active', 'This client link is not active yet.');
    return;
  }
  const notes = await db.listAdvisorNotes(link.id);
  res.json({ notes });
});

/** POST /api/advisor/clients/:id/notes - advisor adds a note (active links) */
router.post(
  '/clients/:id/notes',
  requireAuth,
  requireAdvisor,
  validate(noteSchema),
  auditLog('ADVISOR_NOTE_CREATE', 'AdvisorNote'),
  async (req: AuthRequest, res) => {
    const link = await linkForAdvisor(req, res, req.params.id, true);
    if (!link) return;
    const { body } = req.body as z.infer<typeof noteSchema>;
    const note = await db.createAdvisorNote({
      linkId: link.id,
      advisorUserId: req.user!.userId,
      clientUserId: link.clientUserId,
      body,
    });
    res.status(201).json({ note });
  }
);

export default router;
