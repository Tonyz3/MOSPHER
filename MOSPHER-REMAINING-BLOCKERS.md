# MOSPHER — Remaining Blockers

Date: 14 December 2026
Status vocabulary: VERIFIED / FIXED AND TESTED / PARTIALLY VERIFIED / NOT TESTED /
BLOCKED / NOT SAFE FOR PRODUCTION.

Nothing below is hidden by a green check. Each item states what was actually
observed and the smallest safe action that would close it.

## Critical before taking money or enabling mainnet

| ID | Item | Status | What was observed | Exact next step |
| --- | --- | --- | --- | --- |
| B1 | Funded SOL publication payment | NOT TESTED | The verifier is fixture-tested for amount, recipient, payer, mint, memo, confirmation and replay. No real confirmed SOL transfer has settled an intent. | With an operator-owned funded **Devnet** wallet, create a real intent, send the exact SOL amount, run `/api/solana/payments/[id]/verify`, confirm the receipt is stored once and a duplicate submission is rejected. Do not use mainnet. |
| B2 | Funded USDC publication payment | NOT TESTED | Same gap as B1 for the SPL token path; the configured Devnet USDC mint is usable. | Repeat B1 with USDC, asserting the treasury token delta and mint. |
| B3 | Real token launch through the UI | NOT TESTED | The earlier Devnet launch record and signature exist, but this pass did not launch a new token. Metadata validation now blocks inconsistent or unreachable metadata before signing. | An operator wallet signs one Devnet launch with a MOSPHER-owned metadata URI, then records the mint and signature. Do **not** create another PoolConfig. |
| B4 | Creator/partner fee claim after a launch | NOT TESTED | Read-only checks confirm the 80/20 split, claimer wallet and claim signability. No claim transaction was submitted. | After B3, claim creator fees with the creator wallet and partner fees with the matching claimer wallet; confirm balances and recorded receipts. |
| B5 | Production signing secret | BLOCKED (operator config) | `SOLANA_WALLET_SECRET` is unset, so wallet challenges use a random per-process fallback. Challenges will not survive a restart or multiple instances. | Set a long random `SOLANA_WALLET_SECRET` in the production environment before enabling wallet linking. |
| B6 | View-dedupe salt | BLOCKED (operator config) | `MOSPHER_VIEW_SALT` is unset, so the development salt is used for anonymous view hashing. | Set a long random `MOSPHER_VIEW_SALT` in production. |

Until B1–B4 are closed, the correct production posture is: publication fees
**off** (`SOLANA_PUBLICATION_FEE_REQUIRED=false`), token creation limited to
Devnet, and no mainnet deployment. The verified badge stays off
(`SOLANA_DBC_VERIFIED=false`) until a recorded launch and claim exist.

## Important but not a code defect

| ID | Item | Status | Detail | Next step |
| --- | --- | --- | --- | --- |
| B7 | Live AI provider | BLOCKED | No valid key. `OPENAI_API_KEY` in the workspace does not match the OpenAI shape and no `MOSPHER_AI_BASE_URL` is set. The app runs labelled deterministic fallbacks. | Either remove the invalid key and accept fallback-only, or supply a valid key and `MOSPHER_AI_MODEL` (and `MOSPHER_AI_BASE_URL` only for a real gateway), then run `npm run ai:verify`. |
| B8 | HTTP token attach with a real Supabase session | PARTIALLY VERIFIED | The route verifies the CoinGecko id against the mint, the payload writes `coingecko_id`, and a live PostgREST upsert/cleanup succeeded. A full signed-in browser POST was not run. | Sign in through the app with a test creator, attach a Devnet mint that has a verified CoinGecko id, and confirm the id appears in the response and the row. |
| B9 | Distributed rate limiting | PARTIALLY VERIFIED | The limiter is in-process and resets on restart. Forwarded headers are only trusted behind an explicit proxy/Vercel. | Put the same limits in the CDN/WAF or a shared store for multi-instance deployments. `docs/SECURITY.md` records this. |
| B10 | CSP strictness | ACCEPTED LIMITATION | `script-src` allows `'unsafe-inline'` because Next.js injects an inline bootstrap; no nonce pipeline exists. `'unsafe-eval'` is development-only. | Add a nonce/hash pipeline if a stricter CSP is required. External script hosts and framing are already blocked. |
| B11 | Custom RPC host and CSP | OPERATOR STEP | `connect-src` lists public Solana, Helius and QuickNode hosts. A custom `SOLANA_RPC_URL` on another domain will be blocked in the browser. | Add that domain to `connect-src` in `lib/security/headers.ts` and rebuild. |
| B12 | Dependency override maintenance | ACCEPTED EXCEPTION | `@coral-xyz/anchor` (via `@meteora-ag/dynamic-bonding-curve-sdk`) still declares `toml ^3.0.0`. The override pins the runtime to `toml 5.0.1`, which removes all six advisories and keeps `toml.parse()` compatible. | Keep `npm run audit:policy` in CI. Remove the override when Anchor widens the range. |
| B13 | External security review | NOT TESTED | No independent audit or penetration test was performed. The controls are tested but not audited. | Commission a review before handling meaningful funds. |

## Explicitly not blockers

- Two `FAIL` lines in `dbc:verify` are **intentional status reporting**, not
  regressions: the verified badge is off until a launch/claim is recorded, and a
  second PoolConfig creation is correctly refused because
  `SOLANA_DBC_CONFIG_ADDRESS` is already set.
- `ai:verify` exit code `2` means "not configured; deterministic fallback is
  active". Exit code `1` would mean a configured provider failed.
- The Devnet launch record that used sample metadata is historical. The launch
  builder now requires an operator-supplied HTTPS metadata URI that is reachable,
  returns JSON, matches the name and symbol, has an image and fits the Metaplex
  byte limits.
