import { PublishingError } from '@/lib/publishing/errors';

/** Upper bound for a JSON request body. Studio payloads are far smaller. */
export const MAX_JSON_BYTES = 64 * 1024;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Rejects a state-changing browser request that did not originate from this
 * site. `SameSite=Lax` cookies already block cross-site POSTs, but an explicit
 * Origin check is a second, independent barrier for cookie-authenticated
 * routes. Server-to-server callers that send neither Origin nor Sec-Fetch-Site
 * are not affected; a browser cannot suppress those headers.
 */
export const assertTrustedMutation = (request: Request) => {
  const method = request.method.toUpperCase();
  if (SAFE_METHODS.has(method)) return;

  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new PublishingError('FORBIDDEN', 'Cross-site requests are not accepted.');
  }

  const origin = request.headers.get('origin');
  if (!origin) return;

  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new PublishingError('FORBIDDEN', 'The request origin is invalid.');
  }
  const host = request.headers.get('host') ?? new URL(request.url).host;
  if (!host || originHost !== host) {
    throw new PublishingError('FORBIDDEN', 'The request origin does not match this site.');
  }
};

export const readJson = async (request: Request) => {
  assertTrustedMutation(request);

  const declared = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) {
    throw new PublishingError('VALIDATION', 'Request body is too large.', 413);
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_JSON_BYTES) {
    throw new PublishingError('VALIDATION', 'Request body is too large.', 413);
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new PublishingError('VALIDATION', 'Send the request as valid JSON.');
  }
};
