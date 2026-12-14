/**
 * Single-use guard for wallet-link challenges.
 *
 * The challenge cookie is already HMAC-signed, bound to one account and one
 * wallet, and cleared by the browser after a successful link. That makes a
 * replayed request idempotent at worst: it could only re-link the same wallet to
 * the same account. This cache adds an explicit one-shot rule so a captured
 * signature cannot be replayed at all within its lifetime.
 *
 * It is in-process, like the rate limiter, so a multi-instance deployment gets
 * per-instance protection rather than a shared quota. That is documented in
 * docs/SECURITY.md; the database write remains the durable idempotency point.
 */

const consumed = new Map<string, number>();

const prune = (now: number) => {
  for (const [key, expiresAt] of consumed) {
    if (expiresAt <= now) consumed.delete(key);
  }
};

/**
 * Marks a challenge nonce as used. Returns false when it was already consumed.
 * Call this only after the signature has been verified, so a forged attempt does
 * not burn the caller's legitimate challenge.
 */
export const consumeChallengeNonce = (
  key: string,
  expiresAt: number,
  now = Date.now(),
) => {
  prune(now);
  if (consumed.has(key)) return false;
  consumed.set(key, expiresAt);
  return true;
};

/** Test-only reset so cases do not leak state between runs. */
export const resetChallengeReplayCache = () => {
  consumed.clear();
};
