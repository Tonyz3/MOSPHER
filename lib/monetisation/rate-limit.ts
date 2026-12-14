import { PublishingError } from '@/lib/publishing/errors';

/**
 * Small in-process sliding-window limiter for sensitive payment and campaign
 * endpoints. It is a defence-in-depth measure, not a distributed quota: a
 * multi-instance deployment should put a shared limiter at the edge.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Forwarded headers are client-controlled unless a trusted proxy overwrites
 * them. They are only read when the operator opts in (or on Vercel, which
 * sanitises them at the edge); otherwise every caller shares one bucket rather
 * than being able to evade the limit by inventing a new address.
 */
export const trustProxyHeaders = () => {
  const explicit = (process.env.MOSPHER_TRUST_PROXY ?? '').trim().toLowerCase();
  if (explicit === '1' || explicit === 'true' || explicit === 'yes') return true;
  if (explicit === '0' || explicit === 'false' || explicit === 'no') return false;
  return process.env.VERCEL === '1';
};

const clientKey = (request: Request) => {
  if (!trustProxyHeaders()) return 'local';
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (
    forwarded ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('cf-connecting-ip')?.trim() ||
    'local'
  );
};

export const assertRateLimit = (
  request: Request,
  scope: string,
  limit = 10,
  windowMs = 60_000,
  subject?: string,
) => {
  const now = Date.now();
  // Account-scoped actions use the account identity so one shared bucket does
  // not throttle unrelated users when forwarded headers are not trusted.
  const key = subject ? `${scope}:subject:${subject}` : `${scope}:${clientKey(request)}`;
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (bucket.count >= limit) {
    throw new PublishingError(
      'RATE_LIMITED',
      'Too many attempts. Wait a minute and try again.',
      429,
    );
  }
  bucket.count += 1;
};
