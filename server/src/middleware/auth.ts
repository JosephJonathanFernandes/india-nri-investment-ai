import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../auth';
import { db } from '../db';


export interface AuthRequest extends Request {
  user?: { userId: string; email: string; role: string; sessionId?: string };
}

/** True when the token's session exists and has not been revoked. */
async function sessionActive(sessionId?: string): Promise<boolean> {
  if (!sessionId) return false;
  const session = await db.findSessionById(sessionId);
  return !!session && !session.revokedAt;
}

/**
 * Requires a valid access token (from Authorization: Bearer <token> or
 * httpOnly cookie `access_token`). Populates req.user.
 */
export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res
      .status(401)
      .json({ error: 'authentication_required', message: 'Please sign in to continue.' });
    return;
  }
  const payload = verifyAccessToken(token);
  if (!payload) {
    res.status(401).json({
      error: 'invalid_token',
      message: 'Session expired or invalid. Please sign in again.',
    });
    return;
  }
  // Tokens without a session (legacy) are rejected once sessions exist;
  // revoked sessions are always rejected.
  if (payload.sid && !(await sessionActive(payload.sid))) {
    res.status(401).json({
      error: 'session_revoked',
      message: 'This session was revoked. Please sign in again.',
    });
    return;
  }
  if (payload.sid) await db.touchSession(payload.sid);
  req.user = {
    userId: payload.userId,
    email: payload.email,
    role: payload.role,
    sessionId: payload.sid,
  };
  next();
}

export async function optionalAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    next();
    return;
  }
  const payload = verifyAccessToken(token);
  if (payload && (!payload.sid || (await sessionActive(payload.sid)))) {
    req.user = {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      sessionId: payload.sid,
    };
  }
  next();
}

export function requireAdvisor(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'authentication_required', message: 'Please sign in.' });
    return;
  }
  if (req.user.role !== 'ADVISOR' && req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'forbidden', message: 'Advisor access required.' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'authentication_required', message: 'Please sign in.' });
    return;
  }
  if (req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'forbidden', message: 'Administrator access required.' });
    return;
  }
  next();
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7);
  const cookie = req.cookies?.access_token;
  if (cookie) return cookie;
  return null;
}

/**
 * Ensures users can only access their own resources unless they are an admin.
 * Expects req.params.userId or req.body.userId to match req.user.userId.
 */
export function requireOwnershipOrAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'authentication_required', message: 'Please sign in.' });
    return;
  }
  const target = req.params.userId || req.body?.userId;
  if (req.user.role === 'ADMIN') {
    next();
    return;
  }
  if (target && target !== req.user.userId) {
    res
      .status(403)
      .json({ error: 'forbidden', message: 'You can only access your own resources.' });
    return;
  }
  next();
}
