# MOSPHER

**Intelligence moves markets.** MOSPHER is a Solana-powered social publishing platform and creator economy connecting journalism, market intelligence, token discovery and optional creator token launches.

MOSPHER connects independent reporting to the assets, events and on-chain records behind it. A story is not an isolated article: it carries a verification state, a source trail and links to the market context it describes.

This repository contains the complete frontend, light editorial system and intelligence homepage, rebranded from the original starter identity.

---

## What is in this build

- **A full editorial frontend** — homepage, the wire, article pages, markets, asset detail pages, event tracker, creator programme, membership, about, standards, contact and legal pages.
- **Creator Studio** — authenticated creator accounts, a persisted draft editor with structured sources, asset linking, a publish checklist and reader preview, plus dated corrections, retraction and byline editing. Supabase Auth/Postgres when configured; a clearly labelled local file store otherwise.
- **Optional creator tokens** — creators can associate an existing SPL token mint with a publication, or use the Creator Studio's Meteora Dynamic Bonding Curve (DBC) workspace for an optional Devnet launch when its on-chain configuration and operator gates pass. Publishing never requires a token.
- **A real design system** — self-hosted type, tokens, components, motion and responsive layouts, built for the brand rather than borrowed from a template.
- **Server-side market data** - CoinGecko through `/api/markets` (keyless, Demo or paid Analyst/Pro), cached for 30-60 seconds, with global aggregates, Alternative.me sentiment, real category narratives (`/coins/categories`), trending (`/search/trending`), a rules-based recap labelled "not AI" and a desk-curated DexScreener watchlist. Every source and live/sample state is labelled; missing categories render as unavailable rather than sample values.
- **Search** — a keyboard-first command palette (`⌘K` / `/`) across stories, events, assets and pages.
- **SEO and syndication** — per-page metadata, JSON-LD for articles, sitemap, robots and a working RSS feed.

MOSPHER connects tokens to identifiable creators, published reporting and
reader communities. That context supports discovery and accountability; it does
not make a token an endorsement, a claim on publication revenue or a guarantee
of access, price or returns. CoinGecko remains the market-data provider, while
DexScreener supplies Solana pair discovery and the curated token watchlist.
Meteora DBC is optional launch infrastructure, not a replacement for either
market-data source.

## Quick start

```bash
# Node 20.9+ is required
npm install

# Optional: copy the environment file and add your keys
cp .env.example .env.local

npm run dev
```

Open <http://localhost:3000>.

Without `COINGECKO_API_KEY` the public CoinGecko endpoints are still used. A paid Analyst/Pro key also needs `COINGECKO_API_TIER=pro` so the server calls `https://pro-api.coingecko.com/api/v3` with `x-cg-pro-api-key`. If CoinGecko is unreachable, market surfaces render illustrative values and mark them **Sample**; they are never presented as live prices. Sentiment and token discovery fall back to explicit “unreachable” or “fixture” labels.

## Environment

| Variable | Purpose | Required |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Server-side CoinGecko key (Demo or paid Analyst/Pro) for live prices | No |
| `COINGECKO_API_TIER` | `demo` (default) or `pro`/`paid`/`analyst`; selects the CoinGecko host and auth header | No |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for metadata, sitemap and RSS | No (defaults to `https://mospher.news`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL; enables Supabase Auth and Postgres publishing | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key; used with RLS (accepts `sb_publishable_...`) | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase secret key; required for verified wallet links, token metadata and payments when Supabase is enabled (accepts `sb_secret_...`) | With Supabase |
| `SUPABASE_DB_URL` | Server-only Postgres URI (session pooler `5432` or direct) used by `supabase db push` to apply migrations | For migrations |
| `MOSPHER_DATA_DIR` | Directory for the local development publishing and Solana payment stores | No (defaults to `.data/`) |
| `SOLANA_CLUSTER` | `devnet` (default), `testnet` or `mainnet-beta` | No |
| `SOLANA_RPC_URL` | RPC endpoint; defaults to the public endpoint for the cluster | No (strongly recommended for mainnet) |
| `SOLANA_TREASURY_ADDRESS` | Base58 treasury address that receives publication fees | For fees |
| `SOLANA_USDC_MINT` | USDC mint; defaults to Circle's devnet or mainnet mint | No |
| `SOLANA_FEE_SOL` / `SOLANA_FEE_USDC` | Server-fixed publication fees (defaults 0.01 SOL / 5 USDC) | No |
| `SOLANA_PUBLICATION_FEE_REQUIRED` | Require a server-verified payment before publishing (`true`/`false`) | No (defaults `false`) |
| `SOLANA_WALLET_SECRET` | HMAC secret for signed wallet-link challenges | Production |
| `MOSPHER_EDITOR_EMAILS` | Local-only allowlist that promotes matching accounts to editor | Local dev |
| `MOSPHER_ADMIN_EMAILS` | Local-only allowlist for the monetisation and AI admin desk | Local dev |
| `MOSPHER_EDITORIAL_REVIEW_REQUIRED` | Require editorial review before a submission can publish | No (defaults `false`) |
| `MOSPHER_VIEW_SALT` | Server-side salt for anonymous view-dedupe hashes | Production |
| `MOSPHER_AI_PROVIDER` | `openai`, `anthropic` or `none`; omitted means auto-detect from a key | No |
| `MOSPHER_AI_MODEL` | Model your provider account can access; MOSPHER does not guess one | With AI |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Server-side AI key for the selected provider | With AI |
| `MOSPHER_AI_BASE_URL` | Optional HTTPS-compatible gateway; localhost allowed for local gateways | No |
| `SOLANA_DBC_CONFIG_ADDRESS` | Meteora DBC PoolConfig address used for status, launch policy, pool reads and fee claims | For DBC |
| `SOLANA_DBC_ENABLE_CREATE` | Operator switch for DBC pool creation; a valid on-chain config and Devnet are also required | For DBC launches |
| `SOLANA_DBC_VERIFIED` | Operator-recorded end-to-end launch/claim verification flag; the value alone does not prove verification | Optional; keep `false` until verified |
| `SOLANA_DBC_MIN_CREATOR_FEE_PERCENT` | Minimum creator trading-fee share accepted by launch policy (default 50) | No |
| `DBC_FEE_CLAIMER` | Public address expected to claim the DBC partner share from the on-chain config | For DBC config |
| `DBC_LEFTOVER_RECEIVER` | Public address configured to receive leftover quote tokens | For DBC config |
| `DBC_ALLOW_TREASURY_AS_CLAIMER` | Explicitly permits reusing the publication-fee treasury as DBC fee claimer | No; only if intentional |
| `DBC_OPERATOR_KEYPAIR` | Optional path for the local DBC config CLI; the wallet-signed Studio setup does not need it | Local CLI only; never deploy a keypair |

The complete list, including AI limits and the optional Playwright Supabase
variables, is in [`.env.example`](./.env.example). Only `NEXT_PUBLIC_*` values
are exposed to the browser; never prefix a service-role, AI, CoinGecko or wallet
secret with `NEXT_PUBLIC_`.
DBC addresses are public chain addresses, not private keys. A configured
PoolConfig or environment flag is not proof that a funded launch succeeded.

Without the two public Supabase values, signup/login and publishing use a local
file store on a writable development machine and the studio labels it **Local
dev**. On a serverless host with a read-only filesystem, those writes return a
configuration error until Supabase is configured. Apply the eleven migrations in
`supabase/migrations` in order (listed in `.env.example`) before pointing at a
Supabase project. Set `SOLANA_TREASURY_ADDRESS` and
`SOLANA_PUBLICATION_FEE_REQUIRED=true` only after a devnet payment has been
verified end to end.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint with Next core-web-vitals, TypeScript and promise-safety rules |
| `npm run brand:check` | Fails if the legacy starter identity appears in shipped source |
| `npm run coingecko:verify` | Live `/ping`, `/coins/markets` and `/global` check using the configured key; exits 2 when no key is set |
| `npm run ai:verify` | One real provider request when AI is configured; exits 2 with the deterministic fallback |
| `npm test` | Unit and contract suites (105 tests) |
| `npm run test:e2e` | Build with Supabase env cleared, then run the isolated Playwright suite |
| `npm run test:e2e:local` | Build isolated, then run the local browser specs, including the wallet suite |
| `npm run test:e2e:browsers` | Build isolated, then run the Chromium/Firefox/WebKit matrix at 320–1440 px |
| `npm run supabase:verify` | Check the live Supabase schema and RLS contracts; exits 2 without credentials |
| `npm run solana:verify` | Read-only devnet readiness: treasury validity, genesis match and USDC mint decimals |
| `GET /api/health` | Non-secret Supabase config summary and missing-table report (app must be running) |
| `GET /api/solana/readiness` | Read-only Solana readiness; never returns the RPC URL or a key |
| `npm run verify` | Brand check + lint + typecheck + unit tests + production build |

## Deploy on Vercel

MOSPHER is a standard Next.js 15 App Router application. Vercel detects the
framework automatically; no `vercel.json` or custom server is required.

- **Install:** `npm ci`
- **Build:** `npm run build`
- **Start (self-hosted):** `npm start`
- **Node:** 20.9 or newer (declared in `engines`)

Set the environment variables in the Vercel project settings, not in a committed
file. At minimum set `NEXT_PUBLIC_SITE_URL` to the production origin. Add the
Supabase, Solana, AI and CoinGecko values you actually intend to use; the public
site still renders with labelled sample or fixture data when they are absent.

**Supabase is required for the studio and payments on Vercel.** Serverless
runtime storage is read-only and does not persist between invocations, so the
local JSON fallback is for development only. Without Supabase the public site
works, but signup, publishing and payment writes return a configuration error
asking you to configure Supabase. Apply all eleven migrations in order before
enabling the studio.

**Payments:** a **Connect wallet** entry sits in the public header (desktop and
mobile), the Studio header and `/studio/payouts`; public reading never requires
a wallet. Wallets are discovered automatically: injected Phantom, Solflare and
Backpack plus any installed Solana Wallet Standard wallet. Connection, account
changes, network mismatches and mobile wallet hand-off are handled in the UI, and
MOSPHER never asks for a seed phrase or private key. The server builds the
transaction, the wallet approves it, and the server independently re-reads the
landed transaction before writing a receipt. Keep `SOLANA_CLUSTER=devnet` and
`SOLANA_PUBLICATION_FEE_REQUIRED=false` until a funded devnet payment has been
verified end to end. `SOLANA_TREASURY_ADDRESS` is required for any payment;
`npm run solana:verify` reports readiness without printing a secret. Mainnet is a
deliberate, separately approved step.

**Payouts:** `/studio/payouts` links and verifies a payout wallet with the same
signed challenge used by the profile page. It states plainly that payout
execution and an earnings ledger do not exist, shows no invented balance, and
never treats a publication fee as creator earnings. No payout runs
automatically.

**Meteora DBC:** `/studio/tokens` contains the optional DBC configuration,
launch, pool and fee-claim workspace. Pool creation builds an unsigned
transaction, checks policy and runs a read-only simulation, then waits for the
connected wallet to approve and sign. MOSPHER does not hold the creator's key.
The on-chain PoolConfig controls the creator trading-fee share and partner
fee-claimer address. Separate creator and partner claims are built as unsigned
transactions and require the corresponding wallet. The dashboard reads pool
and fee state from the DBC program; MOSPHER has no automated payout ledger. This
integration is Devnet-only. No production/mainnet launch or successful funded
launch is claimed, and completed Devnet curves require manual migration.

**AI and CoinGecko are optional.** Missing credentials produce deterministic
editorial fallbacks and labelled sample market data, never fabricated live
values.

## Routes

| Route | Description |
| --- | --- |
| `/` | Homepage: lead story, latest rail, dark market intelligence, events, token discovery, creators, standards |
| `/news` | Filterable story archive |
| `/news/[slug]` | Article with source trail, verification state, linked assets and event |
| `/discover` | Discovery centre: trending reporting, events, movers, tokens, creators and editorial picks |
| `/search` | Shareable, filterable search results (noindex) |
| `/markets` | Full market snapshot, movers, coverage index, real CoinGecko narrative board (AI, DePIN, Payments, RWA, DeFi, Gaming), trending, rules-based recap and the Solana watchlist (`#tokens`) |
| `/markets/[symbol]` | Asset page: chart, stats, linked reporting and events (lowercase canonical) |
| `/topic/[slug]` | Seven desk pages: Bitcoin, Ethereum, Solana, DeFi, Technology, Regulation, Analysis |
| `/events` | Dated event tracker |
| `/events/[slug]` | Event record with timeline, source trail and linked reporting |
| `/creators` | Creator programme |
| `/pricing` | Membership plans and comparison |
| `/about` | Why MOSPHER exists, the desk, roadmap |
| `/standards` | Verification, independence, corrections, AI and privacy policy |
| `/contact` | Desk contact form (hands off to email) |
| `/login`, `/signup` | Real signup/login/logout |
| `/studio` | Creator Studio dashboard for the signed-in creator |
| `/studio/new` | Persisted story editor with sources, assets, preview and publish gate |
| `/studio/profile` | Public byline and profile settings |
| `/studio/tokens` | Optional SPL token association, Meteora DBC configuration, Devnet launch workspace and on-chain pool/fee views |
| `/studio/review` | Editorial review queue for editors |
| `/studio/payments` | Creator payment ledger and checkout hand-off |
| `/studio/payouts` | Payout wallet link/verify; states that payout execution is not enabled |
| `/checkout/[paymentId]` | Server-verified SOL/USDC payment page |
| `/admin/monetisation`, `/admin/ai` | Restricted campaign and AI usage administration |
| `/legal/terms`, `/legal/privacy` | Legal placeholders |
| `/rss.xml`, `/sitemap.xml`, `/robots.txt` | Syndication and discovery |

## Project structure

```
app/
  (marketing)/      Public site, shared header/footer and market ticker
  (auth)/           Sign-in and sign-up shell
  studio/           Creator Studio app shell
  api/markets/      Server-side market snapshot
components/
  brand/ ui/ site/ home/ markets/ news/ studio/ solana/ auth/
lib/
  content/          Typed editorial content, topic desks and creator profiles
  publishing/       Shared types, validation, Supabase adapter, local store, auth and public mapping
  solana/           Chain config, mint/metadata, CoinGecko and DexScreener discovery, wallet proof, publication fees and Meteora DBC
  markets.ts        Snapshot builder: live CoinGecko or labelled sample
  sentiment.ts      Alternative.me Fear & Greed, server-side
  dexscreener.ts    Curated Solana token watchlist, server-side
  types.ts          Shared domain types
supabase/
  schema.sql        Consolidated fresh-install schema
  migrations/       Publishing and Solana migrations with RLS
docs/               Supabase, AI, Solana and CoinGecko setup runbooks
vendor/
  bigint-buffer/    Audited pure-JS replacement for the vulnerable native addon
public/fonts/       Self-hosted Newsreader, Instrument Sans, JetBrains Mono
scripts/            Font fetch, brand guard and integration verification
```

## Product decisions preserved from the brief

- Public reading; authenticated creator publishing.
- News is independent of tokens.
- Existing token association is supported; token creation is optional, later, and never required for coverage.
- Verification is separate from token activity and market performance.
- Sponsored placement must be labelled and is excluded from the wire.
- Sample and fixture market values are never presented as live data.
- Verification has five states: Unverified, Verified, Disputed, Corrected and Retracted.
- Corrections and retractions are dated and preserved.

## Documentation

- [`PRODUCT.md`](./PRODUCT.md) — the product specification implemented here.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — stack, rendering model, design system and integration plan.
- [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) — exact build state and where the next session should continue.
- [`CHANGELOG.md`](./CHANGELOG.md) — milestone history.
- [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md) — variables, all seven migration files, RLS checks and editorial workflow verification.
- [`docs/AI_PROVIDER.md`](./docs/AI_PROVIDER.md) — provider/model/key setup, fallback labels and `npm run ai:verify`.
- [`docs/SOLANA_PAYMENTS.md`](./docs/SOLANA_PAYMENTS.md) — verification checks, funded devnet procedure and mainnet gates.
- [`docs/METEORA_DBC.md`](./docs/METEORA_DBC.md) — DBC policy, wallet-signed Devnet configuration, optional launch and separate creator/partner fee-claim flows.
- [`docs/COINGECKO.md`](./docs/COINGECKO.md) — tier/header handling, caching, attribution and the 31 December 2026 key expiry.

## Status

Milestone 2 (light editorial system, full homepage, creator publishing and
Solana integration) is implemented. Creator accounts, drafts, publication,
corrections, retractions, wallet linking, SPL token association and server-side
publication-fee verification are real. The Supabase adapter and RLS migrations
are applied to the live project; the live auth/write RLS probe remains skipped
until an account and profile exist. Wallet connection covers injected Phantom,
Solflare and Backpack plus Solana Wallet Standard wallets, with account-change
and network-mismatch handling. A real devnet payment has **not** been settled
here: a treasury is configured but no funded disposable payer wallet is, so
verification is exercised against controlled RPC fixtures and a real Ed25519
ownership signature. Meteora DBC configuration, unsigned transaction building,
policy checks, wallet approval flows, pool reads and separate creator/partner
claim paths are implemented for Devnet. A successful funded launch and claim
have not been confirmed; keep `SOLANA_DBC_VERIFIED=false` until they are tested.
No mainnet launch, automated migration, billing or on-chain payout execution is
claimed. `/studio/payouts` links a
destination and states that execution is unavailable. Every affected surface
states this explicitly. See `DEVELOPMENT_STATUS.md` for the verified build state.

Prompt 11 (07 December 2026) resolved the release-blocking dependency audit and
configured linting. `npm audit --omit=dev` reports **0 vulnerabilities**: the
unmaintained native `bigint-buffer` addon is replaced by an audited pure-JS
drop-in (`vendor/bigint-buffer`), `jayson` is pinned to 5.1.0 (which removes the
transitive `uuid`/`stream-json` advisories), and PostCSS is overridden to 8.5.23
(which also clears Next's advisory without a Next 16 migration). ESLint now runs
with Next, TypeScript and promise-safety rules. The public matrix passes at 320,
375, 430, 768, 1366 and 1440 px in Chromium, Firefox and WebKit. Typecheck, lint,
**112 unit tests**, a 65-page build, **33 local Playwright cases** and 36/36
cross-engine cases pass; one Supabase spec is skipped. The wallet/payment work
(09 December 2026) added Wallet Standard discovery, account-change and network
handling, a real signature-challenge link, a visible header wallet, a readiness
probe (`GET /api/solana/readiness`, `npm run solana:verify`) and tests for
connect, disconnect, copy, rejection, account switching, pending checkout and
payout disclosure. The same milestone added real CoinGecko category narratives,
trending and a rules-based recap labelled not-AI. The Supabase setup
(07 December 2026) centralised env resolution (legacy and
`sb_publishable_`/`sb_secret_` keys), added `GET /api/health`, and isolated the
e2e build from live credentials. The live project `iknebmrvemyahdxuyyjb` now has
**28/28 tables**, RLS enabled on all 28, 31 policies and eleven applied
migrations; `npm run supabase:verify` passes 40 checks with none skipped and
`/api/health` reports `schemaReady: true`. A funded devnet payer wallet and a live
AI provider remain externally blocked.
