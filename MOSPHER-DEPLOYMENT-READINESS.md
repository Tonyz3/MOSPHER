# MOSPHER — Deployment Readiness

Date: 14 December 2026
Target: current `master` working tree (`3ca9390` plus this pass's uncommitted
changes). No deployment was performed.

## 1. Verdict by capability

| Capability | Verdict | Conditions |
| --- | --- | --- |
| Editorial site, public pages, RSS, search | READY WITH OPERATOR ACTIONS | Supabase keys and all 11 migrations present; build and 42 local e2e pass. |
| Creator studio, review, revisions, analytics | READY WITH OPERATOR ACTIONS | Requires Supabase and the privacy migration; local fallback works for development only. |
| Wallet linking | READY WITH OPERATOR ACTIONS | **Set `SOLANA_WALLET_SECRET`**; without it challenges do not survive restarts or multiple instances. |
| SOL/USDC publication payments | NOT SAFE FOR PRODUCTION | Code and fixtures pass, but no funded settlement has been executed (blockers B1/B2). Keep fees off. |
| DBC token creation (Devnet) | READY WITH OPERATOR ACTIONS | Creation flag is on, verified badge off. Launch metadata is now validated before signing. Mainnet is out of scope. |
| Creator/partner fee claims | NOT TESTED | No launch/claim executed (B3/B4). |
| AI research/editorial assistance | FALLBACK-ONLY | No valid key. Deterministic labelled fallbacks are active. |
| Mainnet | NOT SAFE FOR PRODUCTION | Explicitly excluded from this pass. |

## 2. Environment checklist

Set these in the hosting provider, never in the repository. All are server-side
except the `NEXT_PUBLIC_*` pair.

**Required for the database-backed app**

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) — server only
- `NEXT_PUBLIC_SITE_URL` — canonical https origin

**Required for migrations/verification from a workstation**

- `SUPABASE_DB_URL` — Session pooler (5432) or direct Postgres URI; never the
  transaction pooler (6543) for DDL

**Strongly required in production**

- `SOLANA_WALLET_SECRET` — long random value (blocker B5)
- `MOSPHER_VIEW_SALT` — long random value (blocker B6)
- `MOSPHER_TRUST_PROXY=true` **only** behind a proxy you control that overwrites
  `X-Forwarded-For`; automatic on Vercel
- `MOSPHER_EDITOR_EMAILS`, `MOSPHER_ADMIN_EMAILS` — explicit allowlists

**Solana (Devnet posture)**

- `SOLANA_CLUSTER=devnet`
- `SOLANA_RPC_URL` — optional; if custom, add its domain to `connect-src`
- `SOLANA_TREASURY_ADDRESS` — Devnet treasury
- `SOLANA_PUBLICATION_FEE_REQUIRED=false` — do not enable until B1/B2
- `SOLANA_DBC_CONFIG_ADDRESS` — existing Devnet PoolConfig
- `SOLANA_DBC_ENABLE_CREATE=true`
- `SOLANA_DBC_VERIFIED=false` — do not set true for the badge; it waits for a
  recorded launch and claim
- `DBC_FEE_CLAIMER`, `DBC_LEFTOVER_RECEIVER` — must match the on-chain config

**Optional**

- `COINGECKO_API_KEY` and `COINGECKO_API_TIER=pro|demo`
- AI: `MOSPHER_AI_PROVIDER`, `MOSPHER_AI_MODEL`, one key, optional
  `MOSPHER_AI_BASE_URL`. Leave all blank for honest fallback mode.

## 3. Database steps for a new environment

1. Create the Supabase project.
2. Apply all 11 migrations in timestamp order:
   `20261202090000` … `20261204130000`, then `20261210120000` and
   `20261214090000`. The last one is the wallet privacy column grant and
   `own_wallet()` function.
3. Do **not** run `db reset` on any project with real data.
4. Run `npm run supabase:verify`; expect 40/40.
5. Optionally run `supabase/checks/profile_wallet_privacy.sql` in the SQL editor
   to confirm owner/other/anon behaviour with real profile ids.

The current workspace project already has both late migrations applied and
verified; no further DDL is pending there.

## 4. Build and release

```powershell
npm ci
npm run typecheck
npm run lint
npm run brand:check
npm test
npm run build
npm run audit:policy
```

Then start with `npm start` behind HTTPS. Production requirements:

- HTTPS is mandatory: cookies are `Secure` in production and HSTS is emitted.
- Run a Node version supported by `engines` (`>=20.9.0`); this pass used Node 24.
- Keep the service-role key server-side only.
- Do not remove the security headers in a reverse proxy; if the proxy adds its
  own CSP, merge rather than overwrite.
- The proxy must preserve the public `Host` header. The origin check compares
  `Origin` against `Host` and deliberately does not trust `X-Forwarded-Host`.

## 5. Post-deploy smoke checks

1. `GET /api/health` returns `status: ok`, `schemaReady: true`.
2. Load `/`, `/news`, a published article, `/markets` and `/discover`.
3. Confirm response headers include CSP, HSTS, `nosniff`, `DENY`,
   `Referrer-Policy` and `Permissions-Policy`.
4. View source of an article and confirm the JSON-LD script contains escaped
   sequences, not raw `<`.
5. Sign up, create a draft, submit for review, approve as editor, publish.
6. Link a wallet (this proves `SOLANA_WALLET_SECRET` is stable).
7. Confirm a public creator page shows no email or wallet address, while the
   signed-in owner still sees their own linked wallet.
8. With fees still off, confirm checkout states honestly that payment is not
   required.
9. Run `npm run supabase:verify` against the deployed project.

## 6. Rollback

- Application: redeploy the previous build; no destructive migration was
  introduced.
- Database: migrations 10 and 11 are additive. Migration 11 changes grants; the
  prior table-level `SELECT` can be restored with
  `grant select on public.profiles to anon, authenticated;` and
  `drop function public.own_wallet();` if a rollback is ever required. Do not run
  either without a reviewed plan, because it would re-expose wallet columns.
- Configuration: keep the pre-pass backup
  (`%TEMP%\mospher-pre-final-20261214-033632`) until the release is accepted.

## 7. Go / No-Go

**Go** for an editorial-only deployment with payments and token creation
disabled, after the operator sets the production secrets and runs the smoke
checks.

**No-Go** for enabling publication fees, mainnet, or a public "verified" token
badge until:
- a funded Devnet SOL and USDC settlement is completed and recorded,
- a Devnet launch and a creator/partner claim are completed and recorded,
- `SOLANA_DBC_VERIFIED` can be set truthfully,
- and the remaining blockers in `MOSPHER-REMAINING-BLOCKERS.md` are closed.
