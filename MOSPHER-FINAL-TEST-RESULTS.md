# MOSPHER — Final Test Results

Date: 14 December 2026
Environment: Windows, Node `v24.19.0`, npm `11.17.0`, branch `master` at
`3ca9390`, working tree intentionally uncommitted.

## 1. Required commands

| Command | Exit | Result |
| --- | --- | --- |
| `npm run typecheck` | 0 | No type errors |
| `npm run lint` | 0 | No ESLint findings |
| `npm run brand:check` | 0 | No legacy identity strings |
| `npm test` | 0 | **243 passed, 0 failed**, 25 suites |
| `npm run build` | 0 | Compiled; **70/70 static pages** generated |
| `npm run test:e2e:local` | 0 | **42 passed, 0 failed** (1.2 min) |
| `npm run supabase:verify` | 0 | **40 passed, 0 skipped, 0 failed** |
| `npm run solana:verify` | 0 | Cluster devnet; treasury, genesis, SOL and USDC readiness PASS |
| `npm run dbc:verify` | 0 | Policy PASS; two intentional FAIL status lines (see below) |
| `npm run coingecko:verify` | 0 | Pro endpoint ping, markets and global PASS |
| `npm run ai:verify` | 2 | Not configured; deterministic fallback active (expected) |
| `npm run audit:policy` | 0 | `found 0 vulnerabilities` |

The suite total grew from 208 to 243 because this pass added
`tests/security.test.ts`, `tests/token-attachment.test.ts` and
`tests/metadata-uri.test.ts`, plus assertions in `tests/creator-studio.test.ts`.

## 2. What each suite covers

- **Unit (`npm test`, 243 tests)**: publishing validation, local store, Supabase
  contracts, Solana verification and payment store, fee math, readiness, DBC
  wallet/config/metadata flows, CoinGecko mapping, markets, discovery,
  monetisation authorization and settlement, AI fallback, plus the new security,
  token-attachment and metadata-URI files.
- **Browser (`test:e2e:local`, 42 tests)**: production build served by
  `next start` on an isolated data directory. Covers search, discovery,
  rate-limit UI, editorial ownership, wallet connect/link/disconnect, a real
  signature linking a wallet, checkout authorization, public surfaces/RSS,
  token launch previews and the DBC admin workspace. CSP and HSTS are active in
  this run because the server is a production build.
- **Supabase (`supabase:verify`, 40 checks)**: 28 tables, RLS behaviours, editorial
  write probe and cleanup, private AI research, `tokens.coingecko_id` column
  contract, public profile column contract, anon wallet refusal, and anon
  `own_wallet` refusal.
- **Solana (`solana:verify`)**: cluster, treasury address, RPC genesis match,
  USDC mint usability, SOL and USDC payment readiness. Mandatory fee off.
- **DBC (`dbc:verify`)**: existing PoolConfig policy, creator 80% / partner 20%,
  claimer signability, creation switch, verified badge state, and the refusal to
  create a second config.
- **CoinGecko (`coingecko:verify`)**: authenticated pro endpoint reachability and
  the market endpoints the app uses.
- **AI (`ai:verify`)**: confirms provider configuration state without printing a
  key.

## 3. Expected non-zero / FAIL lines

These are status reporting, not regressions:

1. **`ai:verify` exit code 2.** The workspace has no valid provider key;
   `OPENAI_API_KEY` does not match the OpenAI key shape and no gateway URL is
   set. The script prints: `AI provider: not configured. Deterministic fallback is
   active.` and exits 2 by design. A configured-but-failing provider would exit 1.
2. **`dbc:verify` line `Verified after a Devnet smoke test: FAIL`.** The verified
   badge is intentionally off until an operator records a Devnet launch and a fee
   claim. Turning `SOLANA_DBC_VERIFIED=true` to make the badge green would be a
   false claim, so it was not done.
3. **`dbc:verify` line `Wallet-signed config creation ready: FAIL`.** A second
   PoolConfig creation is correctly blocked because
   `SOLANA_DBC_CONFIG_ADDRESS` is already set. Clearing it without an explicit
   decision would create a competing config.

## 4. Live probes that supplement the commands

- Migrations applied and recorded: `20261210120000_token_coingecko_id`,
  `20261214090000_profile_private_wallet`.
- Privilege probe: anon/authenticated cannot select `profiles.wallet_address`;
  `own_wallet()` is executable by authenticated and refused for anon.
- Owner/other/anon probe: owner 1 row, other authenticated 0 rows, anon `42501`.
- CoinGecko id→mint match: `true`; PostgREST upsert with `coingecko_id`: `true`;
  probe cleanup: `true`.
- Production HTTP check: status 200, CSP/HSTS/nosniff/X-Frame-Options/
  Referrer-Policy/Permissions-Policy all present, JSON-LD `raw-lt=False`.

## 5. Commands not run, and why

- `test:e2e:supabase`: requires a dedicated signed-in Supabase test editor. It is
  available in the repo but was not run in this pass, so no claim is made about
  it.
- `test:e2e:browsers`: cross-browser matrix; not required by the brief. The local
  suite ran on the installed Chrome channel.
- Any funded transaction, token launch, buy, claim or transfer: explicitly
  excluded. No transaction was signed or submitted.

## 6. Logs

Temporary logs from the final run were written to the workspace temp directory:

- `%TEMP%\mospher-final-verifies.log`
- `%TEMP%\mospher-build4.log`
- `%TEMP%\mospher-e2e3.log`
- `%TEMP%\mospher-supabase-final.log`
- `%TEMP%\mospher-dbc-final.log`

They contain command output only; no credentials were printed. The durable
evidence is the passing commands plus the checks described above.
