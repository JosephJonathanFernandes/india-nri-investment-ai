import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db';
import {
  generateAccessToken,
  generateRefreshToken,
  generateMfaToken,
  verifyMfaToken,
  verifyRefreshToken,
  type TokenPayload,
} from '../auth';
import {
  generateTotpSecret,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  verifyTotp,
  buildOtpAuthUri,
} from '../services/totp';
import { sendEmail, buildWelcomeEmail } from '../services/email';
import { config } from '../config';
import { validate, apiError } from '../middleware/validation';
import { rateLimit } from '../middleware/rateLimit';
import { ensureCsrfToken } from '../middleware/csrf';
import { auditLog } from '../middleware/audit';
import { requireAuth, optionalAuth, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(rateLimit);

/** GET /api/auth/csrf-token - Get CSRF token cookie */
router.get('/csrf-token', ensureCsrfToken, (_req, res) => {
  res.json({ ok: true });
});

const registerSchema = z.object({
  name: z.string().min(1, 'Name is required').trim(),
  email: z.string().email('Enter a valid email address').trim().toLowerCase(),
  password: z
    .string()
    .min(config.passwordMinLength, `Password must be at least ${config.passwordMinLength} characters`)
    .refine(
      (p) => !config.passwordRequireUppercase || /[A-Z]/.test(p),
      'Password must contain at least one uppercase letter',
    )
    .refine(
      (p) => !config.passwordRequireLowercase || /[a-z]/.test(p),
      'Password must contain at least one lowercase letter',
    )
    .refine(
      (p) => !config.passwordRequireNumber || /[0-9]/.test(p),
      'Password must contain at least one number',
    )
    .refine(
      (p) => !config.passwordRequireSymbol || /[^A-Za-z0-9]/.test(p),
      'Password must contain at least one special character',
    ),
});

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

function setAuthCookies(res: any, accessToken: string, refreshToken: string) {
  
  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    maxAge: 15 * 60 * 1000, // 15 minutes
    path: '/',
  });
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/auth/refresh',
  });
}

function clearAuthCookies(res: any) {
  res.clearCookie('access_token', { path: '/' });
  res.clearCookie('refresh_token', { path: '/api/auth/refresh' });
}

/** Create a server-side session and issue tokens bound to it. */
export async function issueSession(req: any, res: any, user: any) {
  const session = await db.createSession({
    userId: user.id,
    userAgent: req.headers?.['user-agent'] ?? null,
    ip: req.ip ?? null,
  });
  const payload: TokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    sid: session.id,
  };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);
  setAuthCookies(res, accessToken, refreshToken);
  return { accessToken, sessionId: session.id };
}

export function publicUser(user: any) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    emailVerified: user.emailVerified,
    mfaEnabled: !!user.mfaEnabled,
  };
}

/** Verify a TOTP code or a one-time recovery code. Consumes a matched recovery code. */
async function verifyMfaFactor(user: any, code?: string, recoveryCode?: string): Promise<boolean> {
  if (code && user.mfaSecret && verifyTotp(user.mfaSecret, code.trim())) return true;
  if (recoveryCode) {
    const normalized = normalizeRecoveryCode(recoveryCode);
    const hashes: string[] = user.mfaRecoveryCodes ?? [];
    for (let i = 0; i < hashes.length; i++) {
      if (await bcrypt.compare(normalized, hashes[i])) {
        const remaining = hashes.filter((_: string, idx: number) => idx !== i);
        await db.updateUser(user.id, { mfaRecoveryCodes: remaining });
        return true;
      }
    }
  }
  return false;
}

/** POST /api/auth/register */
router.post('/register', validate(registerSchema), auditLog('REGISTER', 'User'), async (req, res) => {
  const { name, email, password } = req.body as z.infer<typeof registerSchema>;

  const existing = await db.findUserByEmail(email);
  if (existing) {
    apiError(res, 409, 'email_already_registered', 'An account with this email already exists.');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.createUser({
    email,
    name,
    passwordHash,
    role: 'USER',
    emailVerified: false,
  });

  // Auto-create empty profile placeholder (completed later via onboarding).
  await db.createUserProfile({
    userId: user.id,
    countryOfResidence: '',
    residencyStatus: '',
    investmentObjectives: [],
    riskPreference: '',
    investmentAmountRange: '',
    repatriationPreference: '',
    existingBanking: [],
    completedOnboarding: false,
  });

  const { accessToken, sessionId } = await issueSession(req, res, user);

  // Fire-and-forget welcome email (SMTP/webhook when configured, else log-only).
  void sendEmail(buildWelcomeEmail(user.name ?? undefined, user.email));

  res.status(201).json({
    user: publicUser(user),
    accessToken,
    sessionId,
  });
});

/** POST /api/auth/login */
router.post('/login', validate(loginSchema), auditLog('LOGIN', 'User'), async (req, res) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;

  const user = await db.findUserByEmail(email);
  if (!user) {
    apiError(res, 401, 'invalid_credentials', 'Invalid email or password.');
    return;
  }

  // Check if account is locked out
  if (user.lockoutUntil && new Date(user.lockoutUntil) > new Date()) {
    const remainingMs = new Date(user.lockoutUntil).getTime() - new Date().getTime();
    const remainingMinutes = Math.ceil(remainingMs / 60000);
    apiError(res, 423, 'account_locked', `Account is locked. Try again in ${remainingMinutes} minute(s).`);
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    // Increment failed login attempts
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    let lockoutUntil: Date | null = null;
    if (attempts >= config.lockoutMaxAttempts) {
      lockoutUntil = new Date(Date.now() + config.lockoutDurationMs);
    }
    await db.updateUser(user.id, { failedLoginAttempts: attempts, lockoutUntil });

    const remaining = config.lockoutMaxAttempts - attempts;
    apiError(res, 401, 'invalid_credentials', {
      message: 'Invalid email or password.',
      remainingAttempts: Math.max(0, remaining),
      locked: attempts >= config.lockoutMaxAttempts,
    } as any);
    return;
  }

  // Successful login - reset failed attempts
  if ((user.failedLoginAttempts ?? 0) > 0 || user.lockoutUntil) {
    await db.updateUser(user.id, { failedLoginAttempts: 0, lockoutUntil: null });
  }

  // Second factor required: do not issue session tokens yet.
  if (user.mfaEnabled) {
    res.json({
      mfaRequired: true,
      mfaToken: generateMfaToken(user.id),
      user: { id: user.id, email: user.email, name: user.name, role: user.role, mfaEnabled: true },
    });
    return;
  }

  const { accessToken, sessionId } = await issueSession(req, res, user);

  res.json({
    user: publicUser(user),
    accessToken,
    sessionId,
  });
});

const mfaVerifySchema = z.object({
  mfaToken: z.string().min(1, 'MFA token is required'),
  code: z.string().optional(),
  recoveryCode: z.string().optional(),
}).refine((v) => !!(v.code || v.recoveryCode), { message: 'Provide a verification code or a recovery code.' });

/** POST /api/auth/mfa/verify - exchange password + factor for a session */
router.post('/mfa/verify', validate(mfaVerifySchema), auditLog('MFA_VERIFY', 'User'), async (req, res) => {
  const { mfaToken, code, recoveryCode } = req.body as z.infer<typeof mfaVerifySchema>;
  const payload = verifyMfaToken(mfaToken);
  if (!payload) {
    apiError(res, 401, 'invalid_mfa_token', 'MFA session expired. Please sign in again.');
    return;
  }
  const user = await db.findUserById(payload.userId);
  if (!user || !user.mfaEnabled) {
    apiError(res, 401, 'invalid_mfa_token', 'MFA is not enabled for this account.');
    return;
  }
  const ok = await verifyMfaFactor(user, code, recoveryCode);
  if (!ok) {
    apiError(res, 401, 'invalid_mfa_code', 'Invalid verification code. Please try again.');
    return;
  }
  const { accessToken, sessionId } = await issueSession(req, res, user);
  res.json({ user: publicUser(user), accessToken, sessionId });
});

/** GET /api/auth/mfa/status */
router.get('/mfa/status', requireAuth, async (req: AuthRequest, res) => {
  const user = await db.findUserById(req.user!.userId);
  if (!user) { apiError(res, 404, 'user_not_found', 'User not found.'); return; }
  res.json({
    enabled: !!user.mfaEnabled,
    pendingSetup: !!user.mfaSecret && !user.mfaEnabled,
    recoveryCodesRemaining: user.mfaRecoveryCodes?.length ?? 0,
  });
});

/** POST /api/auth/mfa/setup - start (or restart) authenticator enrollment */
router.post('/mfa/setup', requireAuth, auditLog('MFA_SETUP', 'User'), async (req: AuthRequest, res) => {
  const user = await db.findUserById(req.user!.userId);
  if (!user) { apiError(res, 404, 'user_not_found', 'User not found.'); return; }
  if (user.mfaEnabled) {
    apiError(res, 409, 'mfa_already_enabled', 'MFA is already enabled. Disable it before setting up again.');
    return;
  }
  const secret = generateTotpSecret();
  const recoveryCodes = generateRecoveryCodes(8);
  const hashed = await Promise.all(recoveryCodes.map((c) => bcrypt.hash(c, 10)));
  await db.updateUser(user.id, { mfaSecret: secret, mfaEnabled: false, mfaRecoveryCodes: hashed });
  res.json({
    secret,
    otpauthUrl: buildOtpAuthUri(secret, user.email),
    recoveryCodes,
    note: 'Save these recovery codes somewhere safe. They are shown once and each works a single time.',
  });
});

const mfaEnableSchema = z.object({ code: z.string().min(6, 'Enter the 6-digit code from your authenticator app.') });

/** POST /api/auth/mfa/enable - confirm enrollment with a TOTP code */
router.post('/mfa/enable', requireAuth, validate(mfaEnableSchema), auditLog('MFA_ENABLE', 'User'), async (req: AuthRequest, res) => {
  const user = await db.findUserById(req.user!.userId);
  if (!user) { apiError(res, 404, 'user_not_found', 'User not found.'); return; }
  if (user.mfaEnabled) { apiError(res, 409, 'mfa_already_enabled', 'MFA is already enabled.'); return; }
  if (!user.mfaSecret) { apiError(res, 400, 'mfa_setup_required', 'Run MFA setup first.'); return; }
  const { code } = req.body as z.infer<typeof mfaEnableSchema>;
  if (!verifyTotp(user.mfaSecret, code.trim())) {
    apiError(res, 401, 'invalid_mfa_code', 'Invalid verification code. Please try again.');
    return;
  }
  await db.updateUser(user.id, { mfaEnabled: true });
  res.json({ enabled: true, recoveryCodesRemaining: user.mfaRecoveryCodes?.length ?? 0 });
});

const mfaDisableSchema = z.object({
  password: z.string().min(1, 'Password is required to disable MFA.'),
  code: z.string().optional(),
  recoveryCode: z.string().optional(),
}).refine((v) => !!(v.code || v.recoveryCode), { message: 'Provide a verification code or a recovery code.' });

/** POST /api/auth/mfa/disable - password + factor required; other sessions revoked */
router.post('/mfa/disable', requireAuth, validate(mfaDisableSchema), auditLog('MFA_DISABLE', 'User'), async (req: AuthRequest, res) => {
  const user = await db.findUserById(req.user!.userId);
  if (!user) { apiError(res, 404, 'user_not_found', 'User not found.'); return; }
  if (!user.mfaEnabled) { apiError(res, 409, 'mfa_not_enabled', 'MFA is not enabled.'); return; }
  const { password, code, recoveryCode } = req.body as z.infer<typeof mfaDisableSchema>;
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    apiError(res, 401, 'invalid_credentials', 'Password is incorrect.');
    return;
  }
  const ok = await verifyMfaFactor(user, code, recoveryCode);
  if (!ok) { apiError(res, 401, 'invalid_mfa_code', 'Invalid verification code. Please try again.'); return; }
  await db.updateUser(user.id, { mfaEnabled: false, mfaSecret: null, mfaRecoveryCodes: [] });
  await db.revokeAllSessions(user.id, req.user!.sessionId);
  res.json({ enabled: false });
});

/** GET /api/auth/sessions - active sessions for the current user */
router.get('/sessions', requireAuth, async (req: AuthRequest, res) => {
  const sessions = await db.listSessionsByUser(req.user!.userId);
  const active = (sessions as any[]).filter((s) => !s.revokedAt);
  res.json({
    sessions: active.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ip: s.ip,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      isCurrent: s.id === req.user!.sessionId,
    })),
  });
});

/** DELETE /api/auth/sessions/:id - revoke one session */
router.delete('/sessions/:id', requireAuth, async (req: AuthRequest, res) => {
  const session = await db.findSessionById(req.params.id);
  if (!session || session.userId !== req.user!.userId) {
    apiError(res, 404, 'not_found', 'Session not found.');
    return;
  }
  await db.revokeSession(session.id);
  if (session.id === req.user!.sessionId) clearAuthCookies(res);
  res.json({ ok: true, revoked: session.id });
});

/** POST /api/auth/sessions/revoke-all - revoke every other session */
router.post('/sessions/revoke-all', requireAuth, async (req: AuthRequest, res) => {
  const result: any = await db.revokeAllSessions(req.user!.userId, req.user!.sessionId);
  const count = typeof result === 'number' ? result : (result?.count ?? 0);
  res.json({ ok: true, revokedCount: count });
});

/** POST /api/auth/logout */
router.post('/logout', optionalAuth, async (req: AuthRequest, res) => {
  if (req.user?.sessionId) await db.revokeSession(req.user.sessionId);
  clearAuthCookies(res);
  res.json({ ok: true, message: 'Signed out.' });
});

/** POST /api/auth/refresh */
router.post('/refresh', async (req, res) => {
  const refreshToken = req.cookies?.refresh_token;
  if (!refreshToken) {
    apiError(res, 401, 'refresh_token_required', 'Refresh token missing.');
    return;
  }
  const payload = verifyRefreshToken(refreshToken);
  if (!payload) {
    apiError(res, 401, 'invalid_refresh_token', 'Refresh token invalid or expired.');
    return;
  }

  const user = await db.findUserById(payload.userId);
  if (!user) {
    apiError(res, 401, 'user_not_found', 'User not found.');
    return;
  }

  if (payload.sid) {
    const session = await db.findSessionById(payload.sid);
    if (!session || session.revokedAt) {
      apiError(res, 401, 'session_revoked', 'This session was revoked. Please sign in again.');
      return;
    }
    await db.touchSession(payload.sid);
  }

  const tokenPayload: TokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    sid: payload.sid,
  };
  const accessToken = generateAccessToken(tokenPayload);
  const newRefreshToken = generateRefreshToken(tokenPayload);
  setAuthCookies(res, accessToken, newRefreshToken);

  res.json({
    accessToken,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
});

/** GET /api/auth/me */
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await db.findUserById(req.user!.userId);
  if (!user) {
    apiError(res, 404, 'user_not_found', 'User not found.');
    return;
  }
  const profile = await db.findUserProfileByUserId(user.id);
  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      emailVerified: user.emailVerified,
      mfaEnabled: !!user.mfaEnabled,
    },
    profile,
    onboardingCompleted: profile?.completedOnboarding ?? false,
  });
});

/** GET /api/auth/account/export - Export all user data (GDPR/PDPA) */
router.get('/account/export', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;

  const user = await db.findUserById(userId);
  const profile = await db.findUserProfileByUserId(userId);
  const checks = await db.listEligibilityChecksByUser(userId);
  const checklists = await db.listChecklistsByUser(userId);
  const savedInvestments = await db.listSavedInvestmentsByUser(userId);
  const auditLogs = await db.listAuditLogs({ userId, limit: 1000 });
  const conversations = await db.listChatConversations(userId);
  const holdings = await db.listHoldingsByUser(userId);
  const goals = await db.listGoalsByUser(userId);
  const familyProfiles = await db.listFamilyProfilesByOwner(userId);
  const documents = (await db.listDocumentsByUser(userId)).map((d: any) => ({
    ...d,
    content: undefined,
  }));
  const advisorLinks = await db.listAdvisorClientsByAdvisor(userId);
  const clientLinks = await db.listAdvisorClientsByClient(userId);
  const sessions = (await db.listSessionsByUser(userId)).map((s: any) => ({
    id: s.id,
    userAgent: s.userAgent,
    ip: s.ip,
    createdAt: s.createdAt,
    lastSeenAt: s.lastSeenAt,
    revokedAt: s.revokedAt ?? null,
  }));

  const exportData = {
    exportedAt: new Date().toISOString(),
    user: {
      id: user?.id,
      email: user?.email,
      name: user?.name,
      role: user?.role,
      emailVerified: user?.emailVerified,
      mfaEnabled: !!user?.mfaEnabled,
      createdAt: user?.createdAt,
      updatedAt: user?.updatedAt,
    },
    sessions,
    profile,
    eligibilityChecks: checks,
    checklists,
    savedInvestments,
    auditLogs,
    conversations,
    holdings,
    goals,
    familyProfiles,
    documents,
    advisorLinks,
    clientLinks,
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="nri-export-${userId}-${new Date().toISOString().slice(0, 10)}.json"`
  );
  res.json(exportData);
});

/** DELETE /api/account - Delete account and all associated data (GDPR/PDPA right to erasure) */
router.delete('/account', requireAuth, async (req: AuthRequest, res) => {
  const userId = req.user!.userId;

  // Fetch all user data
  const checks = await db.listEligibilityChecksByUser(userId);
  const checklists = await db.listChecklistsByUser(userId);
  const savedInvestments = await db.listSavedInvestmentsByUser(userId);
  const holdings = await db.listHoldingsByUser(userId);

  // Revoke all sessions (MFA secret/recovery codes disappear with the user row)
  await db.revokeAllSessions(userId);

  // Delete holdings
  for (const holding of holdings) {
    await db.deleteHolding(holding.id);
  }

  // Delete goals and family profiles
  for (const goal of await db.listGoalsByUser(userId)) {
    await db.deleteGoal(goal.id);
  }
  for (const member of await db.listFamilyProfilesByOwner(userId)) {
    await db.deleteFamilyProfile(member.id);
  }
  for (const doc of await db.listDocumentsByUser(userId)) {
    await db.deleteDocument(doc.id);
  }
  for (const link of await db.listAdvisorClientsByAdvisor(userId)) {
    await db.deleteAdvisorClient(link.id);
  }
  for (const link of await db.listAdvisorClientsByClient(userId)) {
    await db.deleteAdvisorClient(link.id);
  }
  for (const cred of await db.listPasskeyCredentialsByUser(userId)) {
    await db.deletePasskeyCredential(cred.id);
  }

  // Delete saved investments
  for (const saved of savedInvestments) {
    await db.deleteSavedInvestment(saved.id);
  }

  // Delete checklist items and checklists
  for (const checklist of checklists) {
    const items = await db.listChecklistItems(checklist.id);
    for (const item of items) {
      await db.deleteChecklistItem(item.id);
    }
    await db.deleteChecklist(checklist.id);
  }

  // Delete eligibility checks (results cascade with check in memory db)
  for (const check of checks) {
    await db.deleteEligibilityCheck(check.id);
  }

  // Delete user profile
  await db.updateUserProfile(userId, {
    countryOfResidence: '',
    residencyStatus: '',
    investmentObjectives: [],
    riskPreference: '',
    investmentAmountRange: '',
    repatriationPreference: '',
    existingBanking: [],
    completedOnboarding: false,
  });

  // Delete user account
  await db.deleteUser(userId);

  // Clear auth cookies
  clearAuthCookies(res);

  res.json({
    ok: true,
    message: 'Account and all associated data have been deleted.',
  });
});

export default router;
