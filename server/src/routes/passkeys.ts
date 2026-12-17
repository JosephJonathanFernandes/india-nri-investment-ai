import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { db } from '../db';
import { config } from '../config';
import { validate, apiError } from '../middleware/validation';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { auditLog } from '../middleware/audit';
import { issueSession, publicUser } from './auth';
import {
  setChallenge,
  consumeChallenge,
  registerChallengeKey,
  loginChallengeKey,
} from '../services/passkeyChallenges';

const router = Router();

function userIdBytes(userId: string): Uint8Array<ArrayBuffer> {
  const hex = userId.replace(/-/g, '');
  if (/^[0-9a-fA-F]{32}$/.test(hex)) return new Uint8Array(Buffer.from(hex, 'hex'));
  return Uint8Array.from(crypto.createHash('sha256').update(userId).digest().subarray(0, 16));
}

function toPublicView(cred: any) {
  return {
    id: cred.id,
    name: cred.name ?? null,
    transports: cred.transports ?? [],
    counter: Number(cred.counter ?? 0),
    createdAt: cred.createdAt,
    lastUsedAt: cred.lastUsedAt ?? null,
  };
}

const credentialSchema = z
  .object({
    id: z.string(),
    rawId: z.string().optional(),
    type: z.string(),
    response: z.record(z.string(), z.any()),
    transports: z.array(z.string()).optional(),
    clientExtensionResults: z.record(z.string(), z.any()).optional(),
    authenticatorAttachment: z.string().optional(),
  })
  .passthrough();

const registerVerifySchema = z.object({
  name: z.string().max(120).optional(),
  credential: credentialSchema,
});

const loginOptionsSchema = z.object({
  email: z.string().email('Enter a valid email address').trim().toLowerCase(),
});

const loginVerifySchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  credential: credentialSchema,
});

/** POST /api/auth/passkeys/register/options */
router.post(
  '/register/options',
  requireAuth,
  auditLog('PASSKEY_REGISTER_OPTIONS', 'WebAuthnCredential'),
  async (req: AuthRequest, res) => {
    const user = await db.findUserById(req.user!.userId);
    if (!user) {
      apiError(res, 404, 'user_not_found', 'User not found.');
      return;
    }
    const existing = await db.listPasskeyCredentialsByUser(user.id);
    const options = await generateRegistrationOptions({
      rpName: config.webauthnRpName,
      rpID: config.webauthnRpId,
      userID: userIdBytes(user.id),
      userName: user.email,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      excludeCredentials: existing.map((c: any) => ({
        id: c.id,
        type: 'public-key',
        transports: (c.transports ?? []) as any,
      })),
    });
    setChallenge(registerChallengeKey(user.id), options.challenge);
    res.json({ options });
  }
);

/** POST /api/auth/passkeys/register/verify */
router.post(
  '/register/verify',
  requireAuth,
  validate(registerVerifySchema),
  auditLog('PASSKEY_REGISTER', 'WebAuthnCredential'),
  async (req: AuthRequest, res) => {
    const { name, credential } = req.body as z.infer<typeof registerVerifySchema>;
    const expectedChallenge = consumeChallenge(registerChallengeKey(req.user!.userId));
    if (!expectedChallenge) {
      apiError(res, 400, 'challenge_expired', 'Registration ceremony expired. Please try again.');
      return;
    }

    let verification: Awaited<ReturnType<typeof verifyRegistrationResponse>>;
    try {
      verification = await verifyRegistrationResponse({
        response: credential as any,
        expectedChallenge,
        expectedOrigin: config.webauthnOrigin,
        expectedRPID: config.webauthnRpId,
      });
    } catch (err) {
      apiError(res, 400, 'invalid_credential', `Passkey registration failed: ${(err as Error).message}`);
      return;
    }

    const info = verification.registrationInfo;
    if (!verification.verified || !info) {
      apiError(res, 401, 'invalid_credential', 'Passkey registration was not verified.');
      return;
    }

    const credentialId = info.credential.id;
    const existing = await db.findPasskeyCredentialById(credentialId);
    if (existing) {
      apiError(res, 409, 'credential_exists', 'This passkey is already registered.');
      return;
    }

    const cred = await db.createPasskeyCredential({
      id: credentialId,
      userId: req.user!.userId,
      publicKey: Buffer.from(info.credential.publicKey).toString('base64url'),
      counter: info.credential.counter ?? 0,
      transports: (credential.transports ?? []) as string[],
      name: name ?? null,
    });

    res.status(201).json({ credential: toPublicView(cred) });
  }
);

/** GET /api/auth/passkeys */
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const credentials = await db.listPasskeyCredentialsByUser(req.user!.userId);
  res.json({ credentials: credentials.map(toPublicView) });
});

/** DELETE /api/auth/passkeys/:id */
router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  const cred = await db.findPasskeyCredentialById(req.params.id);
  if (!cred || cred.userId !== req.user!.userId) {
    apiError(res, 404, 'not_found', 'Passkey not found.');
    return;
  }
  await db.deletePasskeyCredential(cred.id);
  res.json({ ok: true });
});

/** POST /api/auth/passkeys/login/options (public) */
router.post('/login/options', validate(loginOptionsSchema), async (req, res) => {
  const { email } = req.body as z.infer<typeof loginOptionsSchema>;
  const user = await db.findUserByEmail(email);
  const credentials = user ? await db.listPasskeyCredentialsByUser(user.id) : [];
  const options = await generateAuthenticationOptions({
    rpID: config.webauthnRpId,
    allowCredentials: credentials.map((c: any) => ({
      id: c.id,
      type: 'public-key',
      transports: (c.transports ?? []) as any,
    })),
    userVerification: 'preferred',
  });
  setChallenge(loginChallengeKey(email), options.challenge);
  // Same shape whether or not the email exists (no account enumeration).
  res.json({ options });
});

/** POST /api/auth/passkeys/login/verify (public) */
router.post(
  '/login/verify',
  validate(loginVerifySchema),
  auditLog('PASSKEY_LOGIN', 'User'),
  async (req, res) => {
    const { email, credential } = req.body as z.infer<typeof loginVerifySchema>;
    const expectedChallenge = consumeChallenge(loginChallengeKey(email));
    if (!expectedChallenge) {
      apiError(res, 400, 'challenge_expired', 'Sign-in ceremony expired. Please try again.');
      return;
    }

    const stored = await db.findPasskeyCredentialById(credential.id);
    if (!stored) {
      apiError(res, 401, 'invalid_credential', 'Passkey not recognized.');
      return;
    }
    const user = await db.findUserById(stored.userId);
    if (!user || user.email.toLowerCase() !== email) {
      apiError(res, 401, 'invalid_credential', 'Passkey does not belong to this account.');
      return;
    }
    if (user.lockoutUntil && new Date(user.lockoutUntil) > new Date()) {
      apiError(res, 423, 'account_locked', 'Account is locked. Try again later.');
      return;
    }

    let verification: Awaited<ReturnType<typeof verifyAuthenticationResponse>>;
    try {
      verification = await verifyAuthenticationResponse({
        response: credential as any,
        expectedChallenge,
        expectedOrigin: config.webauthnOrigin,
        expectedRPID: config.webauthnRpId,
        credential: {
          id: stored.id,
          publicKey: Buffer.from(stored.publicKey, 'base64url'),
          counter: Number(stored.counter ?? 0),
          transports: (stored.transports ?? []) as any,
        },
        requireUserVerification: false,
      });
    } catch (err) {
      apiError(res, 401, 'invalid_credential', `Passkey sign-in failed: ${(err as Error).message}`);
      return;
    }

    if (!verification.verified) {
      apiError(res, 401, 'invalid_credential', 'Passkey sign-in was not verified.');
      return;
    }

    const newCounter = verification.authenticationInfo.newCounter;
    if (Number(stored.counter ?? 0) > 0 && newCounter <= Number(stored.counter)) {
      apiError(res, 401, 'counter_regression', 'Authenticator counter did not advance (possible cloned authenticator).');
      return;
    }

    await db.updatePasskeyCredential(stored.id, {
      counter: newCounter,
      lastUsedAt: new Date(),
    });

    const { accessToken, sessionId } = await issueSession(req, res, user);
    res.json({ user: publicUser(user), accessToken, sessionId });
  }
);

export default router;
