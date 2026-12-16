import { describe, it, expect } from 'vitest';
import {
  generateTotpSecret,
  totp,
  verifyTotp,
  buildOtpAuthUri,
  generateRecoveryCodes,
  normalizeRecoveryCode,
  base32Encode,
  base32Decode,
} from '../services/totp';

describe('totp service', () => {
  it('round-trips base32 encoding', () => {
    const buf = Buffer.from('hello world, totp!');
    expect(base32Decode(base32Encode(buf)).toString()).toBe(buf.toString());
  });

  it('produces deterministic RFC-style 6-digit codes', () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]+$/);
    const code = totp(secret, 1700000000000);
    expect(code).toMatch(/^\d{6}$/);
    expect(totp(secret, 1700000000000)).toBe(code);
  });

  it('verifies within the clock-drift window and rejects others', () => {
    const secret = generateTotpSecret();
    const now = 1700000000000;
    const code = totp(secret, now);
    expect(verifyTotp(secret, code, 1, now)).toBe(true);
    // Previous step (30s earlier) still accepted with window=1
    expect(verifyTotp(secret, totp(secret, now - 30000), 1, now)).toBe(true);
    // Two steps away rejected
    expect(verifyTotp(secret, totp(secret, now - 60000), 1, now)).toBe(false);
    expect(verifyTotp(secret, '000000', 1, now)).toBe(
      totp(secret, now) === '000000'
    );
    expect(verifyTotp(secret, 'not-a-code', 1, now)).toBe(false);
  });

  it('builds an otpauth URI with issuer and params', () => {
    const uri = buildOtpAuthUri('JBSWY3DPEHPK3PXP', 'a@example.com');
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP');
    expect(uri).toContain('issuer=NRI+Investment+Simplifier');
  });

  it('generates unique recovery codes and normalizes input', () => {
    const codes = generateRecoveryCodes(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) expect(c).toMatch(/^[A-F0-9]{5}-[A-F0-9]{5}$/);
    expect(normalizeRecoveryCode(codes[0].toLowerCase().replace('-', ''))).toBe(codes[0]);
    expect(normalizeRecoveryCode(codes[0])).toBe(codes[0]);
  });
});
