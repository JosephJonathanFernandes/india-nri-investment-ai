import { describe, it, expect, beforeEach } from 'vitest';
import {
  setChallenge,
  consumeChallenge,
  clearChallenges,
  registerChallengeKey,
  loginChallengeKey,
} from '../services/passkeyChallenges';

describe('passkey challenges', () => {
  beforeEach(() => clearChallenges());

  it('returns a stored challenge exactly once', () => {
    setChallenge('k', 'abc123', 1000);
    expect(consumeChallenge('k', 2000)).toBe('abc123');
    expect(consumeChallenge('k', 3000)).toBeUndefined();
  });

  it('expires challenges after the TTL', () => {
    setChallenge('k', 'abc123', 0);
    expect(consumeChallenge('k', 6 * 60 * 1000)).toBeUndefined();
  });

  it('keys registration and login separately', () => {
    setChallenge(registerChallengeKey('u1'), 'reg');
    setChallenge(loginChallengeKey('A@Example.com'), 'login');
    expect(consumeChallenge(loginChallengeKey('a@example.com'))).toBe('login');
    expect(consumeChallenge(registerChallengeKey('u1'))).toBe('reg');
  });
});
