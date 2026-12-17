/**
 * In-memory WebAuthn challenge store.
 *
 * Challenges are single-use and expire after 5 minutes. This is sufficient
 * for a single-instance deployment; a multi-instance deployment should back
 * this with Redis/DB (same set/consume interface).
 */

interface ChallengeEntry {
  challenge: string;
  expiresAt: number;
}

const store = new Map<string, ChallengeEntry>();

const TTL_MS = 5 * 60 * 1000;

export function setChallenge(key: string, challenge: string, now: number = Date.now()): void {
  store.set(key, { challenge, expiresAt: now + TTL_MS });
}

/** Returns the challenge and removes it (single-use), or undefined if missing/expired. */
export function consumeChallenge(key: string, now: number = Date.now()): string | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  store.delete(key);
  if (entry.expiresAt < now) return undefined;
  return entry.challenge;
}

export function clearChallenges(): void {
  store.clear();
}

export const registerChallengeKey = (userId: string) => `register:${userId}`;
export const loginChallengeKey = (email: string) => `login:${email.toLowerCase()}`;
