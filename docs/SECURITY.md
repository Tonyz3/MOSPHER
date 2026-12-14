# Security model and operational notes

This document records the controls added in the December 2026 hardening pass, and
the residual risks that remain. It is not a claim that MOSPHER is audited.

## Response headers

`next.config.ts` applies the following to every route:

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | camera, microphone, geolocation and payment disabled |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`, production only |

`script-src` allows `'unsafe-inline'` because Next.js ships an inline bootstrap.
There is no nonce pipeline yet, so this is weaker than a strict policy; it still
blocks external script hosts and HTML injection that tries to load one.

`connect-src` includes Supabase, CoinGecko and the public Solana/Helius/QuickNode
RPC hosts. A custom `SOLANA_RPC_URL` on another domain must be added to
`connect-src` in `next.config.ts`, or browser RPC calls will be blocked.

HSTS is emitted only when `NODE_ENV=production`. It is intentionally absent in
development so a local HTTP browser is not pinned to HTTPS.

## Cookies

The local session cookie and the wallet-challenge cookie are `HttpOnly`,
`SameSite=Lax`, `Path=/`, and `Secure` whenever `NODE_ENV=production`. Local
development and the local Playwright suite run over HTTP, where `Secure` would
prevent the cookie from being sent, so the flag follows the runtime. Supabase
session cookies are written by `@supabase/ssr`; the app reads them server-side.

## CSRF / origin checks

`middleware.ts` rejects state-changing `/api/*` requests whose `Origin` host does
not match the request host, or that browsers mark `Sec-Fetch-Site: cross-site`.
`readJson()` repeats the check and also enforces a 64 KB JSON body cap in
`lib/publishing/request-guard.ts`. `SameSite=Lax` remains the first line of
defence. Server-to-server calls that send neither `Origin` nor `Sec-Fetch-Site`
are not blocked. A reverse proxy must preserve the public `Host` header;
`X-Forwarded-Host` is not trusted for this comparison.

## Rate limiting

Sensitive routes use an in-process sliding-window limiter. It is a single-process
defence, not a distributed quota:

- `X-Forwarded-For`, `X-Real-IP` and `CF-Connecting-IP` are read only when
  `MOSPHER_TRUST_PROXY=true`, or automatically on Vercel (`VERCEL=1`), which
  overwrites them at the edge.
- Without that opt-in, callers share one bucket. Self-hosted deployments behind a
  proxy must set `MOSPHER_TRUST_PROXY=true`; multi-instance deployments should
  also apply the same limits at the CDN/WAF or a shared store.
- Account actions (sign-in, sign-up, wallet challenge/link, token attach) are
  additionally keyed by the account or submitted email, so one shared bucket
  cannot throttle unrelated users.

## Public profiles and wallet privacy

`public.profiles` stays publicly readable, but migration
`20261214090000_profile_private_wallet.sql` revokes table-level `SELECT` and
grants only the non-wallet columns. RLS is row-level and cannot hide a column,
so this is a column grant plus a security-definer RPC:

- `anon` and `authenticated` cannot select `wallet_address` directly.
- `public.own_wallet()` is executable only by `authenticated`/`service_role` and
  returns at most the caller's own row (`auth.uid()`).
- Studio reads call the RPC after loading the public profile fields; public
  bylines, the creator directory and publication joins no longer request wallet
  data.
- The local development store mirrors the same split: public profile reads omit
  email and wallet; self reads keep them.

`supabase/checks/profile_wallet_privacy.sql` contains the owner/other/anon check
blocks. `npm run supabase:verify` checks the anon half automatically.

## Replay protection

Wallet-link challenges are HMAC-signed, bound to one account and one wallet, and
carry a random nonce with a ten-minute expiry. The challenge cookie is cleared
after a successful link, and `consumeChallengeNonce()` in
`lib/solana/challenge-replay.ts` additionally rejects any second use of the same
nonce. The nonce is consumed only after the Ed25519 signature verifies, so a
forged request cannot invalidate a legitimate challenge. The cache is
in-process; the durable idempotency point is the database wallet write, and a
captured replay could at worst re-link the same wallet to the same account.

Payment intents carry an expiry and an immutable expected amount, mint, payer and
recipient; verification re-reads the confirmed transaction and the stored intent
state, so a confirmed signature cannot settle a second intent.

## Dependency audit

`npm run audit:policy` fails on high or critical production advisories. The
`toml` advisory chain (`@meteora-ag/dynamic-bonding-curve-sdk` →
`@coral-xyz/anchor` → `toml`) had no fixed release in Anchor's declared range, so
`package.json` overrides `toml` to `5.0.1`, which contains the fixes. Anchor only
calls `toml.parse()` from its Node workspace helper; that API is unchanged in
5.x, and the app build, SDK load and full unit suite pass with the override.
Revisit the override when Anchor widens its dependency range.

## Residual risks

- The rate limiter is per process and resets on restart.
- CSP allows inline scripts (`'unsafe-inline'`) and does not use nonces.
- CSP hosts are a fixed list; a custom RPC domain needs an operator edit.
- `readJson()` buffers the body before parsing; the cap bounds it but a streaming
  parser would be stricter.
- No independent security audit or penetration test has been performed.
