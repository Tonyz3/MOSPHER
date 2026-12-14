# MOSPHER — Security Results

Date: 14 December 2026
Scope: application hardening applied in this pass, its automated coverage, the
live checks that were actually run, and the residual risk that remains.

## 1. Status by control

| # | Control | Status | Evidence |
| --- | --- | --- | --- |
| 1 | JSON-LD stored XSS escaping | FIXED AND TESTED | `serializeJsonLd` escapes `<`, `>`, `&`, U+2028, U+2029 after `JSON.stringify`. Test includes `</script><script>alert(1)</script>`; output contains no `<` and still parses as JSON. Production page check: `raw-lt=False`. |
| 2 | Production cookie flags | FIXED AND TESTED | Session and challenge cookies are `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` when `NODE_ENV=production`; clearing uses `maxAge: 0`. Unit-tested for production and development. |
| 3 | Content-Security-Policy | FIXED AND TESTED (accepted limitation) | `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `worker-src 'self' blob:`, `upgrade-insecure-requests` in production. `script-src` allows `'unsafe-inline'` for the Next.js bootstrap; `'unsafe-eval'` only in development. |
| 4 | HSTS | FIXED AND TESTED | `max-age=31536000; includeSubDomains` emitted only when `NODE_ENV=production`; absent in development. Verified on a production build and with a unit test. |
| 5 | MIME sniffing / framing / referrer / permissions | FIXED AND TESTED | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`. |
| 6 | CSRF / origin checks | FIXED AND TESTED | Middleware rejects cross-site or foreign-origin state-changing `/api` requests; `readJson` repeats the check. Unit tests cover cross-site, `Sec-Fetch-Site: cross-site`, same-origin, and safe methods. |
| 7 | Request body limit | FIXED AND TESTED | 64 KB cap enforced on declared and actual size; oversized bodies return 413; normal JSON still parses. |
| 8 | Rate limiting | FIXED AND TESTED | Login 10/min, signup 5/min, wallet challenge/link 10/min, token attach 20/min. Account actions key by email/profile id. `e2e/rate-limit.spec.ts` passes. |
| 9 | Forwarded-header trust | FIXED AND TESTED | `X-Forwarded-For`/`X-Real-IP`/`CF-Connecting-IP` are ignored unless `MOSPHER_TRUST_PROXY=true` or `VERCEL=1`; analytics follows the same rule. |
| 10 | Replay protection | FIXED AND TESTED | Wallet challenge nonce is single-use after signature verification; challenge cookie is cleared on success. Unit tests cover first use, reuse, independence and pruning. Payment intents are expiry-bound with immutable expected facts and duplicate-replay tests. |
| 11 | Server authorization | VERIFIED | Mutating routes delegate to functions that call `requireProfile`/`requireEditor`/`requireAdministrator` (e.g. `updateServiceConfig`, `requestSponsorship`, `aiUsageSummary`). Existing ownership tests and the monetisation admin test cover denial paths. |
| 12 | Public profile wallet privacy | FIXED AND TESTED | Migration 11 revokes table `SELECT` on `profiles` and grants only non-wallet columns. `own_wallet()` is `SECURITY DEFINER`, filtered by `auth.uid()`, executable only by `authenticated`/`service_role`. Live SQL probe: owner 1 row, other authenticated 0 rows, anon refused. `supabase:verify` checks the contract. |
| 13 | Token attachment integrity | FIXED AND TESTED | `coingecko_id` is written only after CoinGecko maps the id to the same mint; stale ids are dropped, not persisted. Live check returned a real match and a successful PostgREST write, then deleted the probe row. |
| 14 | Launch metadata integrity | FIXED AND TESTED | Non-HTTPS, private/local hosts, hosts that resolve to private addresses, unreachable URLs, redirects, non-2xx, non-JSON, invalid JSON, mismatched name/symbol and unusable images are rejected before any transaction is built. Body size is capped while streaming. Metaplex 32/10/200 UTF-8 byte limits retained. |
| 15 | Dependency audit | FIXED AND TESTED | `toml` overridden to `5.0.1`; `npm audit --omit=dev` and `npm run audit:policy` report 0 vulnerabilities. |
| 16 | Secret handling | VERIFIED | No key, seed phrase or `.env.local` value was printed, copied into a report or added to source. `ai:verify` reports only key shape, never the value. |

## 2. Tests that specifically guard these controls

`tests/security.test.ts` (20 tests):

- JSON-LD: script-close payload, round-trip equality, arrays/quotes/backslashes.
- CSRF: foreign origin, `Sec-Fetch-Site: cross-site`, same-origin, safe method.
- Body cap: oversized rejection, normal acceptance.
- Cookies: production flags, development usability and clearing.
- Headers: CSP directives, nosniff/frame/referrer/permissions, HSTS prod-only,
  eval dev-only.
- Proxy trust: default false, explicit true/false, Vercel.
- Replay: single use, independent challenges, pruning, route wiring order.

`tests/token-attachment.test.ts` (6 tests): payload writes/omits the CoinGecko
id honestly, migration is additive, schema verifier covers the column, route
verifies the id, profile privacy SQL contract.

`tests/metadata-uri.test.ts` (9 test blocks): valid document, case-insensitive
symbol, exact name, wrong symbol, image variants, unreachable/non-2xx/non-JSON/
invalid JSON, private and non-HTTPS hosts, DNS answers pointing at private
addresses, no redirect following, and a 64 KB streaming cap.

`tests/creator-studio.test.ts`: public directory/byline omit email and wallet;
self read keeps them.

## 3. Live verification performed

1. Applied migrations 10 and 11 inside transactions after refusing any file that
   contains `drop table` or `drop column`; recorded both in
   `supabase_migrations.schema_migrations`.
2. Queried privileges: anon/authenticated cannot select `profiles.wallet_address`;
   anon cannot select any profile column; anon cannot execute `own_wallet()`;
   authenticated can.
3. Ran owner/other/anon probes with transaction-local JWT claims: owner saw one
   wallet row, another authenticated uid saw none, anon was refused with `42501`.
4. Ran a production server: all six headers present; CSP served; HSTS present;
   JSON-LD contained no raw `<`.
5. Live CoinGecko id→mint check and PostgREST `coingecko_id` write succeeded; the
   probe row was deleted.
6. `supabase:verify` reports 40 passed, 0 failed, including the new column and
   privacy contracts.

## 4. Residual risk and accepted exceptions

- **CSP uses `'unsafe-inline'` for scripts** because Next.js injects inline
  bootstrap code. This is weaker than a nonce-based policy. It still blocks
  external script hosts, `object`/`base` abuse and framing.
- **Rate limiting is per process.** Restarts reset counters, and a multi-instance
  deployment needs matching limits at the edge or a shared store.
- **Replay cache is per process.** The durable protection is the database write
  and the cleared cookie; a replay could at worst re-link the same wallet to the
  same account.
- **Custom RPC domains must be added to `connect-src` manually.**
- **`toml` override is an accepted exception**, documented in
  `docs/SECURITY.md`; `npm run audit:policy` fails on any new high/critical
  production advisory.
- **`readJson` buffers before parsing.** The cap bounds memory, but a streaming
  parser would be stricter.
- **No third-party audit or penetration test.** The app has automated tests and
  live checks, not an independent review.

## 5. Verdict

The identified application-level vulnerabilities in the brief are fixed and
covered by regression tests. No claim of "audited" or "unhackable" is made. The
remaining risks are operational or explicitly accepted, and they are repeated in
`MOSPHER-REMAINING-BLOCKERS.md`.
