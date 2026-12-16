/**
 * RFC 6238 TOTP (time-based one-time passwords) for authenticator apps.
 *
 * Implemented with node:crypto only (HMAC-SHA1, 30-second steps, 6 digits) so
 * there is no extra dependency. Secrets are base32, as required by the
 * otpauth:// URI format used by Google Authenticator, Authy, 1Password, etc.
 */

import crypto from 'crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Generate a new random base32 secret (160 bits by default). */
export function generateTotpSecret(bytes = 20): string {
  return base32Encode(crypto.randomBytes(bytes));
}

/**
 * Compute the TOTP code for a secret at a given time.
 * `at` is milliseconds since epoch (Date.now()).
 */
export function totp(
  secret: string,
  at: number = Date.now(),
  stepSeconds = 30,
  digits = 6
): string {
  const counter = Math.floor(at / 1000 / stepSeconds);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(code % 10 ** digits).padStart(digits, '0');
}

/** Verify a code, allowing +/- `window` steps for clock drift. */
export function verifyTotp(
  secret: string,
  token: string,
  window = 1,
  at: number = Date.now()
): boolean {
  if (!/^\d{6}$/.test(token)) return false;
  for (let w = -window; w <= window; w++) {
    if (totp(secret, at + w * 30000) === token) return true;
  }
  return false;
}

/** otpauth:// URI for authenticator apps (rendered as text or a QR by clients). */
export function buildOtpAuthUri(
  secret: string,
  email: string,
  issuer = 'NRI Investment Simplifier'
): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/** Human-friendly one-time recovery codes (shown once, stored hashed). */
export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }
  return codes;
}

/** Normalize a recovery code for hashing/comparison (dashes optional, uppercase). */
export function normalizeRecoveryCode(code: string): string {
  const compact = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return compact.length === 10 ? `${compact.slice(0, 5)}-${compact.slice(5)}` : compact;
}
