import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import { assertTrustedMutation, MAX_JSON_BYTES, readJson } from '@/lib/publishing/request-guard';
import { PublishingError } from '@/lib/publishing/errors';
import { clearedSessionCookieOptions, sessionCookieOptions } from '@/lib/publishing/cookies';
import { trustProxyHeaders } from '@/lib/monetisation/rate-limit';
import { securityHeaders } from '@/lib/security/headers';
import { consumeChallengeNonce, resetChallengeReplayCache } from '@/lib/solana/challenge-replay';
import { issueWalletChallenge, verifyWalletChallenge } from '@/lib/solana/wallet';

describe('JSON-LD serialisation', () => {
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: '</script><script>alert(1)</script>',
    description: 'A & B < C > D',
    note: 'line\u2028separator\u2029paragraph',
  };

  it('cannot close the script element from stored data', () => {
    const serialised = serializeJsonLd(payload);
    assert.equal(serialised.includes('</script>'), false);
    assert.equal(serialised.includes('<script'), false);
    assert.equal(/[<>&\u2028\u2029]/.test(serialised), false);
  });

  it('remains valid JSON that decodes to the original values', () => {
    const decoded = JSON.parse(serializeJsonLd(payload)) as typeof payload;
    assert.deepEqual(decoded, payload);
  });

  it('handles arrays, quotes and backslashes without changing them', () => {
    const value = { items: ['a"b', 'c\\d'], nested: { ok: true } };
    assert.deepEqual(JSON.parse(serializeJsonLd(value)), value);
  });
});

describe('CSRF and origin checks', () => {
  const request = (init: RequestInit & { headers?: Record<string, string> } = {}) =>
    new Request('https://mospher.example/api/studio/articles', {
      method: 'POST',
      headers: { host: 'mospher.example', 'content-type': 'application/json', ...init.headers },
      body: init.body ?? '{}',
      ...init,
    });

  it('rejects a cross-site origin', () => {
    assert.throws(
      () => assertTrustedMutation(request({ headers: { origin: 'https://evil.example' } })),
      (error: unknown) =>
        error instanceof PublishingError && error.code === 'FORBIDDEN' && error.status === 403,
    );
  });

  it('rejects a request browsers mark as cross-site', () => {
    assert.throws(
      () =>
        assertTrustedMutation(
          request({ headers: { origin: 'https://mospher.example', 'sec-fetch-site': 'cross-site' } }),
        ),
      PublishingError,
    );
  });

  it('accepts a same-origin mutation', () => {
    assert.doesNotThrow(() =>
      assertTrustedMutation(
        request({ headers: { origin: 'https://mospher.example', 'sec-fetch-site': 'same-origin' } }),
      ),
    );
  });

  it('does not apply to safe methods', () => {
    assert.doesNotThrow(() =>
      assertTrustedMutation(
        new Request('https://mospher.example/api/search', {
          method: 'GET',
          headers: { host: 'mospher.example', origin: 'https://evil.example' },
        }),
      ),
    );
  });
});

describe('JSON body limits', () => {
  it('rejects a body above the documented cap', async () => {
    const body = JSON.stringify({ value: 'x'.repeat(MAX_JSON_BYTES + 1024) });
    const request = new Request('https://mospher.example/api/studio/articles', {
      method: 'POST',
      headers: { host: 'mospher.example', origin: 'https://mospher.example' },
      body,
    });
    await assert.rejects(
      () => readJson(request),
      (error: unknown) => error instanceof PublishingError && error.status === 413,
    );
  });

  it('accepts a normal JSON body', async () => {
    const request = new Request('https://mospher.example/api/studio/articles', {
      method: 'POST',
      headers: { host: 'mospher.example', origin: 'https://mospher.example' },
      body: JSON.stringify({ title: 'A story' }),
    });
    assert.deepEqual(await readJson(request), { title: 'A story' });
  });
});

describe('Cookie flags', () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = original;
  });

  it('marks cookies Secure in production with HttpOnly, Lax and a path', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const options = sessionCookieOptions();
    assert.equal(options.secure, true);
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.path, '/');
  });

  it('keeps the local HTTP development store usable', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
    assert.equal(sessionCookieOptions().secure, false);
    assert.equal(clearedSessionCookieOptions().maxAge, 0);
  });
});

describe('security headers', () => {
  const toMap = (isProduction: boolean) =>
    new Map(securityHeaders(isProduction).map((entry) => [entry.key, entry.value]));

  it('sets a CSP with framing, object and base restrictions on every route', () => {
    const headers = toMap(true);
    const csp = headers.get('Content-Security-Policy') ?? '';
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /base-uri 'self'/);
    assert.match(csp, /form-action 'self'/);
    assert.match(csp, /connect-src[^;]*supabase\.co/);
    assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(headers.get('X-Frame-Options'), 'DENY');
    assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
    assert.match(headers.get('Permissions-Policy') ?? '', /camera=\(\)/);
  });

  it('only emits HSTS in production', () => {
    assert.match(
      toMap(true).get('Strict-Transport-Security') ?? '',
      /max-age=31536000/,
    );
    assert.equal(toMap(false).get('Strict-Transport-Security'), undefined);
  });

  it('only allows eval in the development compiler', () => {
    assert.doesNotMatch(toMap(true).get('Content-Security-Policy') ?? '', /unsafe-eval/);
    assert.match(toMap(false).get('Content-Security-Policy') ?? '', /unsafe-eval/);
  });
});

describe('wallet challenge replay protection', () => {
  const wallet = '4c6hKXLibuwvP1MnPmJ3518pJRGwPXoSLUKsYyPoWXM2';

  const challenge = () =>
    verifyWalletChallenge(
      issueWalletChallenge({ userId: 'user-1', walletAddress: wallet, host: 'mospher.example' })
        .token,
      { userId: 'user-1', walletAddress: wallet },
    );

  afterEach(() => resetChallengeReplayCache());

  it('consumes a verified nonce exactly once', () => {
    const verified = challenge();
    const key = `${verified.userId}:${verified.walletAddress}:${verified.nonce}`;
    assert.equal(consumeChallengeNonce(key, verified.expiresAt), true);
    assert.equal(consumeChallengeNonce(key, verified.expiresAt), false);
  });

  it('keeps different challenges independent', () => {
    const first = challenge();
    const second = challenge();
    assert.notEqual(first.nonce, second.nonce);
    assert.equal(
      consumeChallengeNonce(`${first.userId}:${first.walletAddress}:${first.nonce}`, first.expiresAt),
      true,
    );
    assert.equal(
      consumeChallengeNonce(`${second.userId}:${second.walletAddress}:${second.nonce}`, second.expiresAt),
      true,
    );
  });

  it('prunes expired entries so the cache cannot grow without bound', () => {
    const now = Date.now();
    assert.equal(consumeChallengeNonce('stale', now - 1, now), true);
    assert.equal(consumeChallengeNonce('fresh', now + 60_000, now), true);
    // With the stale entry pruned, the same key can be stored again.
    assert.equal(consumeChallengeNonce('stale', now + 60_000, now), true);
  });

  it('is wired after signature verification in the link route', async () => {
    const { readFile } = await import('node:fs/promises');
    const path = await import('node:path');
    const route = await readFile(
      path.join(process.cwd(), 'app', 'api', 'solana', 'wallet', 'link', 'route.ts'),
      'utf8',
    );
    const signatureIndex = route.indexOf('verifyWalletSignature');
    const consumeIndex = route.indexOf('consumeChallengeNonce');
    assert.ok(signatureIndex > -1 && consumeIndex > -1);
    assert.ok(signatureIndex < consumeIndex, 'nonce must be consumed after the signature passes');
  });
});

describe('forwarded-header trust', () => {
  const originalProxy = process.env.MOSPHER_TRUST_PROXY;
  const originalVercel = process.env.VERCEL;
  afterEach(() => {
    if (originalProxy === undefined) delete process.env.MOSPHER_TRUST_PROXY;
    else process.env.MOSPHER_TRUST_PROXY = originalProxy;
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  });

  it('does not trust X-Forwarded-For by default', () => {
    delete process.env.MOSPHER_TRUST_PROXY;
    delete process.env.VERCEL;
    assert.equal(trustProxyHeaders(), false);
  });

  it('honours an explicit opt-in and Vercel', () => {
    process.env.MOSPHER_TRUST_PROXY = 'true';
    assert.equal(trustProxyHeaders(), true);
    process.env.MOSPHER_TRUST_PROXY = 'false';
    assert.equal(trustProxyHeaders(), false);
    delete process.env.MOSPHER_TRUST_PROXY;
    process.env.VERCEL = '1';
    assert.equal(trustProxyHeaders(), true);
  });
});
