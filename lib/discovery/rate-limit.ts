import { createHash } from 'node:crypto';
import { trustProxyHeaders } from '@/lib/monetisation/rate-limit';

/**
 * Best-effort in-process rate limiter for public read endpoints.
 *
 * This protects a single Node process. A multi-instance deployment should put
 * the same policy in front of the API at the edge (CDN/WAF); the endpoint is
 * read-only, cached and bounded regardless. Raw addresses are never stored —
 * only a truncated hash of the caller key.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

export const callerKey = (request: Request) => {
  const raw = trustProxyHeaders()
    ? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'anonymous'
    : 'anonymous';
  return createHash('sha256').update(raw).digest('hex').slice(0, 16);
};

export const takeToken = (
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetAt: number } => {
  const now = Date.now();
  if (now - lastSweep > windowMs) {
    lastSweep = now;
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }

  bucket.count += 1;
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
  };
};
