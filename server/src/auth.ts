import jwt, { SignOptions, VerifyOptions } from 'jsonwebtoken';
import { config } from './config';

export type TokenPayload = {
  userId: string;
  email: string;
  role: string;
  /** Session id this token belongs to (for revocation). */
  sid?: string;
};

export type MfaTokenPayload = {
  userId: string;
  purpose: 'mfa';
};

export function generateAccessToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: config.jwtAccessExpiry as SignOptions['expiresIn'],
    issuer: 'nri-investment-simplifier',
    audience: 'nri-investment-simplifier',
  };
  return jwt.sign(payload, config.jwtAccessSecret, options);
}

export function generateRefreshToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: config.jwtRefreshExpiry as SignOptions['expiresIn'],
    issuer: 'nri-investment-simplifier',
    audience: 'nri-investment-simplifier',
  };
  return jwt.sign(payload, config.jwtRefreshSecret, options);
}

export function verifyAccessToken(token: string): TokenPayload | null {
  try {
    const options: VerifyOptions = {
      issuer: 'nri-investment-simplifier',
      audience: 'nri-investment-simplifier',
    };
    const payload = jwt.verify(token, config.jwtAccessSecret, options) as TokenPayload;
    // MFA challenge tokens must never double as access tokens.
    if ((payload as unknown as MfaTokenPayload).purpose === 'mfa') return null;
    return payload;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): TokenPayload | null {
  try {
    const options: VerifyOptions = {
      issuer: 'nri-investment-simplifier',
      audience: 'nri-investment-simplifier',
    };
    return jwt.verify(token, config.jwtRefreshSecret, options) as TokenPayload;
  } catch {
    return null;
  }
}

/**
 * Short-lived token issued after a correct password when MFA is enabled.
 * It can only be exchanged for real tokens via /api/auth/mfa/verify.
 */
export function generateMfaToken(userId: string): string {
  const options: SignOptions = {
    expiresIn: '5m',
    issuer: 'nri-investment-simplifier',
    audience: 'nri-investment-simplifier',
  };
  return jwt.sign({ userId, purpose: 'mfa' } as MfaTokenPayload, config.jwtAccessSecret, options);
}

export interface PassportPayload {
  purpose: 'passport';
  checkId: string;
  userId: string;
  outcome: string;
  summary: string;
  countryOfResidence: string;
  residencyStatus: string;
  category: string | null;
  rules: Array<{
    ruleId: string | null;
    outcome: string;
    version: number;
    sourceName: string | null;
    lastVerified: string | null;
  }>;
  issuedAt: string;
}

/** Signed, self-contained eligibility snapshot for public verification links (30 days). */
export function generatePassportToken(payload: Omit<PassportPayload, 'purpose' | 'issuedAt'>): string {
  const options: SignOptions = {
    expiresIn: '30d',
    issuer: 'nri-investment-simplifier',
    audience: 'nri-investment-simplifier',
  };
  return jwt.sign(
    { ...payload, purpose: 'passport', issuedAt: new Date().toISOString() } as PassportPayload,
    config.jwtAccessSecret,
    options
  );
}

export function verifyPassportToken(token: string): PassportPayload | null {
  try {
    const options: VerifyOptions = {
      issuer: 'nri-investment-simplifier',
      audience: 'nri-investment-simplifier',
    };
    const payload = jwt.verify(token, config.jwtAccessSecret, options) as PassportPayload;
    return payload.purpose === 'passport' ? payload : null;
  } catch {
    return null;
  }
}

export function verifyMfaToken(token: string): MfaTokenPayload | null {
  try {
    const options: VerifyOptions = {
      issuer: 'nri-investment-simplifier',
      audience: 'nri-investment-simplifier',
    };
    const payload = jwt.verify(token, config.jwtAccessSecret, options) as MfaTokenPayload;
    return payload.purpose === 'mfa' ? payload : null;
  } catch {
    return null;
  }
}
