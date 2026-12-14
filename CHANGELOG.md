# Changelog

## Metadata byte limits fix the `Custom: 13` launch failure - 13 December 2026

The first Devnet launch attempt stopped during the read-only simulation with
`InstructionError: [0, {"Custom":13}]`. No wallet approval was requested and
nothing was signed or submitted. A read-only reproduction found the cause.

- The failing instruction is DBC's `createPool`, but the error comes from its
  `metaqbxx…` CPI. Metaplex code `13` (`0xd`) is `UriTooLong`, which the RPC
  surfaces as a top-level `Custom: 13` — not Meteora `PoolIsCompleted` (6013).
  Metaplex measures metadata in UTF-8 bytes: name 32, symbol 10, URI 200.
- `lib/solana/dbc-metadata.ts` validates trimmed values against those byte
  limits, so an over-long or multibyte field now fails with a specific message
  before any transaction is built. The previous character-count checks allowed
  a 201-byte URI through.
- The launch form shows live `bytes / max` counters per field, keeps the
  Metaplex limit text, and disables **Build launch** until the metadata passes.
- A simulation failure now includes the decoded Metaplex cause when the logs
  identify it, instead of an opaque `Custom: 13`.
- Read-only re-verification after the change: a 201-byte URI is rejected locally;
  exactly 200 bytes and a normal URI both simulate with `err: null`, 100,906 CU,
  10,000-lamport network fee and 15,373,725 lamports total. The PoolConfig,
  80/20 split, fee claimer, leftover receiver, quote mint and migration settings
  are unchanged. Nothing was signed or submitted.
- `tests/dbc-metadata.test.ts` pins the 32/10/200 boundaries, UTF-8 counting,
  trimming and log decoding. 208 unit tests, lint, typecheck, build and 42
  local e2e tests pass.

## Devnet creation enabled with pre-approval launch inspection - 13 December 2026

Turned on `SOLANA_DBC_ENABLE_CREATE` for the first funded Devnet smoke test and
added a mandatory inspection step before any wallet signature. No token was
launched by this change and no transaction was signed or submitted.

- `SOLANA_DBC_ENABLE_CREATE=true`; `SOLANA_DBC_VERIFIED` stays `false`.
- `buildDbcCreatePoolTransaction` now returns an inspection record instead of a
  bare transaction string. It compiles the message, refuses unless the required
  signers are exactly the creator wallet and the fresh mint keypair, reads the
  network fee, and runs a read-only `simulateTransaction` before returning. A
  simulation error blocks approval.
- The inspection exposes mint, `PoolConfig`, payer, network fee, estimated total
  cost including rent, required signers and program ids.
- The launch form no longer prompts the wallet on build. It shows the inspection
  and waits for **Approve in wallet**; **Discard** drops the transaction and the
  in-memory mint keypair. Inputs and the build button lock while a transaction is
  pending, preventing duplicate submissions.
- `POST /api/solana/dbc/create` returns `inspection` alongside the unsigned
  transaction.
- Read-only verification of the configured config still reports: wrapped SOL
  quote, 80/20 creator/partner split, zero creation fee, DAMM v2, SPL, 6
  decimals, fee claimer `7mjn9SgNRVQV7BtJk68K94z7DCUa1mLvcCGDrXJn15bw` and
  leftover receiver `4QU5ug7GxBb1zjKjQbYX7E5CNmdY181SzBzrB2pxe7Go`.

## Verified Devnet PoolConfig registered - 13 December 2026

Registered the already-created MOSPHER Meteora DBC PoolConfig and audited the
read path. No transaction was signed, submitted or created by this change; no
token was launched.

- `SOLANA_DBC_CONFIG_ADDRESS` now points at
  `AXnJvRM17k1Hg3TqFCz9fdahjnUhEWcZnSQoSAUR1Cjp`, created by finalized
  signature `5yjMGrnQRtZHXmJ1aMJdBhHQmU8bBEHHBkx79pP8hCKJtkN3unhTZzABkQmBC4axDRUfv9phaVuKWzFyAaZtx2dq`.
  `SOLANA_DBC_ENABLE_CREATE` and `SOLANA_DBC_VERIFIED` remain `false`.
- Independent read-only confirmation decoded the on-chain config: fee claimer
  `7mjn9SgNRVQV7BtJk68K94z7DCUa1mLvcCGDrXJn15bw`, leftover receiver
  `4QU5ug7GxBb1zjKjQbYX7E5CNmdY181SzBzrB2pxe7Go`, wrapped SOL quote, 80/20
  creator/partner split, zero pool-creation fee, DAMM v2, SPL, 6 decimals and a
  zero template mismatch list. The transaction fee payer is the administrator
  wallet and the config account is included.
- The PoolConfig setup panel now labels its fee-claimer and leftover values as
  template **targets**. The Creator fee-terms summary shows the **on-chain**
  claimer and distinguishes an unreadable configured config from a missing one,
  so it can no longer say "Not configured" while an expected claimer is known.
- The partner panel explains an unreadable configured config instead of claiming
  the config does not exist.
- The local Playwright server explicitly clears `SOLANA_DBC_CONFIG_ADDRESS` and
  forces both switches off, keeping the suite on the unconfigured preview state
  after a real config is registered in `.env.local`.

## Explainable PoolConfig prepare control - 12 December 2026

Diagnosed why **Prepare config transaction** on `/studio/tokens` could appear
disabled with no explanation, and made the whole state explicit. No transaction
was sent; no PoolConfig exists and creation remains switched off.

- The server page now derives `isAdministrator` (`canAdministerMonetisation`) and
  the profile's linked payout wallet and passes both to the studio panel, so the
  browser mirrors the server rule instead of guessing.
- Added `lib/solana/dbc-config-ui.ts`, a pure gate module. Prepare and the wallet
  approval button report one precise reason for every disabled state: not an
  administrator, readiness loading, status read failure, server blocker, already
  configured, transaction already prepared/submitted/verified, no wallet, wrong
  network, profile/payout-wallet mismatch, or a request in flight. The reason is
  rendered beside the control and linked with `aria-describedby`.
- The Prepare action now uses a config-specific busy state, so a status refresh
  cannot silently disable it, and the panel shows both the connected and linked
  wallets. No authorisation, balance, network or signer check was weakened.
- Added unit coverage for the gates and for the chain half of confirmation
  (`evaluateDbcConfigChainState`, extracted so a signature can only ever reach
  `confirmed`, never `verified`, without the decoded template). Added
  `e2e/dbc-config-ui.local.spec.ts` for anonymous/creator/admin/wrong-network/
  linked-wallet/mobile states, including a wallet that must never send.
- `npm run test:e2e:local` now includes the DBC configuration UI spec.

## Wallet-signed DBC activation and partner claims - 11 December 2026

Moved PoolConfig creation and MOSPHER partner fee claims fully into the app,
signed by the connected wallet. No transaction was sent; no PoolConfig exists yet
and `SOLANA_DBC_ENABLE_CREATE` / `SOLANA_DBC_VERIFIED` remain `false`.

- Added wallet-signed PoolConfig creation: `POST /api/solana/dbc/config/prepare`
  (administrator only) and `POST /api/solana/dbc/config/confirm`. The connected
  wallet pays and signs; a fresh config keypair is generated in the browser,
  partial-signs the unsigned transaction and is discarded. No operator keypair,
  private key, seed phrase or keypair file is read, requested or stored.
- `createConfig2` requires exactly two signers (payer wallet and the new config
  account). Both builders assert the compiled signer set and refuse an unexpected
  or missing signer instead of letting the wallet approve an impossible
  transaction.
- Config confirmation is independent of the signature: it checks the signature
  status, rejects landed errors, verifies the transaction references the expected
  config and payer, decodes the real `PoolConfig`, compares it to the immutable
  template and re-runs policy. A signature alone is never treated as success.
- Added wallet-signed partner fee claims: `GET /api/solana/dbc/partner` and
  `POST /api/solana/dbc/claim-partner`. The server refuses unless the on-chain
  `fee_claimer` equals both `DBC_FEE_CLAIMER` and the connected wallet, the pool
  belongs to the configured config, and (when readable) partner fees are
  unclaimed. The receiver is fixed to the fee-claimer wallet; arbitrary receivers
  are rejected. Only an unsigned transaction is returned.
- Creator and partner claims stay separate: the creator can never claim partner
  fees and the fee claimer can never claim creator fees; the DBC program enforces
  both signers. Existing creator claims are unchanged.
- Added `lib/solana/dbc-config-template.ts` as the single source of truth shared
  by the web flow, API and CLI. Enum values are mapped explicitly and pinned by
  tests so a silent SDK change cannot alter the economy.
- `/studio/tokens` gained a PoolConfig setup panel with honest phases (missing →
  prepared → approval required → submitted → confirmed → verified) and a partner
  fee panel shown only to the fee-claimer wallet. Nothing auto-submits.
- `DBC_OPERATOR_KEYPAIR` is now optional; without it `npm run dbc:config` prints
  the template and cost and stops, pointing at the wallet-signed flow.
- `npm run dbc:verify` now reports wallet-signed creation readiness and partner
  claim capability.
- Documented the wallet architecture, exact signer handling and partner claims in
  `docs/METEORA_DBC.md` and `.env.example`; set the public `DBC_FEE_CLAIMER` and
  `DBC_LEFTOVER_RECEIVER` addresses locally with `SOLANA_DBC_CONFIG_ADDRESS`
  still unset.

## Devnet DBC PoolConfig operator tooling - 11 December 2026

Prepared the Devnet activation step without executing it. No PoolConfig
transaction was sent and `SOLANA_DBC_ENABLE_CREATE` remains `false`.

- Added `scripts/create-dbc-config.ts` and `npm run dbc:config`. It is a dry run
  unless `--send --yes` is passed, refuses any cluster except Devnet, checks the
  genesis hash and program deployment, prints every parameter and the exact
  rent/fee, rejects an underfunded payer, and never prints key material.
- Enforced explicit role separation: operator payer, partner fee claimer and
  leftover receiver each come from their own environment variable. Reusing the
  publication treasury as the fee claimer requires an explicit opt-in.
- Added `scripts/check-dbc-readiness.ts` and `npm run dbc:verify`, a read-only
  check that evaluates the same policy as the app and exits 0 when the config is
  ready even while creation is switched off.
- Documented the reviewed template, role model, expected cost and post-creation
  smoke-test sequence in `docs/METEORA_DBC.md` and `.env.example`.

## Token launch discoverability and Pump.fun UI removal - 11 December 2026

Corrected the creator-facing token experience without changing wallet, payment,
payout, authentication or on-chain fee logic.

- Removed the Pump.fun panel from the story editor. Pump.fun is no longer a
  visible launch provider; only the internal 501 stub and its status endpoint
  remain for compatibility.
- Added a **Meteora token launch** entry to the publication editor. It shows the
  current readiness state and links to the single launch workspace.
- Promoted the workspace in the Studio navigation (**Tokens & launches**) and on
  the Studio overview.
- `/studio/tokens` now distinguishes **Preview**, **Configuration ready** and
  **Launch enabled**. When no PoolConfig exists it states that Devnet
  configuration and verification are pending; the form is editable for review
  but the launch control stays disabled.
- Added a creator fee-terms summary (creator share and minimum, pool-creation
  fee, quote asset, partner fee claimer and operator-only settlement).
- Removed the Pump.fun status from the public Solana capability payload; the
  public config no longer ships retired provider settings to the browser.
- Added unit coverage for the readiness mapping and local Playwright coverage
  for editor discoverability, the unavailable state, disabled launch controls
  and the untouched payout/publication surfaces.

## Token intelligence and optional Meteora DBC creator launches - 11 December 2026

Made publication tokens discoverable by name, symbol or mint, and added an
optional, devnet-only creator launch path on Meteora's Dynamic Bonding Curve.
Publishing still never requires a token.

### Token discovery

- Token association now searches by name, symbol or mint through CoinGecko and
  DexScreener, validates the mint on the configured cluster, and shows a
  verified/unverified state instead of trusting a ticker.
- Every saved token keeps its mint address and optional CoinGecko ID. A ticker
  alone is never treated as identity, and a token can still be changed or
  removed from a story.
- Added token icons from the existing index responses, rendered as plain images
  with no new dependency.
- Reader panels show the associated token, a market snapshot, risk disclosure
  and CoinGecko attribution. External trading review is linked for mainnet
  tokens only and never presented as support.

### Creator tokens and fees

- Added `/studio/tokens`, reading real on-chain DBC pools for the connected
  wallet: mint, curve/graduation state, unclaimed/claimed creator fees and
  claim history. Values the program does not publish, such as trading volume,
  render as unavailable.
- `POST /api/solana/dbc/create` returns an unsigned `createPool` transaction
  built from the operator's `PoolConfig`. The browser generates the mint
  keypair; the creator signs with their own wallet. Nothing is created
  automatically and no key is held by the app.
- Creator fees are claimed with the creator's own wallet via
  `claimCreatorTradingFeeToReceiver`. Platform/partner fees accrue to the config
  `fee_claimer` and are not claimable in-app.
- Creation stays disabled unless the cluster is devnet, a valid config passes
  every policy check, and the explicit operator switches are on. No config
  exists yet, so the studio reports launch as unavailable.

### Verification

- Gate: clean brand, lint and typecheck; unit tests cover DBC policy, fee
  parsing and token merging; 65-page build; local Playwright suite unchanged.
- `SOLANA_PUBLICATION_FEE_REQUIRED` remains `false`. No mainnet flow, mandatory
  publication fee, Pump.fun path, fabricated balance or real-money transaction
  was added. See `docs/METEORA_DBC.md` for sources and limits.

## Email-first authentication UI - 10 December 2026

Presented the existing email and password flow as the primary account method
without changing the auth provider, routes, sessions, profiles, roles or RLS.

- `/signup` and `/login` now label the method "Email & password" and state that
  an account is created and used with email and password.
- Added a separate note that wallet connection is optional, separate from the
  account and only used for payments or payouts. No wallet is required to read
  public reporting, create an account or publish.
- Removed Supabase branding from the authentication screens, confirmation copy,
  account panel, Studio backend labels and the public about page. Environment
  variable names in misconfiguration guidance remain because they are literal
  configuration keys.
- Removed remaining Supabase branding across the frontend: the Studio workspace
  status, analytics and editorial-pick notices, event/article save notices and
  the public about page now use MOSPHER language. Workspace errors and
  authentication failures return friendly MOSPHER account messages; raw
  provider errors are logged server-side only. Preview-only storage notices no
  longer expose file paths, environment variables or migration names.
- Guarded the sparkline and price chart against single-point or empty series so
  no `NaN` SVG path can render. No raw SVG markup was found in the UI.
- No authentication routes, callbacks, cookies, session handling, database
  schema, RLS policy, wallet verification or payment code was modified.

## Visible wallet, payout destination and market narratives - 09 December 2026

Made the existing Solana and CoinGecko capabilities discoverable without adding a
second wallet stack, payment ledger or market provider.

### Wallet visibility

- Mounted one `SolanaWalletProvider` in the root layout (`WalletRoot`), so the
  public header, Studio and checkout share one discovery/reconnect lifecycle.
  Removed the duplicate Studio/checkout provider wrappers.
- Added a `WalletMenu` to the public header on desktop and mobile and to the
  Studio header. It shows the shortened address, active network and a
  connect/disconnect surface, and links to Creator payments and the payout
  wallet. Public pages remain fully readable without a wallet.
- Added `GET`-free client helpers for the existing wallet challenge and link
  routes so the payout surface reuses the same ownership proof.

### Creator payouts

- Added `/studio/payouts`: links and verifies a payout wallet using the existing
  signed challenge, shows the linked address, network and supported assets, and
  states plainly that payout execution and the earnings ledger do not exist.
- The page shows only real records. Publication-fee receipts are labelled "not
  earnings"; balances and pending payouts read "not available", never a
  fabricated amount. No automatic payout and no publication fee is treated as
  earnings.

### Market intelligence

- Extended `lib/coingecko.ts` with `/search/trending` and `/coins/categories`
  parsers plus a `/market_chart` helper. All parsing is defensive and pure.
- Added a six-theme narrative board (AI, DePIN, Payments, RWA, DeFi, Gaming) to
  `/markets` and the homepage, driven by real CoinGecko category capitalisation
  and 24-hour change with explicit "unavailable" states and attribution.
- Added a trending list and a rules-based daily recap. The recap is derived only
  from the rendered snapshot and is labelled "Rules-based · not AI", keeping
  commentary clearly separate from data.

### Verification

- Treasury is configured in the local environment; `npm run solana:verify` reports
  SOL and USDC readiness as PASS. No funded devnet transfer has been executed.
- Gate: clean brand, lint and typecheck; **112/112 unit tests**; 65-page build;
  **33/33 local Playwright** (header wallet, payout page, checkout prerequisite,
  a real Ed25519 link signature with a pending server intent,
  connect/account-change/disconnect/rejection). Supabase verify passes 36/36.
  `SOLANA_PUBLICATION_FEE_REQUIRED` remains `false`.

## Wallet connection and devnet payment preparation - 09 December 2026

Extended the existing Solana payment engine instead of adding a second payment
system. No mainnet transaction, mandatory fee, private-key custody or simulated
success was introduced.

### Wallet connection

- Added automatic Solana Wallet Standard discovery alongside the injected
  Phantom, Solflare and Backpack providers. Standard wallets are merged only when
  they expose `standard:connect` and are deduplicated against injected wallets.
- Added silent reconnect from a saved wallet id, explicit disconnect, account-
  change detection through wallet events, and a visible network badge.
- Added network-mismatch and wrong-payer warnings, copy-address controls with a
  clipboard fallback, and a mobile hand-off into each wallet's in-app browser.
- Translated rejected, locked, unsupported and insufficient-funds responses into
  plain messages. Error text never includes a key or seed phrase.
- WalletConnect/Reown AppKit was evaluated and deliberately not added; it would
  duplicate the connection stack and add a project id, relay traffic and a React
  19 peer surface. The decision is documented in the provider.

### Payment experience

- Publication fees and paid checkouts now show purpose, amount, asset, network,
  connected payer, full recipient, status, signature and an Explorer link.
- Added copy controls for the recipient, reference and transaction signature.
- Kept the existing server-priced SOL and USDC flow, the shared payment intent
  store and the publication fee gate; no duplicate tables or competing ledger.

### Verification and readiness

- Added `GET /api/solana/readiness` and `npm run solana:verify`. Both are
  read-only, never return the RPC URL or a key, and report the cluster, treasury
  validity, genesis-hash match and USDC mint decimals.
- Verified on 09 December 2026 that the devnet RPC genesis hash matches and that
  `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` exists on devnet with 6
  decimals and the SPL Token program.
- `SOLANA_TREASURY_ADDRESS` is not set in this workspace, so the probe correctly
  reports payments as not ready. No recipient was invented and no transfer was
  attempted.

### Tests and documentation

- Added pure wallet-helper and readiness tests plus a Playwright wallet suite
  covering connect, shortened address, copy, account change, disconnect,
  rejection and the no-wallet state.
- Gate: clean brand, lint and typecheck; 105/105 unit tests; 65-page build;
  27/27 local Playwright. `npm test` and `npm run test:e2e:local` pass.
- Updated `README.md`, `.env.example`, `docs/SOLANA_PAYMENTS.md` and this file.
  `SOLANA_PUBLICATION_FEE_REQUIRED` remains `false`.

## Supabase CLI loading and live database setup - 07 December 2026

Connected the project to its live Supabase database and applied the schema. No
reset, drop, delete or overwrite was performed.

### Environment loading

- `.env.local` is not loaded into PowerShell automatically, so
  `--remote="$env:SUPABASE_DB_URL"` expanded to an empty value. The URL is now
  read from `.env.local` and assigned to the process environment for each CLI
  call.
- Percent-encoded the reserved characters in the database password inside
  `.env.local` (`+` to `%2B`, `/` to `%2F`). Literal reserved characters made the
  connection URI unparsable. The file remains gitignored and its value was never
  printed.
- Verified the target is the session pooler on port 5432 (not the transaction
  pooler on 6543) and that the host is reachable.

### Migrations

- `supabase migration list` confirmed seven local migrations and zero remote
  history. `db push --dry-run` previewed exactly those seven files.
- The first push applied `20261202090000_publishing_system.sql`, then failed on
  `20261203090000_solana_integration.sql` with `relation "public.tokens" does not
  exist`. The failed migration rolled back cleanly (six tables from the first
  migration only).
- Added `20261203080000_token_and_payment_tables.sql`, an additive, idempotent
  migration that creates `tokens`, `publication_tokens` and `payments` exactly as
  defined in `supabase/schema.sql`. They were missing from the migration chain
  even though later migrations alter or reference them.
- Re-ran `db push`: the repair migration and the six remaining feature
  migrations applied. Total migration history is nine.
- The API roles then failed with `permission denied for table ...`. This
  project's `postgres` default ACL grants only
  `TRUNCATE/REFERENCES/TRIGGER/MAINTAIN` to `anon`, `authenticated` and
  `service_role`. Added `20261204130000_api_role_grants.sql` to grant `SELECT` to
  `anon`/`authenticated`, `INSERT/UPDATE/DELETE` to `authenticated`, and `ALL` to
  `service_role`, plus matching default privileges for future tables.
- Kept `profiles` writes column-scoped: `wallet_address`,
  `wallet_verified_at`, `role`, `reputation_score`, `verification`,
  `verified_at` and `featured` remain service-role-only. Removed the redundant
  explicit `role: 'creator'` from the self-service profile insert so the column
  default supplies it.

### Verified

- `supabase migration list`: nine local and nine remote versions match.
- Database: 28 public tables, RLS enabled on 28/28, 31 policies.
- `editorial_picks` has its four indexes and the
  `editorial_picks_touch_updated_at` trigger.
- `npm run supabase:verify`: 31 passed, 1 skipped, 0 failed. The skip is the
  service-role editorial write round-trip, which needs an existing profile row
  (`auth.users` and `profiles` are both empty).
- `GET /api/health`: `status: ok`, `schemaReady: true`, `presentCount: 28`,
  `missingTables: []`.
- Public routes `/`, `/news`, `/events`, `/discover`, `/creators`, `/markets`,
  `/about`, `/standards` and `/pricing` return 200 with no database errors;
  `/research` and `/studio` return 307 to auth.
- `npm run verify`: brand, ESLint 0/0, typecheck, 92/92 unit tests, 65-page
  build. Local Playwright 24/24.

### Not performed

- No `db reset`, `drop`, truncate or data deletion; no production data was
  overwritten. No credentials were printed, committed or added to the client
  bundle. No deployment or push to GitHub.

## Supabase integration audit and configuration - 07 December 2026

Audited and corrected the Supabase integration across configuration, clients,
migrations, RLS and application surfaces. At the time of this audit the live
project was configured but its schema was unapplied; no destructive database
operation was performed.

### Configuration

- Centralised all Supabase environment resolution in `lib/supabase/env.ts`. It
  trims values, supports the legacy JWT keys and the newer `sb_publishable_...` /
  `sb_secret_...` keys, and accepts the `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` /
  `SUPABASE_SECRET_KEY` aliases while keeping the documented names authoritative.
- Replaced every direct `process.env` Supabase read in `lib/**`, `app/**` and
  `middleware.ts` with the resolver, so missing credentials are reported
  consistently instead of behaving differently per module.
- Added `GET /api/health`, a non-secret diagnostic that reports the configured
  host, key generation, `schemaReady` and any missing tables. It never returns a
  key or a database URL.
- Documented `SUPABASE_DB_URL` (session pooler `5432` or direct connection, never
  the transaction pooler `6543`) for applying migrations.

### Reliability and tests

- Public event reads now degrade to the fixture record with an explicit
  `console.error` when the event table is absent, so the homepage and newsroom
  render instead of returning 500. Other database errors still throw; the
  missing migration is never hidden.
- Middleware wraps the auth refresh in a try/catch so a transient Supabase or
  network failure cannot turn every public page into a 500; protected routes
  still re-check the session server-side.
- Fixed e2e isolation: `scripts/run-e2e.mjs` clears the Supabase public variables
  for both the build and the test process. Next inlines `NEXT_PUBLIC_*` at build
  time, so after real credentials were added the local suite was silently
  hitting the live project.
- Hardened the WebKit keyboard-shortcut test by waiting for hydration, removing
  an intermittent cross-engine failure.
- Fixed `npm run supabase:verify` false positives. It used `HEAD`/`limit(0)`
  reads that returned no error for a missing relation, and treated a missing
  table's `PGRST205` as an RLS refusal. It now uses bounded row reads, adds the
  three omitted tables, accepts the new key aliases, and fails on the empty
  project (0 passed, 1 skipped, 31 failed).

### Verified

- TypeScript, ESLint (0 errors, 0 warnings), 92 unit tests, 65-page production
  build, 24/24 local Playwright and 36/36 cross-engine Playwright pass.
- At the time of this audit, `GET /api/health` against `iknebmrvemyahdxuyyjb`
  returned `schemaReady: false` with all 28 required tables missing, matching the
  raw PostgREST probes.
- The homepage returns HTTP 200 on fixture content while logging the real
  missing-table errors.

### Blocked at the time of this audit

- Applying the seven migrations required a database credential. The publishable
  and secret API keys authenticate PostgREST/Auth but cannot run DDL. The
  credential was added afterwards; see the setup entry above for the applied
  result.


## Security remediation and release preparation - 07 December 2026

Cleared the dependency advisories, added the missing lint gate, completed the
320 px and cross-engine browser coverage, and documented every integration that
still needs external verification. No application design, content or backend
behaviour was rebuilt.

### Security

- `npm audit --omit=dev` now reports **0 vulnerabilities** (previously 5 high,
  4 moderate). A full `npm audit` is also clean.
- **`bigint-buffer` (high, CVE-2025-3194).** The package is unmaintained at
  1.1.5 and its only vulnerable path is the optional native addon. Added
  `vendor/bigint-buffer`, a reviewed pure-JavaScript drop-in with the identical
  conversion API and no native binding, install script or `bindings` dependency.
  A `$bigint-buffer` override makes every `@solana/web3.js` and
  `@solana/buffer-layout-utils` consumer resolve to it.
- **`jayson` (moderate) and its `uuid`/`stream-json` advisories.** Pinned the
  transitive `jayson` to 5.1.0. The browser client API used by
  `@solana/web3.js` is unchanged; the new release drops the vulnerable
  `stream-json` server paths and `uuid` dependency entirely.
- **PostCSS (high) and Next's transitive advisory.** Overrode PostCSS to 8.5.23
  (the version bundled by Next 16). Next 15.5.29 uses it without a Next 16
  migration, which was not necessary and would have been a breaking major.
- Verified the replacement against a live devnet RPC: `getLatestBlockhash` plus a
  signed transfer built with `@solana/web3.js` succeeded with `jayson@5.1.0` and
  the vendored `bigint-buffer`. Added five shim tests, including 4 KiB inputs.

### Code quality

- Added `eslint.config.mjs` using `next/core-web-vitals`, `next/typescript`,
  `@typescript-eslint/no-floating-promises` and `no-misused-promises` with
  type-aware parsing.
- Added `npm run lint` and made it part of `npm run verify`.
- Removed unused imports, variables and types in the market page, studio
  dashboard, event editor, monetisation admin, Solana payments, two tests and a
  diagnostic script. Lint is clean with **0 errors and 0 warnings**.
- Documented the two existing, deliberate `eslint-disable` comments (an
  intentionally controlled effect dependency and a blob preview `<img>`).

### Responsive and browser coverage

- The audit matrix now includes **320 px** in addition to 375, 430, 768, 1366,
  1440 and 1920 px.
- Fixed the 320 px authenticated headers: `/research` overflowed by 12 px and
  `/admin/*` by 46 px. The current-section link collapses below `sm` on research,
  and the admin payments label shortens to "Payments" on narrow screens.
- Added `e2e/browser-matrix.spec.ts` and `playwright.browsers.config.ts`: nine
  public routes at six widths in Chromium, Firefox and WebKit, plus mobile
  navigation, search and form controls. **36/36 passed**.
- 21 public routes × 7 viewports report **0 overflow and 0 console errors**; 15
  authenticated routes are clean at 320, 375, 768 and 1440 px.

### Integration readiness

- Added `docs/SUPABASE_SETUP.md`: variables, all seven migration files in order,
  RLS verification SQL, editorial workflow checks and production requirements.
- Added `docs/AI_PROVIDER.md` and `npm run ai:verify` for a real provider check.
  The current key is not a recognised provider key and no gateway is set, so the
  check exits 2 and the deterministic fallback remains active.
- Added `docs/SOLANA_PAYMENTS.md`: the ten verifier checks, funded devnet
  procedure, rejection cases and mainnet gates. Payments remain disabled without
  a treasury; no unconfirmed transaction can unlock publishing.
- Added `docs/COINGECKO.md`: tier/host/header handling, caching, rate-limit
  fallbacks, attribution, timestamps and the 31 December 2026 key expiry.
- Added `npm run test:e2e:browsers` and updated README, `.env.example` and the
  project structure.

### Verified

- `npm audit --omit=dev`: 0 vulnerabilities.
- `npm run lint`: 0 errors, 0 warnings.
- `npx tsc --noEmit`: clean.
- `npm test`: 92/92 (4 new shim tests).
- Production build: 65 pages.
- Playwright: 24 passed, 1 skipped (Supabase staging spec).
- Browser matrix: 36/36 across Chromium, Firefox and WebKit.
- CoinGecko: live Pro check passed (8 assets, ~21,049 active currencies).

## UI consistency and responsive repair - 06 December 2026

Audited every public module, the authenticated studio, research and admin
surfaces, and the shared shell at 375, 430, 768, 1366, 1440 and 1920 px. Fixed
shared layout causes rather than patching individual pages. The MOSPHER design,
content and backend behaviour are unchanged.

### Fixed

- **Page-wide horizontal overflow from implicit grid tracks.** Responsive grids
  without a base column definition fell back to an `auto` track sized to the
  max-content of horizontally scrolling filter and table rows. Added an explicit
  `grid-cols-1` base to 49 grids and let the existing breakpoints add columns.
  This removed measured document overflow on `/news` (676 px at 375), the
  homepage (448 px), `/search` (109 px) and every descendant route at tablet
  widths.
- **Screen-reader labels escaped table scrollers.** Absolutely positioned
  `.sr-only` labels in `components/home/token-board.tsx` and
  `components/site/market-table.tsx` were positioned against the page instead of
  the scroll wrapper, widening the document by 68-448 px. Both wrappers are now
  `relative`.
- **Signals drawers collapsed into a 42 px tile.** On `/discover`, an expanded
  `<details>` kept the flex item's narrow basis. `open:basis-full` now lets the
  metric list use the full row.
- **Decorative glow widened the homepage.** The radial glow in
  `components/home/studio-preview.tsx` extended past its container; the wrapper
  now clips it.
- **Search flashed a false empty state.** For the 240 ms debounce window the
  dialog showed "No published record matched" before the request started. The
  debounce is now a loading state.
- **Authenticated utility headers overflowed at 375 px.** `/research` (40 px)
  and `/admin/*` (10 px) kept a badge and three links beside the logo. The badges
  hide below `sm` and the link gaps tighten, removing the overflow.
- **Two event highlights left an empty third column.** `/events` now uses two
  columns when only two highlights exist.
- **Mobile horizontal strips had no affordance.** Added the `scroll-fade-r`
  mask to the utility tape, primary nav strip, news category filters and search
  kind filters.

### Improved

- Shared layout tokens now drive the shell width, page padding, navigation
  heights and studio sidebar width (`--width-shell`, `--spacing-page`,
  `--height-nav*`, `--width-studio-sidebar`).
- The studio's local-store notice is a compact banner that states exactly which
  JSON files are written and that they are not production storage.
- Added reusable audit tooling: `scripts/ui-audit.mjs` (routes x viewports),
  `scripts/studio-audit.mjs` (authenticated routes), `scripts/functional-audit.mjs`
  (16 interaction checks) and `scripts/capture.mjs` (screenshots).
- `.gitignore` ignores `.audit-data/` and `.audit-shots/`.

### Verified

- 21 public routes x 6 viewports: 0 overflow findings, 0 console errors, one
  `h1` per page.
- 15 studio, research, checkout and admin routes at 375, 768 and 1440 px: no
  document overflow.
- Functional suite: 16/16 (search dialog, news/event filters, market sorting,
  discover drawers, article sources, auth validation, draft save/reload,
  disabled publish gate, profile persistence, mobile menu and 404).
- `npm run verify`: brand, typecheck, 88/88 unit tests and a 65-page production
  build pass.
- Playwright: 24 passed, 1 skipped (Supabase suite).

## GitHub and Vercel deployment preflight - 05 December 2026

Prepared the existing project for a GitHub upload and a free Vercel deployment
without changing the design or rebuilding features.

### Verified

- Working tree, tracked files, ignored files and the complete Git history contain
  no detected private keys, API keys, tokens, database URLs or credentials.
- `.env.local` is ignored and was never tracked; `.env.example` contains names
  and safe defaults only.
- `package-lock.json` is tracked and `npm ci --dry-run` resolves cleanly.
- The production build passes with 65 pages, and the public site returns 200 for
  the homepage, markets, news, events, creators, discovery, search, pricing, RSS,
  sitemap and robots when Supabase, Solana, AI and CoinGecko keys are absent.
- Public requests do not write to the local data directory, so the read-only
  serverless filesystem does not affect the public site.
- Studio, checkout and admin routes redirect to login or return a clear error
  instead of crashing.

### Changed

- Added `lib/local-store-write.ts` so a read-only runtime filesystem returns a
  `503 CONFIGURATION` message asking for Supabase, rather than a generic 500.
- `.gitignore` now ignores every `.env*` file except `.env.example`, plus `*.tmp`.
- `README.md` gained a Vercel deployment section and the missing AI, admin and
  view-salt environment variables.
- `.env.example` documents that the local JSON store is not production storage.

## Prompt 10 - Platform integration and readiness audit - 05 December 2026

Verified every module against a running production build and fixed the defects
that reproduced. Prompt 1-9 behaviour, security policies and the MOSPHER visual
identity are unchanged.

### Fixed

- **`/markets#tokens` had no destination.** The header, footer, search corpus
  and homepage all linked to it, but `/markets` had no `#tokens` section. Added
  a real Solana watchlist section using the existing `TokenBoard` and the cached
  DexScreener snapshot, with live/sample labels and source attribution.
- **Creator reporting did not reach market surfaces.** `/markets` and
  `/markets/[symbol]` built "Reporting that cites …" from fixture stories only.
  Both now use `getPublishedStories()`, so a published creator article appears
  without a rebuild. Asset pages remain prerendered with a 60-second ISR window.
- **DexScreener coverage ignored published articles.** `lib/dexscreener.ts`
  attached related stories from fixtures only. It now resolves coverage from the
  published corpus and event records, and the snapshot is wrapped in React
  `cache()` to dedupe repeated calls in one render.
- **`/rss.xml` was advertised but missing.** Added an XML-escaped RSS 2.0 route
  for up to 50 published stories, excluding retracted records, with a 5-minute
  cache window. Drafts never enter the feed.
- **Soft 404s on unknown asset tickers.** An interim dynamic-rendering change
  made `/markets/[symbol]` return HTTP 200 with a not-found body (the route has a
  `loading.tsx` boundary). Restored `generateStaticParams` +
  `dynamicParams = false` + 60-second ISR, and added a middleware 308 redirect
  so uppercase tickers (`/markets/BTC`) land on the lowercase canonical URL.
  Unknown tickers now return a real 404.
- **Hardcoded masthead date.** The header showed "Wednesday, 02 December 2026".
  It is now computed server-side and passed as a string, so it refreshes with the
  same 30-60-second market-data window and cannot mismatch on hydration.
- **`supabase:verify` ignored `.env.local`.** The npm script now loads it with
  `--env-file-if-exists`, matching `coingecko:verify`; the missing-config message
  no longer tells the operator to run a different command.

### Added

- `e2e/public-surfaces.spec.ts`: markets snapshot and watchlist anchor, asset
  attribution/reporting/lowercase canonical redirect, article source trail,
  event timeline, RSS XML and mobile navigation to markets.
- `.env.example` now documents `MOSPHER_ADMIN_EMAILS`,
  `MOSPHER_EDITORIAL_REVIEW_REQUIRED` and `MOSPHER_VIEW_SALT`.
- `npm run test:e2e:local` includes the public-surface spec.

### Verified

- `tsc --noEmit` exit 0; `npm test` 88/88; `next build` exit 0 with 65 pages;
  `npx playwright test` 24 passed, 1 skipped (Supabase spec); `brand:check` pass.
- The CoinGecko key appears in 0 build files and 0 other workspace files; only
  the gitignored `.env.local` holds it.
- `/api/markets` returned `mode: live`; `/markets`, `/markets/btc`, `/rss.xml`
  and the public article/event pages returned 200 with their expected content.

### Still blocked

Supabase credentials/migrations/RLS, a funded devnet settlement, a live AI
provider key, ESLint configuration, true 320-375 px / >=1280 px visual QA and
CoinGecko key renewal after 31 December 2026. See `DEVELOPMENT_STATUS.md`.

## Prompt 9 - Search, discovery and trending intelligence - 04 December 2026

Added a real search and discovery system on top of the existing published
records, with transparent, deterministic ranking and a clearly separated
editorial curation layer. Prompt 1-8 behaviour is preserved. Search covers
stories, events, tracked assets, Solana watchlist tokens, public creators,
desks and real site pages; drafts and private fields are never indexed.

### Added

- **Search corpus and engine** (`lib/discovery/search.ts`,
  `lib/discovery/data.ts`). Published stories, event records, CoinGecko assets,
  DexScreener watchlist tokens, public creator profiles, the existing desk
  taxonomy and real site pages are projected into one typed corpus. Relevance is
  deterministic (exact/prefix/substring title, description, tags, meta and body
  token scores) and never uses price, views or sponsorship. Queries are
  accent/case-normalised, control characters are stripped, duplicate tokens are
  removed and the query is bounded to 120 characters.
- **`GET /api/search`**. Parses `q`, `type`, `topic`, `sort`, `page` and `limit`;
  returns grouped counts, ranked hits, bounded suggestions and an honest notice.
  Overlong queries return 422; page size is clamped to 30 and page to 500. The
  endpoint is public, cached at the edge for 15 s with stale-while-revalidate,
  and protected by a best-effort 90 requests/minute per-caller limiter.
- **`/search` shareable results page**. Server-rendered first result set,
  320 ms debounced as-you-type updates, kind buttons with counts, desk filter,
  relevance/newest sort, clear action, progressive "Load more" (URL stays on
  page 1), sponsored labels, verification badges, recent-search entry points and
  dedicated loading, empty and error states. Marked `noIndex` because query
  strings are unbounded.
- **Header search dialog** (`components/site/search-dialog.tsx`). Ctrl/Cmd+K and
  `/` shortcut, 240 ms debounce, grouped suggestions, ArrowUp/ArrowDown/Enter
  navigation, focus trap, Escape, localStorage recent searches with remove/clear
  and a hand-off to the full results page.
- **`/discover` discovery centre**. Trending reporting, developing events,
  market movers, Solana tokens, featured creators, editorial picks, desk
  navigation and an on-page methodology section. Every list states its inputs and
  links to the real record.
- **Transparent ranking** (`lib/discovery/ranking.ts`). Weighted, deterministic
  scores with per-signal detail and configurable weights via
  `MOSPHER_DISCOVERY_WEIGHTS`. Defaults: stories (recency 0.34, readership 0.24,
  engagement 0.14, quality 0.16, event 0.12); events (recency 0.34, timeline 0.20,
  sources 0.16, related 0.16, ongoing 0.14); assets (market cap 0.35, volume 0.35,
  momentum 0.30); tokens (liquidity 0.38, volume 0.30, market cap 0.20, momentum
  0.12); creators (frequency 0.30, readership 0.25, engagement 0.15, consistency
  0.20, sources 0.10). Sponsored and retracted stories are excluded from
  algorithmic trending. Missing readership/market data is reported and
  renormalised, never filled with fabricated zeros; sample CoinGecko and fixture
  DexScreener values are never ranked as live.
- **Editorial picks**. `lib/discovery/editorial.ts`, a Supabase service-role
  adapter with a labelled local fallback, `/studio/editorial` and
  `GET/POST/DELETE /api/studio/editorial-picks`. Editor role is checked on every
  request; only published, non-sponsored, non-retracted stories are eligible;
  notes are capped at 280 characters and positions at 0-999. Picks are visibly
  separate from algorithmic lists and never affect verification or trending.
- **Homepage integration**. New discovery board and featured-creator grid reuse
  the existing light editorial language; ranked developing events and Solana
  tokens replace unranked slices where live data is available.
- **Navigation and crawl policy**. Discover in the primary nav and footer, Search
  the record in the footer, `/discover` in the sitemap, `/search` disallowed in
  `robots.ts`.

### Database

- `supabase/migrations/20261204120000_discovery_editorial.sql` and
  `supabase/schema.sql` add `editorial_picks` (optional publication FK, unique
  slug, bounded note/position, active flag, creator FK, timestamps), active/
  position and publication indexes, an `updated_at` trigger, and RLS with **no
  browser policies**. Reads and writes go through the editor-gated API and the
  service role only.
- Reuses every existing publication, event, creator, market and view record; no
  other table was added or altered.
- Local development uses `.data/discovery.json`, a single-process fallback.

### Changed

- `components/site/site-header.tsx` and `lib/content/site.ts` expose Discover and
  Search; the search dialog is now API-backed rather than filtering a static
  in-memory index.
- `app/(marketing)/page.tsx` integrates discovery and featured creators; ranked
  developing events and live token rankings replace unranked fixture slices where
  available.
- Story search results carry `publicationId` so readership ranking can join
  recorded views without exposing private data.
- `lib/publishing/analytics.ts` exposes publication view totals for ranking;
  `lib/publishing/supabase.ts` now shares a server-side service client.

### Fixed

- Progressive “Load more” on `/search` no longer requests page one again. The
  request URL and the shareable URL are now built separately
  (`buildSearchLocations`), so appended rows are unique while the address bar
  stays on page one. A defensive de-duplicator also drops any overlapping hit if
  the corpus changes between requests. Covered by a regression test.
- Featured creators now show a labelled empty state instead of an empty rail when
  no creator qualifies.
- The discovery board de-duplicates page entries that duplicate a desk route, and
  the methodology signal values render as percentages.

### Verification

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm test                                        # 84/84 passed
npm run brand:check                             # passed
cmd /c "npm run build"                          # exit 0, 65 pages
```

- `tests/discovery.test.ts` adds 22 cases covering global search, article search,
  event search, asset/token search, creator search, autocomplete, filters,
  category navigation, deterministic pagination, empty states, input
  sanitisation, sponsored/retracted exclusion, readership renormalisation,
  developing-event ranking, asset/token ranking, creator ranking, configurable
  weights, editorial validation/order, sponsored-label preservation and the
  migration's RLS/no-policy contract.
- Browser checks against the production build confirmed `/discover`,
  `/search?q=solana` (14 matches), kind filters, debounced query updates, URL
  sync, “Load more” appending the remaining rows without duplicates while the URL
  stays on page one, Ctrl/Cmd+K autocomplete with working arrow-key
  `aria-activedescendant` movement, recent-search remove/clear, Escape restoring
  scroll and suggestion navigation, with no console errors. A forced in-process
  rate limit surfaced the UI error state with a working “Try again”. Unauthenticated
  editorial API calls returned 401; an overlong query returned 422; blank queries
  returned a notice.

### Mocked versus live

- **Live network:** CoinGecko and DexScreener both reported `live` modes during
  the local production run; market/token ranking and labels were exercised with
  real responses. These remain third-party services with no availability
  guarantee.
- **Controlled:** all 22 automated discovery cases use deterministic fixtures and
  local stores. They prove relevance, ordering, sponsorship exclusion, ranking
  and persistence without relying on the network.
- **Supabase:** not configured here. The new migration and service-role editorial
  writes have not run against a live project; the unauthorised API path and the
  RLS/no-policy migration contract were verified.

### Limitations and outstanding configuration

- Search is lexical, not semantic. The corpus is rebuilt from public repositories
  on demand and is not a separate historical search index.
- Readership ranking requires the privacy-preserving view store; when it is
  unreadable the UI says so and ranks on the remaining signals.
- The search limiter is per process. Use a shared limiter or CDN/WAF policy
  before multi-instance deployment.
- Apply `20261204120000_discovery_editorial.sql` after the six earlier
  migrations, create an editor profile, and verify pick CRUD plus public reads on
  a live Supabase project.
- Editorial local storage and search caching are development behaviour; no new
  search service, vector index or paid ranking is implied.
- True 320-375 px and >=1280 px visual QA remains limited by the in-app browser
  viewport.

### Prompt 9 verification and end-to-end coverage - 05 December 2026

Added committed end-to-end coverage and Supabase verification tooling. No
application behaviour changed. The local file-backed backend is used and
labelled; the live Supabase path is still blocked.

#### Added

- **Playwright suite** (`@playwright/test` `^1.65.2`, `playwright.config.ts`,
  `e2e/*.spec.ts`). The production server runs on `127.0.0.1:3200` with
  `workers: 1`, installed system Chrome (`channel: 'chrome'`, switchable with
  `E2E_CHANNEL=msedge`) and an isolated `MOSPHER_DATA_DIR=.e2e-data`.
  `e2e/global-teardown.ts` deletes only that directory. The web-server env
  explicitly blanks the three Supabase values so a developer's `.env.local`
  cannot point the local editorial suite at a real project.
- **Coverage (18 passing local cases):** search dialog keyboard/focus/
  suggestions/Escape/navigation/empty state; results page, kind filter, URL
  sync, load-more without duplicates, empty and API-error states; discovery
  sections, methodology, editorial empty/labelled state and navigation;
  editorial manager anonymous 401, creator 403, editor add → local row →
  public `/discover` and homepage visibility → remove → public disappearance,
  unpublished-slug 422; deterministic 429 feedback with exactly one request and
  no retry storm; cross-creator draft read/patch/delete denial with owner
  cleanup.
- **Scripts:** `test:e2e`, `test:e2e:headed`, `test:e2e:local`,
  `test:e2e:supabase`.
- **Schema verifier** `scripts/check-supabase-schema.mjs`
  (`npm run supabase:verify`): checks the 25 tables from all seven migrations,
  the `editorial_picks` column contract, anonymous read/write refusal,
  service-role CRUD and the `updated_at` trigger; prints no keys and exits 2
  when configuration is absent.
- **Read-only SQL checks** `supabase/checks/discovery_editorial_checks.sql`:
  migration history, columns, indexes, trigger/function, RLS enablement, policy
  list (expect zero rows) and grants.
- **Docs and configuration:** `.env.example` now lists all seven migrations, the
  local editor allowlist and (names only) the E2E gates; `.gitignore` excludes
  `.e2e-data/`, `test-results/`, `playwright-report/` and `blob-report/`.

#### Verification

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm test                                        # 84/84 passed
npm run brand:check                             # passed
cmd /c "npm run build"                          # exit 0, 65 pages
npm run test:e2e                                # 18 passed, 1 skipped
```

- The skip is `e2e/supabase-editorial.spec.ts`, gated on a staging URL, the six
  `E2E_SUPABASE_*` values, a published slug and
  `E2E_SUPABASE_ALLOW_WRITE=true`. It is reported as **blocked**, not passed.
- No ESLint configuration or `lint` script exists; `npm run lint` fails with
  “Missing script: lint”. Type checking, the brand check and the production
  build are the available static gates.
- Test-side fixes only: target auth inputs by id because `getByLabel('Password')`
  also matched “Show password”; accept the studio layout's
  `/login?next=/studio` redirect; scope duplicated empty/error copy; use a
  single nonsense token for the empty state because `no` and `record` are
  legitimate search tokens (the hyphenated query matched 31 records).

#### Blocked: migration not applied

`20261204120000_discovery_editorial.sql` was not applied. This environment has
no Supabase URL, anon key, service-role key, database URL, access token, CLI,
linked project or Docker. Nothing was reset or simulated. With staging
credentials, run:

```bash
npx supabase login
npx supabase link --project-ref <staging-project-ref>
npx supabase db push
npx supabase migration list --linked
npm run supabase:verify
```

Then run `supabase/checks/discovery_editorial_checks.sql` in the SQL editor and
confirm `editorial_picks`, its two indexes, RLS enabled and zero policies. For
the browser proof, export the staging values in the shell (Playwright does not
read `.env.local`), set `E2E_SUPABASE_ALLOW_WRITE=true`, and run
`npm run test:e2e:supabase`. Use only a dedicated staging project; keep the
service-role key server-side and never commit it.

#### Still unverified

- Live SQL execution, indexes, trigger and the actual RLS policy list for the
  seventh migration.
- Supabase-backed pick add/remove, public board and homepage visibility, editor
  behaviour, owner isolation and service-role isolation against Postgres.
- Key leakage in a Supabase-configured deployment bundle or server log.
- Real phone/wide-desktop visual QA and Lighthouse on the new routes.

#### Supabase blocker inspection - 05 December 2026

Read-only inspection; no secret was printed and no database operation was
attempted.

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
  `SUPABASE_SERVICE_ROLE_KEY` are absent from Process, User and Machine
  environments and from `.env.local`. `.env.local` contains only the AI settings.
- The Supabase CLI is not on `PATH` or in `node_modules/.bin`; there is no
  `supabase/config.toml`, linked project ref, `.supabase` directory, Docker or
  Vercel project.
- Migration history cannot be queried without a project ref, database URL or
  access token. No migration was applied by this session and no editorial row
  was written.
- The current `.next` build contains no real project URL or key material; the
  `supabase.co`, `sb_publishable_` and `sb_secret_` strings are library
  wildcards, documentation links and prefix checks.

Required configuration is `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` or the deployment environment,
plus the server-only `SUPABASE_SERVICE_ROLE_KEY`. The CLI additionally needs an
access token or interactive login and a project ref; a direct `SUPABASE_DB_URL`
is optional. The gated Playwright suite needs the `E2E_*` values documented in
`e2e/supabase-editorial.spec.ts`.

Safest non-destructive sequence:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase migration list --linked
npx supabase db push
npx supabase migration list --linked
npm run supabase:verify
```

Do not run `db reset`. If schema objects exist but migration history is empty,
verify them first and use `migration repair --status applied <version>` before
pushing the remaining migration. Review the SQL and back up the project before
the first live run.

Result: **blocked**, not passed. Live persistence, public visibility, RLS,
editor permissions, owner isolation and service-role isolation remain
unverified.

### CoinGecko Analyst/Pro API integration - 05 December 2026

Prepared and verified the existing CoinGecko integration for a paid Analyst/Pro
key. No UI behaviour changed and no second API configuration was added.

- `lib/coingecko.ts` now resolves one endpoint configuration from
  `COINGECKO_API_KEY` plus `COINGECKO_API_TIER`. `demo` (default) uses
  `https://api.coingecko.com/api/v3` and `x-cg-demo-api-key`; `pro`, `paid` or
  `analyst` uses `https://pro-api.coingecko.com/api/v3` and
  `x-cg-pro-api-key`; no key uses the keyless public host with no auth header.
- The same `/coins/markets` and `/global` calls, cache windows, market
  snapshot, asset pages, discovery and `/api/markets` response shape are reused.
- Everything remains server-only; the key is never sent to the browser or
  serialised into HTML, an API response or a bundle.
- Added `tests/coingecko.test.ts` for keyless, demo, pro/paid/analyst and
  whitespace/missing-key cases, and `npm run coingecko:verify` for a live
  `/ping`, `/coins/markets` and `/global` check that prints only the tier and
  host. It exits 2 when no key is configured.
- Updated `.env.example`, `README.md`, `ARCHITECTURE.md` and `PRODUCT.md` with
  the two variable names and the paid endpoint.

Local setup (never committed):

```bash
# .env.local
COINGECKO_API_KEY=<Analyst/Pro key>
COINGECKO_API_TIER=pro
```

Verification:

```text
tsc --noEmit              clean
npm test                  88/88 passed
npm run brand:check       passed
npm run build             exit 0, 65 pages
npm run test:e2e          18 passed, 1 skipped
npm run coingecko:verify  PASS: pro, ping, 8 assets, 21,071 active currencies
```

The paid Analyst endpoint was verified on 05 December 2026: `coingecko:verify`
passed `/ping`, `/coins/markets` (8 tracked assets) and `/global` (21,071 active
currencies); a production rebuild served `/api/markets` with `X-Data-Mode: live`
and `/markets`, `/markets/btc` and `/` with live CoinGecko attribution. The key
did not appear in `.next`. The key expires 31 December 2026.

## Prompt 8 - AI research and editorial intelligence - 04 December 2026

Added a server-only, source-grounded AI assistance layer on top of the existing
publishing, event and market systems. Prompt 1-7 behaviour is preserved. With no
provider configured, every surface falls back to a clearly labelled
deterministic digest or check; that fallback is never presented as AI output.

### Added

- **Provider abstraction.** `lib/ai/provider.ts` and `config.ts` support OpenAI
  and Anthropic through one server-side interface, with configurable model, base
  URL, timeout, output cap, hourly/daily request caps, cache TTL and source cap.
  A provider is selected only when a key exists; `MOSPHER_AI_PROVIDER=none`
  disables AI even with a key. Missing key/model, invalid base URL, non-HTTPS
  gateways and a key that does not match the provider prefix (unless a custom
  gateway base URL is set) fail as configuration errors. Keys never reach the
  browser, prompts or usage records.
- **Research workspace** at `/research`: question, topic, asset, depth and
  source URLs; structured findings grouped as confirmed in a supplied source,
  single-source claim, conflict, unverified, missing information and AI
  interpretation; cited source list, limitations and market context. Confirmed
  quotes are checked against fetched text; unknown source ids, unsupported
  quotes, dates and assets are dropped.
- **Safe source retrieval.** `lib/ai/sources.ts` accepts public http(s) only,
  rejects private/loopback/link-local/metadata addresses before and after
  redirects, bounds fetches, strips scripts/navigation and records unreadable
  sources as unavailable instead of inventing them.
- **Source comparison** at `POST /api/ai/compare`: grouped claims, supporting
  and disputing sources, contradictions, single-source claims, missing context
  and timestamps. Repeated wording is never treated as independent
  corroboration, and model confidence is never treated as proof.
- **Duplicate/related detection** at `POST /api/ai/duplicates`: deterministic
  headline/body similarity, entities, assets, event references and timestamps
  across the creator's own drafts and published stories. Classifies exact
  duplicate, highly similar, related development, follow-up and independent
  analysis. It never auto-rejects, always links the candidate, and never reads
  another creator's unpublished drafts.
- **Summaries, claims and risk** at `POST /api/ai/summarise`, `/claims` and
  `/risk`: extractive short/detailed summaries with takeaways, dates, entities,
  assets, developments and market relevance; factual/opinion/prediction claim
  separation with advisory assessments; sourcing, financial-promise,
  partnership, token-launch, screenshot, date, headline, urgency and
  prompt-injection indicators. Risk is separate from verification, never
  accuses, and never uses price, volume or engagement as evidence of truth.
- **Editor assistance** in `components/studio/editor-ai-panel.tsx` and
  `POST /api/ai/editor`: headline proposals, summary, readability notes,
  unsupported claims, missing citations, repetitions, tags, related events and
  assets. Proposals are shown for review/copy; nothing is applied, rewritten or
  published, and verification is untouched.
- **Event briefing** in `components/studio/event-briefing-panel.tsx` and
  `POST /api/ai/events/[id]/briefing`: chronological briefing from the recorded
  timeline and linked reporting, developments, corrections/conflicts, entities,
  assets and source gaps. Timeline and verification are read-only inputs.
- **Market context.** `marketContextFromSnapshot` reuses the existing CoinGecko
  snapshot and attaches only live figures with source and timestamp; sample data
  is labelled unusable as evidence and correlation is separated from causation.
- **Research library** at `/research/library` with owner-scoped save, rename,
  reopen, search, unsave and delete. Selected findings convert to a private
  `research` draft with `verification: unverified`, carried source links,
  detected assets and AI provenance in author notes; it enters the existing
  submission workflow and is never published automatically.
- **Usage management.** Per-user hourly/daily caps, cache TTL, provider timeout,
  output cap and source cap; cache hits do not consume quota. Provider errors
  are recorded and fall back deterministically. Token and cost figures appear
  only when returned by the provider and prices are configured.
- **Admin usage** at `/admin/ai` and `GET /api/admin/ai/usage`: request counts,
  task/account breakdown, errors, reported tokens and optional cost. Prompt
  bodies, drafts and research text are not exposed.
- **Database migration** `supabase/migrations/20261204100000_ai_research.sql`
  and matching `supabase/schema.sql`: `ai_research_sessions`,
  `ai_research_sources`, `ai_analyses`, `ai_usage` and
  `ai_research_publications`; owner/publication/event FKs, indexes, an
  updated-at trigger and RLS with no browser policies (service-role-only,
  owner-filtered reads/writes).
- **Tests.** `tests/ai-research.test.ts` covers research validation and unsafe
  URLs, provider-off and invalid configuration, source digest separation,
  contradictory comparison, duplicate classification and self-exclusion,
  extractive summaries/dates, claim extraction and contradictions,
  unsupported/opinion handling, risk indicators, prompt-injection isolation,
  document extraction, editor suggestions, event briefing chronology/
  corrections, live/sample market context, AI output grounding, JSON parsing,
  cost gating, local ownership/save/retrieve/link/delete, cache scoping,
  research-to-draft conversion and usage limits.

### Changed

- `components/studio/story-editor.tsx` embeds the editorial AI panel without
  changing save, submission or verification behaviour.
- `components/studio/event-editor.tsx` embeds the briefing panel for existing
  events only.
- `components/studio/studio-shell.tsx` adds Research, Research library and AI
  usage navigation; `/admin` gains an AI usage entry.
- `.env.example` documents every AI variable and the new migration order.
- `lib/ai/repository.ts` extracts the research-to-draft builder and usage-budget
  check into testable pure functions (`lib/ai/draft.ts`,
  `usageBudgetError`) with unchanged behaviour.

### Verification

- `node node_modules/typescript/bin/tsc --noEmit` clean.
- `npm test` 62/62 passed.
- `npm run brand:check` passed.
- `cmd /c "npm run build"` exit 0, 63 pages, including `/research`,
  `/research/library`, `/admin/ai` and all `/api/ai/*` routes.

### Mocked versus live

- All automated AI cases use deterministic analysis, controlled provider-shaped
  output and local JSON storage. No live OpenAI or Anthropic request was made
  because no credentials are configured. Live AI output must not be claimed
  until a provider key and accessible model are supplied and exercised.
- Supabase is not configured, so the AI migration, service-role writes and RLS
  have not run against a live project. CoinGecko live mode was exercised in
  earlier milestones; the AI market-context test uses controlled snapshots.

### Limitations and outstanding configuration

- No open-web search provider: research reads only user-supplied URLs plus
  matching MOSPHER publications/events and existing market services.
- Source independence cannot be established from repeated wording or domain
  count; syndication and common origin remain possible.
- AI is advisory and never changes verification or publishes.
- Local AI storage is a single-process JSON fallback under `MOSPHER_DATA_DIR`.
- Apply `20261204100000_ai_research.sql`, configure
  `MOSPHER_AI_PROVIDER`, `MOSPHER_AI_MODEL` and the matching server-side key,
  then repeat the live provider and Supabase verification.

## Prompt 7 - Monetisation, paid placements and sponsored campaigns - 03 December 2026

Extended the existing Solana payment workflow into an integrated monetisation
system. Prompt 1-6 behaviour is preserved; there is no parallel payment ledger.

### Added

- **Configurable service catalogue.** `lib/monetisation/config.ts` defines
  services with a key, name, description, purpose, enabled/mandatory flags,
  publication types, explicit SOL/USDC prices and optional placement duration.
  Feature code reads the catalogue; no price is hardcoded in a page or route.
  `lib/monetisation/validation.ts` rejects zero, negative, over-precise and
  out-of-range prices and durations.
- **Generic checkout** at `/checkout/[paymentId]`. Shows purpose, reference,
  exact amount, asset, cluster, treasury, memo instructions, expiry, status and
  verification progress. The server rebuilds the unsigned transaction from the
  stored intent; the browser cannot choose price, payer, treasury or memo.
- **Extended payment ledger.** `publication_payment_intents` and
  `publication_payments` now carry `purpose`, `campaign_id` and `service_key`;
  intent statuses add `submitted`, `confirming` and `under_review` while the
  internal settled status remains `verified` (displayed as Confirmed). Legacy
  rows default to `publication_fee`.
- **Server verification** via `POST /api/solana/payments/[id]/verify` and
  `lib/solana/verification.ts`: proves existence, success, confirmation, payer,
  treasury recipient, asset/mint, exact amount, reference memo, cluster genesis
  hash, signature uniqueness and non-expiry. A receipt is written only after all
  checks pass.
- **Sponsored campaigns.** `lib/monetisation/campaigns.ts` implements request,
  payment start, submit, editorial review, cancellation, suspension and
  automatic completion. Lifecycle: `draft`, `awaiting_payment`,
  `payment_confirmed`, `under_review`, `approved`, `active`, `rejected`,
  `completed`, `cancelled`. Approval requires a verified campaign receipt but
  remains a separate editorial decision.
- **Derived sponsorship labels.** `lib/monetisation/public.ts` maps only
  approved, currently active campaigns onto publications. **SPONSORED** and
  **PROMOTED** render on homepage, newsroom, category and article surfaces, and
  sponsored-first ordering applies to the paid surface. Expired campaigns stop
  appearing automatically at read time. The self-declared `sponsored` toggle was
  removed and validation forces `sponsored: false`.
- **Creator payments surface** at `/studio/payments`: confirmed SOL/USDC totals,
  open requests, active campaigns, campaign history, payment
  references/signatures/network/amounts with correct explorer links, campaign
  request, retry payment, submit, cancel and dispute filing. Reads are scoped to
  the signed-in creator.
- **Monetisation administration** at `/admin/monetisation`: service price and
  flag configuration, campaign approval/rejection/suspension, payment
  inspection, dispute decisions with an explicit refund state, and append-only
  audit history. Access requires the `editor` role and, when
  `MOSPHER_ADMIN_EMAILS` is set, an allowlisted email.
- **Disputes and refund architecture.** `payment_disputes` records kind, note,
  status, resolution, `refund_status` and the previous intent status. The UI
  states plainly that on-chain transfers are irreversible and that a refund is
  only recorded when the desk explicitly records one.
- **Database migration** `supabase/migrations/20261203200000_monetisation.sql`
  and a matching `supabase/schema.sql` update: `monetisation_services`,
  `sponsorship_campaigns`, `payment_disputes`, `monetisation_audit`, payment
  purpose/campaign columns, expanded status constraint, campaign/payment
  indexes, a partial unique index blocking two open placements for the same
  publication and placement, and RLS with no browser policies (service-role-only
  writes).
- **API routes:** campaign create/payment/submit/cancel and dispute create under
  `/api/monetisation`; service/campaign/payment/dispute actions under
  `/api/admin/monetisation`; checkout transaction and verify under
  `/api/solana/payments/[id]`.
- **Tests:** `tests/monetisation.test.ts` adds catalogue and service-price
  validation, placement/asset validation, campaign approval/rejection,
  active-window/expiry, derived labels and ordering, creator scoping,
  administrator restriction, and mocked SOL/USDC settlement with rejection of
  underpayment, wrong recipient, wrong asset/mint, wrong payer, wrong cluster,
  expiry and failed transactions.

### Changed

- `lib/solana/payments.ts` generalised from single-purpose publication fees to a
  purpose-aware intent service (`createIntent`, campaign payment,
  `getCheckoutSummary`, `getCheckoutTransaction`, `verifyPaymentIntent`,
  `listMyPaymentRecords`, `listAllPaymentRecords`, `paymentDisplayStatus`).
- `lib/solana/fee-gate.ts` now enforces the configurable catalogue, including
  publication-type scoping.
- `lib/solana/payment-store.ts` supports purpose/campaign persistence, legacy
  normalisation, status updates and creator/admin listings.
- `lib/publishing/auth.ts` adds `requireAdministrator` and
  `canAdministerMonetisation`.
- `lib/publishing/public.ts` and `components/site/story-card.tsx` derive
  sponsored/featured presentation from active campaigns instead of stored flags.
- `components/studio/story-editor.tsx` no longer offers a Sponsored toggle and
  points creators to `/studio/payments`; the studio navigation gains Payments
  and editor-only Monetisation entries.

### Verification

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm test                                        # 33/33 passed
npm run brand:check                             # passed
cmd /c "npm run build"                          # exit 0, 54 static pages
```

- `next build` includes `/checkout/[paymentId]`, `/studio/payments`,
  `/admin/monetisation` and all monetisation API routes.
- The existing `@next/swc-win32-x64-msvc` warning remains an environment
  artefact; the build completes via WASM.

### Not live yet

- No real SOL or USDC campaign payment settled in this environment. The devnet
  faucet is unavailable (`410 Gone` / GitHub sign-in required); verification is
  proven against controlled RPC fixtures.
- Supabase is not configured here, so the migration, service-role writes and RLS
  have not run against a live project.
- Refund execution is not implemented; only the review/refund state is recorded.
  Manual review never fabricates a receipt or reverses a transfer.
- Local monetisation data uses single-process JSON files under
  `MOSPHER_DATA_DIR` as a development fallback.

## Prompt 6 - Creator Studio - 03 December 2026

Extended the existing publishing system into a real Creator Studio. No working
Prompt 5 event or Solana behaviour was replaced.

### Added

- **Studio dashboard with real data.** `/studio` now reads the creator's own
  publications, events and recorded views. The demo traffic and payout arrays
  were removed; empty and `tracking: unavailable` states are explicit.
- **Publication management.** `/studio/publications` adds search, category and
  status filters, sorting, preview, edit, draft/rejected deletion and archiving.
  Published records are archived rather than deleted.
- **Creator analytics.** `/studio/analytics` shows measured views, unique daily
  readers, views per publication, most-read, publishing frequency, categories
  and event contributions.
- **Editorial review.** `/studio/review` and `/studio/review/[id]` provide an
  editor-only queue with approve, reject and request-changes decisions, dated
  feedback and a self-review block. Submission is `POST
  /api/studio/articles/[id]/submit`; decisions are `POST
  /api/studio/articles/[id]/review`.
- **Public creator profiles.** `/creators/[username]` renders bio, avatar or
  initials, self-declared expertise, location, join date, safe external links
  and published work. `/creators` is now a searchable, expertise-filterable
  directory while keeping the programme terms. Article and event bylines link
  to profiles.
- **Privacy-conscious view tracking.** `POST /api/publications/[slug]/view`
  records one row per publication, salted daily reader hash and UTC day; raw IP
  and user agent are never stored and automated agents are ignored. Published
  article pages mount a small beacon component.
- **Publication metadata.** Publication type (breaking news, news report,
  analysis, opinion, research, historical report), tags, featured image, SEO
  title/description and private author notes in the existing editor, plus
  debounced and manual autosave with Saving/Saved/Failed/Unsaved states, a
  last-saved time and an unsaved-change warning.
- **Revision and review persistence.** Published edits append immutable
  snapshots; decisions are append-only. Corrections and retractions remain
  append-only.
- **Migration `20261203150000_creator_studio.sql`.** Profile fields, publication
  metadata, new statuses, revisions, reviews, views, indexes and RLS; mirrored
  in `supabase/schema.sql`.
- **Creator Studio test suite.** `tests/creator-studio.test.ts` covers profile
  validation, publication metadata, ownership, review, self-review denial,
  revision history, draft deletion isolation, public projections and view
  dedupe.

### Changed

- `ArticleStatus` is `draft | pending_review | published | rejected | archived |
  removed`; `rejected` and `archived` are added to the existing enum rather than
  creating a second status system.
- Studio navigation now exposes Publications, Analytics, Review queue (editors)
  and Profile instead of dead anchor links.
- The profile form accepts expertise, location, avatar and public links, with
  validation and a link to the public profile.
- The editor reuses the existing `story-editor.tsx`; it was extended, not
  duplicated.

### Fixed

- Local creator lookup now returns a profile consistently with the Supabase
  adapter, so the public profile route works on both backends.
- Local username uniqueness is case-insensitive.
- Public creator projections never include the account email or auth data.

### Verification

- `tsc --noEmit`: clean.
- `brand:check`: passed.
- `npm test`: 23/23 passed.
- `next build`: exit 0, 54 static pages; new studio, creator and view routes
  present.
- Production smoke test: `/creators` 200, `/creators/adanwosu` 200, published
  fixture article 200, `/events` 200, `/studio` → login 307, view beacon 204.
- Supabase runtime and real devnet settlement remain unverified pending
  credentials/funds; see `DEVELOPMENT_STATUS.md`.


## Prompt 5 audit and hardening — 03 December 2026

Audit of the event intelligence system, the Supabase event adapter/migration and
the Solana payment path. Fixes are code-level; no working feature was rebuilt.

### Added

- **Committed test suite.** `npm test` runs 19 Node tests with native TypeScript
  stripping and a small `@/` alias loader (no new runtime dependency):
  event validation, local event persistence/ownership/timeline/token rules,
  Solana payment verification, local payment settlement/recovery/replay, fee and
  cluster configuration, and Supabase event/schema contracts.
- **`lib/solana/verification.ts`.** The pure landed-transaction verifier is now
  separate from auth, database and Next.js code so it can be exercised against
  captured RPC fixtures without writing a receipt.
- **Cluster identity checks.** `getGenesisHash`, `expectedGenesisHash` and
  `assertGenesisHash` prove that a custom `SOLANA_RPC_URL` belongs to the
  configured `SOLANA_CLUSTER` before an intent is built or verified.
- **Payment receipt recovery.** A verified intent whose receipt insert failed
  can be healed for the same signature instead of forcing a second payment,
  locally and in Supabase.

### Fixed

- Event discovery highlight labels no longer drift when the same event wins two
  slots; the label now travels with the event.
- The Supabase event adapter enforces the same eight-token cap as the local
  store.
- Supabase public event reads now raise a labelled error instead of silently
  returning an empty list when the migration or table is missing.
- Unknown event asset symbols now raise a `CONFIGURATION` error instead of
  creating a partial asset list.
- Solana testnet no longer reuses the devnet USDC mint; USDC stays disabled
  until `SOLANA_USDC_MINT` is set, while SOL fees remain available with only a
  treasury.
- `SOLANA_FEE_SOL` / `SOLANA_FEE_USDC` are validated as positive exact decimals
  within the asset precision; invalid values fall back with a warning.
- The fee panel disables the USDC option when its mint is not configured instead
  of offering a payment that cannot be built.

### Verified

- **A. Fully implemented and locally tested:** event validation and local
  persistence; ownership and append-only timeline; corrected-requires-correction;
  eight-token cap; public event routes; Supabase row mapping and migration/schema
  contracts; SOL/USDC payment acceptance and every rejection path; local payment
  settlement, replay, receipt recovery and ownership; cluster genesis mapping;
  fee parsing.
- The devnet, testnet and mainnet genesis-hash constants were confirmed against
  the live public RPC endpoints (`getGenesisHash` matched exactly); no real
  payment was sent.
- **B. Mocks/simulation only:** Supabase adapter runtime (synthetic rows, no
  live Postgres), migrations as source contracts, payment verification against
  constructed `ParsedTransaction` fixtures, and the local JSON stores as a
  single-process fallback.
- `tsc --noEmit`, `brand:check`, `next build` (55 pages) and `npm test` (19/19)
  pass; `/events` returns 200 with correct highlight labels after the audit.
- **C. Awaiting Supabase credentials:** `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; apply the three
  migrations in order, then verify RLS, the `events_created_by_fkey` embed,
  event CRUD/timeline/asset/token links and payment settlement.
- **D. Awaiting real devnet funds:** the public faucet is closed and the official
  faucet needs GitHub. Fund a devnet keypair, then run intent → sign → verify →
  publish for SOL and USDC, confirm the replay `409` and receipt recovery.
  Mainnet remains an explicit, unverified choice.

## Event Intelligence System — 03 December 2026

Persisted editorial events that connect reporting, sources, tracked assets and
Solana tokens on a dated, append-only record.

### Added

- **`lib/events/` module.** Typed event domain, five-state event verification
  (unverified, under review, verified, disputed, corrected), lifecycle state
  (ongoing, completed), input and timeline validation, an append-only local
  store (`MOSPHER_DATA_DIR/events.json`), a Supabase adapter, a repository façade
  and public reads that merge persisted events with the fixture archive.
- **Public event pages.** `/events/[slug]` renders the overview, dated timeline
  (original, follow-up, correction, update), linked reporting, deduplicated
  source trail, tracked assets, associated SPL tokens with DexScreener context,
  verification/state panels, JSON-LD and a correction contact.
- **Discovery.** `/events` is now a filterable, searchable tracker with recent,
  ongoing and priority highlights, desk/state/verification filters, sorting and
  empty states. Homepage, navigation, topic, market, wire and article links now
  point at `/events/[slug]`.
- **Event studio.** `/studio/events` lists the creator's records; `/studio/events/new`
  and `/studio/events/[id]` provide an event editor with a readiness checklist,
  related-publication picker, asset selection, token association and append-only
  timeline entry form.
- **Event APIs.** `/api/studio/events` (list/create), `/api/studio/events/[id]`
  (get/update), `/api/studio/events/[id]/timeline` (append) and
  `/api/studio/events/[id]/tokens` (attach/detach server-verified mints).
- **Database migration.** `supabase/migrations/20261203120000_event_intelligence.sql`
  upgrades the legacy events table with slug, description, category, state,
  verification, dates and related slugs; adds `event_timeline`, `event_assets`
  and `event_tokens`; and enforces public reads with creator-only writes and an
  append-only timeline. `supabase/schema.sql` is updated to match.

### Changed

- **Event verification is independent of markets.** Price, volume and token
  activity never change an event's verification state.
- **The story editor links events through a select** populated from the event
  repository instead of a free-text slug field.
- **Fixture events are adapted into the persisted shape**, so the tracker,
  detail page, homepage, studio and search all read one model. Persisted events
  win on slug collision; fixtures remain read-only and labelled as archive.

### Verified

- `tsc --noEmit`, `npm run brand:check` and `next build` pass with the new
  routes.
- Production-build HTTP flow: signup → create event → public page → studio list
  → reject `corrected` without a correction entry (422) → append dated
  correction (201, state `corrected`) → public page shows the correction. The
  record persists in `events.json` and appears on `/events` and the homepage.

## Solana integration — 03 December 2026

Wallet proof, existing SPL token association, DEX discovery and server-verified
SOL/USDC publication fees. Pump.fun is prepared but deliberately unavailable.

### Added

- **`lib/solana/` module.** Config and fee schedule, base58/canonical address
  validation, a small JSON-RPC client, SPL mint resolution (Token and Token-2022)
  with Metaplex metadata, DexScreener market discovery, wallet challenges,
  transaction building, payment verification, the fee gate and the Pump.fun
  capability record.
- **Wallet linking with a signature.** `/api/solana/wallet/challenge` issues an
  account-bound, wallet-bound message in an HMAC-signed httpOnly cookie;
  `/api/solana/wallet/link` verifies the Ed25519 signature (Node `crypto`) before
  saving the address. Unauthenticated requests are rejected, wrong signatures are
  rejected, and a wallet can belong to only one account.
- **Existing SPL token association.** `/api/solana/tokens/[mint]` resolves the
  mint and public DEX markets; `/api/studio/articles/[id]/tokens` attaches or
  detaches a server-verified mint. Metadata and decimals are never accepted from
  the client.
- **Publication fees on Solana.** `/api/solana/payments` creates a server-owned
  intent and unsigned SOL or USDC transaction with a unique memo reference;
  `/api/solana/payments/[id]/verify` re-reads the landed transaction and verifies
  the fee payer, treasury delta, memo, cluster, confirmation window and signature
  uniqueness before recording a receipt. The publish gate returns 402 when
  `SOLANA_PUBLICATION_FEE_REQUIRED=true` and no verified receipt exists.
- **Pump.fun preparation only.** `/api/solana/pumpfun/status` reports
  `available: false`; `/api/solana/pumpfun/launch` returns 501
  `NOT_IMPLEMENTED`. The studio shows the required settings and a disabled control.
- **Studio and public UI.** Wallet link/unlink panel on `/studio/profile`; fee
  panel, token association and Pump.fun panel in `/studio/new`; server-verified
  token metadata on `/news/[slug]`.
- **Database migration.** `supabase/migrations/20261203090000_solana_integration.sql`
  adds wallet columns and a unique wallet index, token metadata columns,
  publication-token read policies, and service-role-only payment-intent and
  payment-receipt tables. `supabase/schema.sql` is updated to match.
- **Configuration.** `.env.example` documents `SOLANA_CLUSTER`,
  `SOLANA_RPC_URL`, `SOLANA_TREASURY_ADDRESS`, `SOLANA_USDC_MINT`,
  `SOLANA_FEE_SOL`, `SOLANA_FEE_USDC`, `SOLANA_PUBLICATION_FEE_REQUIRED`,
  `SOLANA_WALLET_SECRET`, the Pump.fun placeholders and the now-required
  `SUPABASE_SERVICE_ROLE_KEY` for verified server-side writes.

### Changed

- **Wallet fields are server-derived.** Supabase wallet writes use the service
  role after signature verification; update grants on the wallet columns are
  revoked from browser roles, so a session cannot set them directly.
- **Publication fees are distinct from payouts and billing.** The studio now
  separates an on-chain publication fee from the still-illustrative payout and
  subscription surfaces.
- **Runtime dependencies** add `@solana/web3.js` and `@solana/spl-token`.

### Hardened

- **No client-trusted payment.** The browser receives only a signature request;
  the server owns the amount, treasury, memo and reference and re-reads the chain.
  Underpayment, wrong payer, missing memo, failed transactions, stale
  transactions, missing treasury entries and replayed signatures are rejected.
- **Canonical mint validation.** Addresses must round-trip as canonical base58;
  the account owner must be the Token or Token-2022 program; metadata is decoded
  defensively and falls back to `mint-only`.
- **Honest capability states.** DexScreener devnet coverage is labelled
  mainnet-only, token association is described as context rather than
  endorsement, and Pump.fun cannot report success.

### Verified / limitations

- 26/27 Solana HTTP checks passed on a production build; the only failure was the
  devnet airdrop (public faucet closed, official faucet requires GitHub).
- 14/14 payment-verifier fixture checks passed for acceptance and every rejection
  path.
- `tsc --noEmit`, brand check and `next build` pass (55 static pages).
- A real devnet payment, the Supabase runtime path, WalletConnect/mobile wallets
  and Pump.fun remain unverified; each limitation is documented in
  `DEVELOPMENT_STATUS.md`.

## Publishing system — 02 December 2026

Creator authentication, database-backed publications and the editorial
verification record.

### Added

- **Real creator accounts.** `/api/auth/signup`, `/login`, `/logout` and
  `/session` with server-side sessions, validation and friendly field errors.
  Supabase Auth is used when its public env vars are configured; otherwise a
  clearly labelled local file store keeps the workflow testable.
- **Publishing repository.** `lib/publishing/*` contains the shared types,
  validation, Supabase adapter, local adapter, auth helpers and public story
  mapping. Drafts, structured sources, linked assets, corrections, retractions
  and publication state all persist.
- **Creator Studio.** `/studio` now lists the signed-in creator's real stories
  with counts, verification state and freshness. `/studio/new` creates and edits
  persisted drafts with structured source rows, asset toggles, reader preview
  and a publish gate. `/studio/profile` edits the public byline.
- **Database-backed public pages.** `/news`, `/news/[slug]`, the homepage
  lead/latest rail, topic desks, RSS and sitemap read published stories from the
  repository and merge them with the fixture archive. New publications appear
  immediately; drafts never do.
- **Supabase model and RLS.**
  `supabase/migrations/20261202090000_publishing_system.sql` adds the
  five-state publication verification enum, profile bootstrap trigger,
  publications, structured sources, assets, publication-assets, corrections,
  retraction fields, indexes, updated-at triggers and row-level security.
  `supabase/schema.sql` is the consolidated fresh-install schema.
- **Published record behaviour.** Corrections append dated entries and set the
  story to `corrected`; retraction stores a public reason and sets `retracted`.
  Neither deletes the URL or the original record.

### Changed

- **Auth and publishing are no longer previews.** The forms create real
  sessions, the editor writes to the repository instead of `localStorage`, and
  Publish performs the real state transition after checking sources and assets.
- **Studio identity and backend state.** The demo “Ada Nwosu” shell is replaced
  by the signed-in profile; the sidebar states whether Supabase or the local
  development store is active.
- **Verification count** in the auth shell now reads five states, matching
  `lib/types.ts`, the standards page and the database enum.
- **Runtime dependencies** now include `@supabase/supabase-js` and
  `@supabase/ssr`, the only additions in this pass.

### Hardened

- **Authority is server-side.** API routes resolve the session themselves and
  ownership is checked in the repository; the client never supplies an author
  id. Anonymous writes return 401 and cross-user writes return 403.
- **Passwords and sessions.** The local fallback uses scrypt with per-user salts;
  session tokens are random 256-bit values stored only as SHA-256 hashes in an
  httpOnly, same-site cookie. No plaintext password is written.
- **Publication gate.** Two structured sources and at least one linked asset are
  required before publication. Corrected and retracted states require their
  supporting record. Invalid URLs and unknown asset symbols are rejected.
- **Correction log is append-only.** There is no update or delete policy for
  corrections in Postgres, and the local adapter only appends.
- **Public reads are scoped.** Supabase anon reads are limited by RLS to
  `published` publications and their sources/assets/corrections.

### Verified

- `tsc --noEmit`, `brand:check` and `next build` all pass.
- 43/43 publishing checks on a production build against a temporary local store:
  signup/login/logout, anonymous redirect, validation, draft create/edit,
  publish, public render with linked sources, wire/homepage/RSS presence,
  correction, retraction, profile update, duplicate email, wrong password,
  publish gates, correction/retraction-before-publication, invalid source URL,
  anonymous denial and cross-user denial.
- Local store inspection confirmed hashed passwords and session tokens, and
  persistence across a server restart.
- The Supabase adapter and migration are typechecked but **not** executed here:
  no Supabase project or env file exists in this workspace.
- `npm audit` reports 2 advisories (1 high, 1 moderate) in Next 15.5.29 and its
  bundled PostCSS; both are only fixed by the breaking Next 16 upgrade, so the
  upgrade is left as planned work rather than forced here.

## Milestone 2 — 02 December 2026

Light editorial system and a full intelligence homepage.

### Added

- **Newsreader display face.** Self-hosted variable normal + italic wired as
  `--font-display`; serif headlines against Instrument Sans UI and JetBrains
  Mono data.
- **Light editorial surface.** Warm ink/paper tokens, cobalt signal, dark
  `.surface-dark` panels reserved for market intelligence.
- **10-desk navigation.** Latest, Markets, Bitcoin, Ethereum, Solana, DeFi,
  Technology, Regulation, Analysis and Events, with active states and a mobile
  drawer.
- **New homepage.** Utility bar, ticker, asymmetric lead hero, latest rail,
  most-read, event watch, desk cards, dark market-intelligence panel, event
  intelligence, token discovery, creator spotlight, standards ladder and
  newsletter.
- **Topic desks.** `/topic/[slug]` for seven beats, included in the sitemap.
- **Market intelligence.** Global cap, volume, BTC/ETH dominance, Alternative.me
  Fear & Greed, leaders and gainers/losers.
- **Token discovery.** Desk-curated Solana watchlist from DexScreener with
  contract attribution, coverage links and a clearly labelled fixture fallback.
- **Creator discovery.** Profiles with beat, source counts and verification
  rate, explicitly independent of token popularity.
- **Correction history and retraction notices** rendered on articles.

### Changed

- **Verification model expanded to five states:** Unverified, Verified,
  Disputed, Corrected and Retracted, with copy, badges, standards ladder and the
  studio editor migrated.
- **CoinGecko is keyless by default.** Public endpoints, optional demo key,
  30–60 s cache, `/global` aggregates; the market page now distinguishes global
  from tracked figures.
- **Ticker and market tables** label live versus sample data and name their
  source.
- **Creator and pricing copy** no longer claims live on-chain payouts; plans mark
  them as planned and the studio states that no payment has settled.
- **Typography and colour audit** replaced remaining legacy palette values and
  fixed contrast, heading order and table-header accessibility on the homepage.
- **Metadata** for the homepage no longer repeats the site name.

### Refined

- **Masthead and navigation.** The header compacts on scroll, the ten desks are
  distributed across the full measure from tablet up, and Publish is a dark
  primary action so cobalt remains an accent rather than a flood.
- **Print-style story art.** Deterministic SVG visuals were redrawn with denser
  strokes, registration marks and figure labels, and all five variants gained
  contrast.
- **Homepage hierarchy.** Section indexes (`/01`–`/06`), a larger lead headline,
  bigger market-cap and token figures, a breadth bar, card bylines, verification
  badges and cleaner event footers.
- **Ticker.** Separated cells, larger monospaced type, a “24h” label and a
  bordered live/sample badge; the edge masks were widened so scrolling values
  fade rather than snap.
- **Section and inner-page headings.** Shared eyebrow, index and display type
  were rebalanced for a print-publication rhythm.

### Hardened

- **Market snapshot validation.** CoinGecko responses are narrowed and checked;
  a partial board falls back as a whole with a reason instead of mixing live and
  sample prices under one badge.
- **Rich asset data.** `/markets/[symbol]` now shows market rank, circulating
  supply, 24h range, all-time high, distance from ATH and the provider’s
  `last_updated` timestamp; the market table shows rank beside each symbol.
- **Fallback transparency.** Rate-limit, upstream, unreachable and partial-board
  failures each render a specific notice in the panel, table and asset page.
- **Route states.** `/markets` and `/markets/[symbol]` gained loading skeletons
  and an error boundary that shows no prices rather than stale ones.
- **Attribution and freshness.** `/api/markets` returns attribution and an
  `X-Data-Mode` header, the ticker shows the last update time, and the footer
  links CoinGecko, DexScreener and Alternative.me.

### Removed

- Instrument Serif in favour of Newsreader.
- Dark-only terminal palette as the primary identity.

## Milestone 1 — 02 December 2026

Frontend and homepage for MOSPHER, built from the starter repository.

### Added

- **Brand system.** Tokens, dark-only palette, self-hosted Instrument Serif /
  Instrument Sans / JetBrains Mono, logo mark, favicon, motion with
  reduced-motion support.
- **Content layer.** Typed stories, events, assets, plans and site config; format
  helpers; verification metadata; static search index.
- **Homepage.** Hero instrument, the wire, market snapshot, signal chain, event
  tracker, creator studio, standards, membership and FAQ.
- **Editorial routes.** `/news`, `/news/[slug]`, `/events`, `/about`,
  `/standards`, `/contact`.
- **Market routes.** `/markets`, `/markets/[symbol]` with hand-built SVG charts
  and a visible live/sample data mode.
- **Commercial routes.** `/creators`, `/pricing`.
- **Creator Studio.** `/studio` dashboard and `/studio/new` editor with publish
  checklist, preview, source rows, asset toggles and debounced local autosave.
- **Auth shell.** `/login`, `/signup` with validation and an honest preview state.
- **Legal placeholders.** `/legal/terms`, `/legal/privacy`.
- **Discovery.** `sitemap.xml`, `robots.txt`, `/rss.xml`, per-page metadata,
  article JSON-LD, custom 404.
- **Guards and docs.** `scripts/check-brand.mjs`, `scripts/fetch-fonts.mjs`,
  `PRODUCT.md`, `ARCHITECTURE.md`, `DEVELOPMENT_STATUS.md`.

### Changed

- `/api/markets` now returns `{ assets, mode, source, updatedAt, notice? }`
  instead of `{ data, source, updatedAt }`, so the client can distinguish live
  from sample data.
- Supabase schema rebranded; verification enum aligned to
  `confirmed | developing | unverified | disputed`; added a `corrections` table.

### Removed

- All legacy starter branding, routes and sample content.
- `app/page.tsx` in favour of the marketing route group.
