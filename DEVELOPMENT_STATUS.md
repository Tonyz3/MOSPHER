# Development status

> **Final hardening and verification (14 December 2026):** this document is a
> historical build log; the current authoritative snapshot is in
> `MOSPHER-FINAL-COMPLETION-REPORT.md`, `MOSPHER-SECURITY-RESULTS.md`,
> `MOSPHER-FINAL-TEST-RESULTS.md`, `MOSPHER-DEPLOYMENT-READINESS.md` and
> `MOSPHER-REMAINING-BLOCKERS.md`. Latest measured state: **eleven** migrations
> applied (including `20261210120000_token_coingecko_id` and
> `20261214090000_profile_private_wallet`), `npm run supabase:verify` **40/40**,
> unit tests **243/243**, local e2e **42/42**, build **70/70** static pages,
> `npm audit --omit=dev` **0 vulnerabilities**. AI remains fallback-only because
> no valid provider key is configured; funded payments, a real UI launch and fee
> claims remain untested and are listed as blockers.

> **Wallet connection and devnet payments (09 December 2026):** The existing
> Solana payment engine was audited and extended, not rebuilt. Wallet connection
> now discovers injected Phantom, Solflare and Backpack providers plus any
> installed Solana Wallet Standard wallet. It supports manual connect, silent
> reconnect, disconnect, account-change detection, a network badge, network-
> mismatch and wrong-payer warnings, copy-address, and a mobile hand-off into a
> wallet's in-app browser. No seed phrase or private key is ever requested or
> stored. WalletConnect/Reown AppKit was evaluated and deliberately not added:
> it would duplicate the existing connection stack and add a project id, relay
> traffic and a React 19 peer surface.
>
> The payment UI now shows purpose, amount, asset, network, payer, full
> recipient, status, signature and an Explorer link for SOL and USDC. The server
> remains the only authority: it re-reads the landed transaction and checks the
> signature, success, cluster, payer, memo, recipient delta and mint before
> writing a receipt; replay, wrong-amount and wrong-mint attempts are rejected.
> Added `GET /api/solana/readiness` and `npm run solana:verify`. On 09 December
> 2026 the probe confirmed the configured RPC's genesis hash matches devnet, the
> configured devnet USDC mint exists with 6 decimals on the SPL Token program,
> and `SOLANA_TREASURY_ADDRESS` is now configured (SOL and USDC readiness PASS).
> No funded devnet transfer has been executed yet; a funded disposable payer
> wallet is the remaining blocker, not configuration.
>
> The wallet is now visible on every surface that needs it: the public header
> (desktop and mobile), the Studio header and `/studio/payouts`, through one
> app-wide provider. `/studio/payouts` links and verifies a payout wallet with the
> same signature challenge and states plainly that payout execution and an
> earnings ledger do not exist; it never invents a balance or treats a publication
> fee as earnings. Market intelligence now adds real CoinGecko category
> narratives (AI, DePIN, Payments, RWA, DeFi, Gaming), trending and a rules-based
> recap labelled as not AI. Gate: clean brand/lint/typecheck, **112/112 unit
> tests**, 65-page build, **33/33 local Playwright**. No mainnet, no mandatory
> fee, no private-key custody, no automatic payout and no simulated success.
>
> **Supabase database setup (07 December 2026):** The live project
> `iknebmrvemyahdxuyyjb` is fully provisioned. Nine migrations are applied (the
> seven feature migrations plus the token/payment base-table repair and the
> API-role grants migration), and `supabase migration list` shows every local
> version matched remotely. The schema has **28/28 required tables, RLS enabled
> on all 28, and 31 policies**. `editorial_picks` has its four indexes and the
> `editorial_picks_touch_updated_at` trigger. `npm run supabase:verify` passes 31
> checks with one honest skip (the service-role editorial write round-trip needs
> an existing profile; `auth.users` and `profiles` are empty), and
> `GET /api/health` returns `status: ok`, `schemaReady: true`,
> `presentCount: 28`. Public pages return 200 with no database errors;
> `/research` and `/studio` redirect to auth as designed.
>
> Three setup defects were fixed. PowerShell does not load `.env.local`, so
> `--remote="$env:SUPABASE_DB_URL"` expanded to empty; the URL is now loaded
> explicitly, and its password is percent-encoded in `.env.local` (literal `+`
> and `/` broke URI parsing). The first `db push` then failed because `tokens`,
> `publication_tokens` and `payments` existed in `supabase/schema.sql` but in no
> migration; the additive `20261203080000_token_and_payment_tables.sql` repairs
> that. Finally, this project's `postgres` default ACL grants the API roles only
> `TRUNCATE/REFERENCES/TRIGGER/MAINTAIN`, so the tables were unusable
> ("permission denied") despite correct policies;
> `20261204130000_api_role_grants.sql` adds the required privileges and future
> default privileges. Profile writes stay column-scoped so `wallet_address`,
> `role` and the verification fields remain service-role-only.
>
> Environment resolution remains centralised in `lib/supabase/env.ts` (legacy JWT
> and new `sb_publishable_`/`sb_secret_` keys plus aliases). The e2e build is
> isolated from live credentials (`scripts/run-e2e.mjs`). Gate: clean typecheck
> and lint, 92/92 unit tests, 65-page build, 24/24 local Playwright. Remaining
> external items are a funded devnet payment, a live AI provider and a renewed
> CoinGecko key. See `docs/SUPABASE_SETUP.md`.
>
> **Security remediation and release preparation (07 December 2026):**
> `npm audit --omit=dev` is now clean (was 5 high, 4 moderate). The unmaintained
> native `bigint-buffer` addon is replaced by an audited pure-JS drop-in in
> `vendor/bigint-buffer`, `jayson` is pinned to 5.1.0 (removing the transitive
> `uuid`/`stream-json` advisories) and PostCSS is overridden to 8.5.23 (which
> also clears Next's advisory; a Next 16 migration was not needed). ESLint is
> configured with Next, TypeScript and type-aware promise rules, and is part of
> `npm run verify`. The browser matrix now covers 320 px and Chromium, Firefox
> and WebKit: 36/36 checks pass. 21 public routes x 7 viewports and 15
> authenticated routes at 320/375/768/1440 report zero overflow. The full gate is
> 0 audit findings, 0 lint errors/warnings, clean typecheck, 92/92 unit tests, a
> 65-page build and 24 Playwright passes (1 Supabase skip). Supabase, a funded
> devnet settlement and a live AI provider remain externally blocked; the
> CoinGecko key expires 31 December 2026. See sections 3 and 4 and `docs/`.
>
> **UI consistency and responsive audit (06 December 2026):** Every public
> module, the shared shell, the Creator Studio, research and admin surfaces were
> checked on a production build at 375, 430, 768, 1366, 1440 and 1920 px. The
> pass fixed two shared overflow causes (implicit CSS grid tracks sizing to
> scrollable filter rows, and absolutely positioned screen-reader labels
> escaping table scrollers), a false empty state during search debounce, narrow
> authenticated headers, the discover signals drawer and the events highlight
> grid. 21 public routes x 6 viewports now report zero overflow and zero console
> errors; the 375/768 studio audit and a 16-check functional suite pass;
> `npm run verify` (brand, typecheck, 88 tests, 65-page build) and Playwright
> (24 passed, 1 skipped) pass. No design, content or backend behaviour changed.
>
> **Prompt 10 update (05 December 2026):** A verification-first integration pass
> ran every module against the production build. Public-surface joins are now
> real: `/markets#tokens` resolves to a DexScreener watchlist, market and asset
> pages link to creator-published reporting, `/rss.xml` is served, and uppercase
> asset tickers 308-redirect to their lowercase canonical URL. Unknown tickers
> return a real 404. The pass also found and fixed a soft-404 regression and a
> hardcoded masthead date. Typecheck, 88 unit tests, a 65-page build and 24
> Playwright cases pass (1 Supabase spec skipped); the CoinGecko key is absent
> from the build. Supabase, a funded devnet settlement, a live AI provider,
> ESLint and true phone/desktop visual QA remain outstanding; see the Prompt 10
> ledger below.
>
> **Prompt 9 update (04 December 2026):** MOSPHER now has a real Search,
> Discovery and Trending Intelligence system on top of the published record.
> `/search` and the header dialog query published stories, events, tracked
> assets, the Solana watchlist, public creators and editorial desks through a
> server-side API; `/discover` presents trending reporting, developing events,
> market movers, Solana tokens, featured creators and human editorial picks with
> the ranking method on the page. Ranking is deterministic and configurable,
> excludes sponsored and retracted stories from algorithmic trending, reports
> missing readership/market data instead of inventing it, and never treats price
> or volume as evidence that a report is true. Prompt 1-8 behaviour is intact.
> A Playwright suite now covers search, discovery, ownership isolation, the
> editorial manager and rate-limit handling (18/18 local, 1 Supabase suite
> skipped). Live CoinGecko and DexScreener data were observed locally. The
> seventh migration has not been applied and Supabase editorial persistence,
> RLS against Postgres, the AI provider and a funded devnet payment remain
> externally blocked; see the continuation ledger below.
>
> **Prompt 8 update (04 December 2026):** MOSPHER now has a real, integrated
> AI-assisted research and editorial intelligence system. Research is grounded
> only in user-supplied sources and existing MOSPHER reporting, separates
> confirmed quotes, single-source claims, conflicts, unverified material,
> missing information and interpretation, and converts selected findings into
> private, unverified drafts. Source comparison, duplicate detection,
> summarisation, claim/risk review, event briefings and editor assistance are
> advisory only and never change verification or publish. When no provider is
> configured, every surface falls back to a clearly labelled deterministic
> digest. Prompt 1-7 behaviour is intact. Live AI calls and Supabase runtime
> remain awaiting external configuration; see the Prompt 8 ledger below.
>
> **Prompt 7 update (03 December 2026):** MOSPHER now has a real, integrated
> monetisation system on the existing Solana payment ledger — configurable paid
> services, SOL/USDC checkout, server-side verification, sponsored campaigns
> with derived **SPONSORED**/**PROMOTED** labels, a creator payments surface and
> a restricted monetisation administration desk. Prompt 1–6 behaviour is intact.
> Supabase runtime, real devnet settlement and refunds remain awaiting external
> configuration; see the Prompt 7 ledger below.

**Last updated:** 09 December 2026
**Milestone:** 2 — light editorial system, publishing system, Solana integration, event intelligence, Creator Studio, monetisation, AI research and discovery/search
**Verified state:** `npm audit --omit=dev` 0 vulnerabilities ✅ · `npm run verify` ✅ (brand, lint 0/0, typecheck, 112/112 unit tests, 65-page build) · public audit 21 routes × 7 viewports (320–1920), 0 findings ✅ · authenticated studio/research/admin/checkout 15 routes × 4 widths (320/375/768/1440), 0 overflow ✅ · cross-engine matrix 36/36 (Chromium, Firefox, WebKit) ✅ · functional audit 16/16 ✅ · Playwright 33 local passed, 1 Supabase spec skipped · Solana readiness probe: devnet genesis PASS, configured USDC mint 6-decimals PASS, treasury configured and SOL/USDC readiness PASS; no funded settlement executed · server-side payment verification, replay and wrong-amount fixtures pass · Supabase credentials configured for `iknebmrvemyahdxuyyjb` (publishable/secret keys accepted); live schema **28/28 tables**, RLS on 28/28, 31 policies, nine migrations in sync · `/api/health` reports `status: ok`, `schemaReady: true` · no secret key or database URI in the client bundle (service-role value absent from `.next/static`) · CoinGecko paid Analyst endpoint verified (`coingecko:verify` PASS: ping, 8 assets, 20,984 active currencies; `/api/markets` live; no key in build; key expires 31 Dec 2026) · AI provider not configured (`ai:verify` exits 2; deterministic fallback active) · publishing workflow 43/43 · Solana HTTP 26/27 (devnet faucet blocked) · payment-verifier fixtures 14/14 · event create/view/correction flow ✅ · Creator Studio flow ✅ · monetisation mock settlement and campaign lifecycle ✅ · AI research, source comparison, duplicate, summary, claim/risk, editor, event, market, privacy and usage cases ✅ · discovery search, ranking, editorial picks, migration contract and sponsored-label cases 22/22 ✅ · Lighthouse 100/100/100

This file is the handover record. It says what is actually built, what is
deliberately simulated, and where the next session should start. If it
disagrees with the code, the code wins — update this file.

---

## 1. What this project is

MOSPHER is a Solana-native crypto publication and market-intelligence
platform. It was bootstrapped from an unrelated starter (`signalwire-starter`)
and rebuilt under the MOSPHER identity. Product scope is in
[`PRODUCT.md`](./PRODUCT.md); stack and rendering model are in
[`ARCHITECTURE.md`](./ARCHITECTURE.md).

The rebrand is complete: no legacy identity strings remain in shipped source,
and `npm run brand:check` enforces that in CI. The current identity is a light
editorial publication — warm paper, serif headlines, cobalt accents — with dark
panels reserved for market intelligence. Tagline: **“Intelligence moves
markets.”**

## 2. Build state

### Complete

| Area | What exists |
| --- | --- |
| Design system | `app/globals.css`: light tokens (`@theme`), `.surface-dark` scope for market panels, base typography, component classes (`.btn`, `.chip`, `.input`, `.eyebrow`, `.article-body`), motion + reduced-motion, reveal utilities |
| Type | Self-hosted Newsreader (variable normal + italic, `--font-display`), Instrument Sans and JetBrains Mono in `public/fonts` |
| Content layer | Typed fixtures in `lib/content`: 13 stories, 5 events, 8 assets, 3 plans, 7 topic desks, 6 creator profiles, site config. Shared types in `lib/types.ts` |
| Market data | `lib/coingecko.ts` → `lib/markets.ts` → `/api/markets`; keyless CoinGecko public endpoints, optional `COINGECKO_API_KEY` with `COINGECKO_API_TIER=demo\|pro` (paid Analyst/Pro uses `pro-api` + `x-cg-pro-api-key`), 30–60 s cache, `/global` aggregates, per-asset metadata (rank, supply, 24h range, ATH, last update), `/search/trending`, `/coins/categories` narrative aggregates (AI, DePIN, Payments, RWA, DeFi, Gaming), `/market_chart`, a rules-based recap labelled not-AI, explicit `mode: 'live' \| 'sample'`, per-narrative unavailable states and a human-readable fallback `notice` |
| Sentiment | `lib/sentiment.ts` reads Alternative.me Fear & Greed server-side; renders the real index or an explicit “feed unreachable” message — never an estimate |
| Token discovery | `lib/dexscreener.ts` reads the DexScreener `/tokens/v1/solana` endpoint for a desk-curated watchlist (JUP, PYTH, RAY, JTO, BONK, WIF), deepest pair per token, labelled fixture fallback |
| Search | `/search` shareable results page and header dialog backed by `GET /api/search`; server-side corpus of published stories, events, CoinGecko assets, Solana watchlist tokens, public creators, desks and site pages; debounced as-you-type, autocomplete, keyboard navigation, recent searches, kind/topic filters, relevance/newest sort, progressive loading, empty/loading/error states and URL query sync |
| Discovery & trending | `/discover` ranks stories, developing events, market movers, Solana tokens and creators from real records; editorial picks are a separate human layer; ranking weights are shown on the page and configurable with `MOSPHER_DISCOVERY_WEIGHTS`; sponsored/retracted stories are excluded from algorithmic trending; missing readership/market/token data produces an explicit empty state or notice |
| Editorial curation | `/studio/editorial` and `GET/POST/DELETE /api/studio/editorial-picks`; editor-role only on every request, published non-sponsored stories only, bounded note/position, Supabase service-role repository with a labelled local fallback |
| Layouts | Root (metadata, fonts, skip link), marketing (utility bar + 10-desk nav + ticker + footer), auth (split screen), studio (app shell) |
| Homepage | Utility bar, 10-section nav, live ticker, asymmetric lead hero + latest rail + most-read + event watch, “From the desk” cards, full-bleed dark market intelligence (global cap, volume, dominance, sentiment, leaders, gainers/losers, real narrative strip, rules-based recap, trending), event intelligence, token board, creator spotlight, standards ladder, newsletter, data attribution |
| Topic desks | `/topic/[slug]` × 7 (Bitcoin, Ethereum, Solana, DeFi, Technology, Regulation, Analysis) with story rows, related events, standards sidebar |
| The Wire | `/news` filterable archive with empty state and sticky rail |
| Article | `/news/[slug]` — body blocks, source list, five-state verification panel, correction history, retraction notice, linked assets/event, related stories, JSON-LD |
| Markets | `/markets` sortable table with market rank, movers, coverage index, real narrative board, trending list, rules-based recap, methodology, global vs tracked labelling, fallback notice, `loading.tsx` skeleton and `error.tsx` boundary |
| Asset page | `/markets/[symbol]` — chart, eight-field stats block (rank, supply, 24h range, ATH, distance from ATH), CoinGecko attribution and timestamp, contract copy, reporting, events, skeleton `loading.tsx` |
| Event tracker | `/events` — filterable, searchable discovery page with recent/ongoing/priority highlights, state and verification filters, sort and empty state; `/events/[slug]` — overview, append-only timeline, reporting, source trail, associated assets and SPL tokens, JSON-LD |
| Event intelligence | `lib/events/*`: typed event domain, five-state event verification, input/timeline validation, append-only local store (`MOSPHER_DATA_DIR/events.json`), Supabase adapter, repository façade and public reads that merge persisted events with the fixture archive |
| Event studio | `/studio/events` — creator's own event records; `/studio/events/new` and `/studio/events/[id]` — event editor with checklist, related-publication picker, asset selection, token association and append-only timeline; the story editor links events through a select instead of a free-text slug |
| Creator programme | `/creators` — creator directory with search and expertise filters, featured/recent ordering and programme terms; `/creators/[username]` — public profile with bio, self-declared expertise, location, join date, safe external links and published work |
| Membership | `/pricing` — plan toggle, comparison matrix, billing FAQ, visible “billing is not live” notice |
| About | `/about` — thesis, principles, desk, honest roadmap (token discovery shipped, payouts planned with no execution path) |
| Standards | `/standards` — five-state verification ladder, independence, corrections log, AI, privacy |
| Contact | `/contact` — validated form that hands off to the email client |
| Legal | `/legal/terms`, `/legal/privacy` — structured placeholders with a visible preview notice |
| Auth shell | `/login`, `/signup` — real signup/login/logout through `/api/auth/*`; Supabase Auth when configured, labelled local fallback otherwise; email-confirmation path handled |
| Studio | `/studio` real dashboard, `/studio/new` editor, `/studio/profile`, `/studio/publications`, `/studio/analytics`, `/studio/review*` and `/studio/preview/[id]`; authenticated per creator; persisted drafts, source editor, asset linking, preview, publish gate, editorial review, correction log and retraction. Audience and event counts are measured, never modelled |
| Publishing data | `lib/publishing/*`: typed repository, validation, Supabase adapter and a labelled file store (`MOSPHER_DATA_DIR`, default `.data/publishing.json`) for environments without Supabase; scrypt password hashes and hashed session tokens locally |
| Solana | `lib/solana/*`: base58/address validation, JSON-RPC reads, SPL mint resolution (Token + Token-2022) with Metaplex metadata, DexScreener market discovery, signed wallet-link challenges, server-built SOL/USDC fee transactions, on-chain payment verification, optional Meteora DBC launch/claim builders, and a retired Pump.fun 501 stub with no UI |
| Monetisation | `lib/monetisation/*` and `lib/solana/payments.ts`: one payment-intent ledger for publication fees, featured placement and sponsored campaigns; configurable service catalogue with SOL/USDC prices, enabled/mandatory flags and publication-type scoping; campaign lifecycle (draft → awaiting payment → payment confirmed → under review → approved/active → completed, plus rejected/cancelled); disputes with an explicit refund state; append-only administrative audit |
| Checkout | `/checkout/[paymentId]` — purpose, reference, amount, asset, network, treasury, status, memo instructions, expiry countdown, wallet signature submission and server verification progress. The unsigned transaction is rebuilt server-side from the stored intent; the browser never supplies price, payer, treasury or memo |
| Paid placements | `/studio/payments` — confirmed SOL/USDC totals, open requests, campaign history, payment references, signatures and explorer links; campaign request, retry-payment, submit, cancel and dispute actions. The public **SPONSORED**/**PROMOTED** label is derived at read time from an approved campaign inside its paid window and cannot be self-declared |
| Monetisation admin | `/admin/monetisation` — editor/admin-only service pricing, campaign approval/rejection/suspension, payment inspection, dispute and refund tracking, and audit history. Manual review can record a decision but never fabricates an on-chain receipt or reverses a transfer |
| AI research | `lib/ai/*` and `/research`: server-only provider abstraction (OpenAI, Anthropic or none), SSRF-resistant source retrieval, source-grounded research with confirmed quotes, single-source claims, conflicts, missing material and interpretation; source comparison, duplicate/related detection, extractive summaries, claim/risk review, event briefings and editor assistance. Deterministic digest/checks are the floor when no provider is configured. Research is private, owner-scoped and convertible only into an unverified draft |
| AI research library | `/research/library` — saved sessions, search, reopen, rename, unsave and delete your own research; no cross-user reads. `/admin/ai` shows request counts, errors, reported tokens and cost only when returned/configured; prompt bodies are never exposed |
| AI usage controls | Per-user hourly/daily caps, cache TTL, request timeout and output cap; cached hits do not consume quota. Provider failures fall back deterministically and are recorded. No token or cost figure is invented |
| Wallet and fee UI | One app-wide `SolanaWalletProvider`; a visible `WalletMenu` in the public header (desktop + mobile), the Studio header and `/studio/payouts`, showing shortened address, network and connect/disconnect. `/studio/profile` links a browser wallet by signing a server challenge; `/studio/new` shows the publication-fee panel, SPL token association and a Meteora launch entry; `/studio/tokens` holds the optional launch form, real on-chain creator fees and preview/configuration-ready/launch-enabled states; `/news/[slug]` renders server-verified token metadata. Public reading never requires a wallet |
| Payout wallet | `/studio/payouts` — links and verifies a payout destination with the same signed challenge, shows the linked address, network and supported assets, lists real publication-fee receipts labelled “not earnings”, and states that payout execution and an earnings ledger do not exist. No balance is invented and no payout is automatic |
| Public rendering | `/news`, `/news/[slug]`, homepage lead/latest, topic desks, `/rss.xml` and `sitemap.xml` read published stories from the repository and merge them with the fixture archive; new publications appear immediately; sponsored/featured ordering is campaign-derived |
| Database | `supabase/schema.sql` and migrations `20261202090000_publishing_system.sql`, `20261203090000_solana_integration.sql`, `20261203120000_event_intelligence.sql`, `20261203150000_creator_studio.sql`, `20261203200000_monetisation.sql`, `20261204100000_ai_research.sql` and `20261204120000_discovery_editorial.sql`: publication verification and lifecycle, profiles, publications, sources, assets, corrections, retractions, events, Solana intents/payments, services, sponsorship campaigns, disputes, audit, revisions, reviews, view records, AI research sessions/sources/analyses/usage/publication links, editorial picks, indexes, triggers and RLS |
| Search | ⌘K / `/` command palette over stories, events, assets, pages |
| Discovery | `sitemap.ts` (including topic routes), `robots.ts`, `/rss.xml`, per-page metadata, `app/not-found.tsx` |
| Creator Studio | `/studio` — real dashboard (published, drafts, views, events, recent publications, recently edited drafts, verification queue); `/studio/publications` — search, category/status filters, sorting, preview, edit, delete eligible drafts, archive published records; `/studio/analytics` — measured views, unique daily readers, views per publication, most-read, publishing frequency, categories and event contributions; `/studio/review` and `/studio/review/[id]` — editor-only queue with approve/reject/request-changes feedback; `/studio/preview/[id]` — private publication preview |
| Publishing workflow | Draft → submit → editor review → approve/reject/request changes, with dated decisions and feedback. `MOSPHER_EDITORIAL_REVIEW_REQUIRED=true` makes review mandatory; editors are configured locally with `MOSPHER_EDITOR_EMAILS`. Self-review is blocked in both adapters. Published edits append immutable revision snapshots; corrections and retractions remain append-only |
| View analytics | `lib/publishing/analytics.ts` records one row per publication, salted daily reader hash and UTC day. Raw IP/user-agent are never stored; automated agents are ignored; unique readers are distinct hashes. The public beacon is `POST /api/publications/[slug]/view`; published article pages mount `ViewTracker`. Local fallback writes `.data/views.json`; Supabase writes require the service-role key |
| Guards | `scripts/check-brand.mjs` (legacy identity), `scripts/fetch-fonts.mjs` (font provenance) |

### Deliberately not connected

These are UI-complete but have no backend. Each surface says so in its own
words rather than faking success.

- **Supabase data** — the project and schema are configured and all nine
  migrations are applied (28/28 tables, RLS on all 28). There are no production
  rows, editor accounts or published records yet, so the local file store remains
  the verified path for the e2e suite; the live path is verified at the schema,
  grant, RLS and read level.
- **Newsletter** — stores addresses in `localStorage` and says so.
- **Contact** — composes a `mailto:`; nothing is stored server-side.
- **Payments / payouts** — on-chain **publication fees and paid placements** are
  implemented server-side (SOL and USDC) and can be enforced with
  `SOLANA_PUBLICATION_FEE_REQUIRED=true`. Subscription billing, refund execution
  and creator payout execution remain unbuilt; refunds record a state only and no
  payout has settled. `/studio/payouts` verifies a payout destination but shows
  the earnings ledger as unavailable rather than inventing a balance. Campaign
  payment is never presented as editorial approval.
- **Market history** — sparklines are deterministic fixtures; live mode samples
  CoinGecko's 7-day series. The market table and ticker are live when CoinGecko
  responds.
- **Supabase analytics** — view tracking is real; the service-role key is
  configured and `publication_views` exists, so server-side view writes are
  enabled. The studio still reports `tracking: unavailable` when the key is
  absent rather than showing illustrative traffic.

## 3. Security remediation and release readiness (07 December 2026)

Installed baseline: **Next.js 15.5.29**, **React 19.3.1**, Node 20.9+.
`npm audit --omit=dev` reported **9 advisories (5 high, 4 moderate)** before
this pass and **0** after it. A full `npm audit` (including dev dependencies) is
also clean.

### Advisory-by-advisory resolution

| Package | Severity | Dependency path | Production reachability | Resolution |
| --- | --- | --- | --- | --- |
| `bigint-buffer` | High | `@solana/web3.js` and `@solana/spl-token` → `@solana/buffer-layout-utils` | The CVE is in the optional native addon; the package already falls back to pure JS when no compiled binary exists | Replaced with `vendor/bigint-buffer` 1.1.6, a reviewed pure-JS drop-in with no native path |
| `@solana/buffer-layout-utils` | High | `@solana/spl-token` | Only through `bigint-buffer` | Cleared by the override |
| `@solana/spl-token` | High | Direct | Only through `bigint-buffer` | Cleared by the override |
| `@solana/web3.js` | High | Direct | Only through `bigint-buffer` and `jayson` | Cleared by the overrides; no 1.x release contains a fix |
| `jayson` | Moderate | `@solana/web3.js` | `web3.js` imports only `jayson/lib/client/browser`, not the vulnerable server/stream paths | Pinned to 5.1.0; client API unchanged and live devnet RPC verified |
| `stream-json` | Moderate | `jayson` | Not imported by the client path used by `web3.js` | Removed by `jayson@5.1.0` |
| `uuid` | Moderate | `jayson` | Only `v4()` is used; the advisory covers `v3`/`v5`/`v6` with a supplied buffer | Removed by `jayson@5.1.0` |
| `postcss` | High | `next` | Build-time only; the app does not process attacker-controlled CSS at runtime | Overridden to 8.5.23, the version bundled by Next 16.5.0 |
| `next` | Moderate | Direct | The only advisory path was its bundled PostCSS | Cleared by the PostCSS override |

There is no patched `bigint-buffer` release: 1.1.5 is the last version ever
published. Upgrading to `@solana/web3.js@3` would be a full API rewrite on
`@solana/kit`, not a safe release-prep change. The local shim keeps the exact
four-function API (`toBigIntLE`, `toBigIntBE`, `toBufferLE`, `toBufferBE`) and
the upstream pure-JS behaviour, while removing `bindings`, `node-gyp` and the
vulnerable C. `package.json` uses a `$bigint-buffer` override so every transitive
consumer resolves to it. Five new tests cover empty, short and 4 KiB inputs,
byte order and all Solana layout widths.

### Next.js decision

**Next 16 is not required.** Every Next advisory resolved to the PostCSS copy
bundled inside Next 15.5.29. Overriding PostCSS to 8.5.23 clears it while staying
inside the supported Next 15 line. A Next 16 migration would introduce Turbopack
defaults, `proxy.ts`, changed caching defaults and a React minor bump for no
remaining security benefit, so it is deferred to a deliberate future upgrade.

### ESLint and code quality

- `eslint.config.mjs` extends `next/core-web-vitals` and `next/typescript`, and
  adds type-aware `@typescript-eslint/no-floating-promises` and
  `no-misused-promises`.
- `npm run lint` is part of `npm run verify`; the result is **0 errors, 0
  warnings**.
- The promise rules are disabled only for `tests/**` and `e2e/**`, where
  `node:test` and Playwright own the returned promise. Production code has no
  floating promises.
- Removed eight unused imports/variables/types across pages, components, lib and
  tests, plus one unused diagnostic argument.
- No `any`, no `@ts-ignore`, no `@ts-expect-error` and no blanket
  `eslint-disable` were found. Two pre-existing, deliberate disables are narrow
  and commented (a controlled effect dependency and a blob-preview `<img>`).
- Direct dependencies were checked against imports; none is unused. The only
  non-obvious one is `bigint-buffer`, kept as the override anchor and documented
  in `vendor/bigint-buffer/README.md`.

### Browser and viewport coverage

- Public matrix: **21 routes x 7 viewports** (320, 375, 430, 768, 1366, 1440,
  1920) = 147 loads, **0 findings** (no document overflow, no console errors,
  one `h1` each).
- Authenticated matrix: **15 studio/research/admin/checkout routes** at 320, 375,
  768 and 1440, **0 overflow**. The 320 px pass found and fixed a 12 px research
  overflow and a 46 px admin overflow by collapsing the current-section link and
  shortening the payments label below `sm`.
- Cross-engine: `e2e/browser-matrix.spec.ts` runs nine public routes at 320–1440
  in Chromium (system Chrome), Firefox and WebKit, plus mobile navigation, search
  and form controls: **36/36 passed**.
- This is simulated engine coverage, not physical-device testing. Real iOS
  Safari and Android Chrome hardware remain unverified.

### Integration readiness documents

| Document | Covers |
| --- | --- |
| `docs/SUPABASE_SETUP.md` | Variables, all nine migrations in order (seven feature plus two additive repair/grant migrations), RLS verification SQL, editorial workflow checks, production requirements |
| `docs/AI_PROVIDER.md` | Provider/model/key rules, base URLs, headers, caps, fallback labels and `npm run ai:verify` |
| `docs/SOLANA_PAYMENTS.md` | Ten verifier checks, funded devnet procedure, rejection cases, mainnet gates |
| `docs/COINGECKO.md` | Tier/host/header resolution, caching, rate-limit fallbacks, attribution, timestamps and the 31 December 2026 expiry |

### Residual risk to watch

- The vendored `bigint-buffer` must be reviewed whenever `@solana/web3.js` or
  `@solana/spl-token` changes. Do not remove the override without re-running the
  audit.
- `jayson@5.1.0` is newer than `web3.js`'s declared `^4.1.1`. The browser client
  path used by `web3.js` is unchanged and was exercised against live devnet RPC;
  re-check after any `web3.js` upgrade.
- The PostCSS override is outside Next 15.5.29's exact pin. The production build
  and full browser matrix pass; re-check when Next is upgraded.
- New advisories can appear at any time. `npm audit --omit=dev`, lint,
  typecheck, tests and the browser matrix remain the release gate.

## 4. UI consistency and responsive audit (06 December 2026)

Scope: 21 public routes (home, discover, news, article, markets, asset, events,
event, creators, creator, topic, search, pricing, about, standards, contact,
legal, login, signup and 404) at 375, 430, 768, 1366, 1440 and 1920 px, plus
15 authenticated studio/research/checkout/admin routes at 375 and 768 px.

**Shared root causes found and fixed**

1. **Implicit grid tracks.** Responsive grids declared only at breakpoints left
   a base `auto` track sized to the max-content of horizontally scrollable
   filter rows. Forty-nine grids now declare `grid-cols-1` at the base size.
   This removed measured document overflow at 375-768 px on `/news`, the
   homepage, `/search` and their descendants.
2. **Positioned screen-reader labels.** Absolute `.sr-only` labels inside
   `overflow-x-auto` token and market tables resolved against the page. Their
   scroll wrappers are now `relative`, removing 68-448 px of overflow.
3. **Expanded details in a flex row.** The discover "Signals" `<details>` kept a
   narrow flex basis when open; `open:basis-full` lets the drawer use the row.
4. **Narrow authenticated headers.** Research and admin utility bars overflowed
   by 40 px and 10 px at 375 px; badges collapse below `sm` and gaps tighten.
5. **Search empty-state flash.** The 240 ms debounce rendered "no results"
   before the request; the debounce now counts as loading.
6. **Minor.** Studio preview glow is clipped, and two event highlights use two
   columns instead of leaving an empty third.

**Verification**

```bash
npm audit --omit=dev               # 0 vulnerabilities
node scripts/ui-audit.mjs          # 21 routes x 7 viewports: 0 findings
AUDIT_WIDTH=320 … 1440 studio-audit # 15 routes x 5 widths: no overflow
node scripts/functional-audit.mjs  # 16/16 interaction checks
npm run verify                     # brand, lint 0/0, typecheck, 92/92 tests, 65 pages
npm run test:e2e:local             # 24 passed
npm run test:e2e:browsers          # 36/36 Chromium/Firefox/WebKit
```

Console status: no errors on any public route in the audit. The only console
messages observed were the expected HTTP 401 from a deliberately wrong login and
HTTP 404 from the deliberately unknown route; both render designed states.

Screenshots from the pass are in `.audit-shots/` (ignored by Git). Findings are
written to `.audit-shots/findings.json`.

## 5. Verification performed

```bash
npm audit --omit=dev                             # 0 vulnerabilities
npm run brand:check                              # passed
npm run lint                                     # 0 errors, 0 warnings
node node_modules/typescript/bin/tsc --noEmit    # clean, strict
cmd /c "npm run build"                           # exit 0, 65 pages
npm test                                         # 92/92
npm run test:e2e:local                           # 24 passed
npm run test:e2e:browsers                        # 36/36 (Chromium, Firefox, WebKit)
npm run coingecko:verify                         # PASS: pro, ping, 8 assets, 21,049 active
npm run ai:verify                                # exit 2: deterministic fallback
```

Browser checks on a production build:

- Sitemap expansion plus core pages: 46 routes return 200; unknown story, asset,
  topic and arbitrary paths return 404 (4/4).
- No console errors on the homepage, article, markets, news or topic pages.
- Homepage Lighthouse: **accessibility 100, best practices 100, SEO 100** at rest
  and with the masthead collapsed.
- CoinGecko live mode, `/global`, Alternative.me sentiment and DexScreener live
  mode all rendered real values during the first pass of this milestone.

Visual-quality pass (same milestone):

- Masthead now compacts on scroll (utility bar and tape collapse), the desktop
  nav distributes across the full measure at ≥768 px, and the primary Publish
  action is dark so cobalt stays an accent.
- Story artwork was redrawn as deterministic print-style figures with stronger
  strokes, registration marks and `Fig. NN` labels; contrast was raised across
  all five visual families.
- Homepage hierarchy tightened: numbered section indexes (`/01`–`/06`), larger
  lead headline and market-cap figure, breadth bar on market intelligence,
  bylines and verification badges on story cards, indexed creator cards and
  clearer event-card footers.
- Ticker cells gained separators, larger type and a bordered live/sample badge.
- Creator CTAs sit side by side from `sm` instead of stretching as full-width
  bars.

Late in the pass the keyless CoinGecko endpoint began returning HTTP 429, so the
final screenshots show the labelled sample fallback. This is the intended
honest fallback, not a regression; live mode had been verified earlier in the
same day. Set `COINGECKO_API_KEY` to restore headroom.

Market-layer hardening (same day, after the visual pass):

- CoinGecko responses are now narrowed to the fields the UI consumes and
  validated before use. A partial board falls back **as a whole** with an
  explanatory notice, so live and sample prices are never mixed under one
  `live` badge.
- Per-asset metadata is surfaced on `/markets/[symbol]`: market rank,
  circulating supply, 24h low/high, all-time high, distance from ATH, and the
  CoinGecko `last_updated` timestamp. The table shows rank beside each symbol.
- Every failure path carries a human-readable reason (rate limit, upstream
  error, unreachable, partial board) that renders in the market panel, markets
  page and asset page.
- `/api/markets` now returns `attribution`, an `X-Data-Mode` header and a
  shorter 15 s cache when serving sample data; live responses keep 30 s.
- `/markets` and `/markets/[symbol]` gained route-level `loading.tsx` skeletons
  and a shared `error.tsx` boundary that shows **no prices** rather than stale
  ones.
- The ticker shows the last update time, and the footer attributes CoinGecko,
  DexScreener and Alternative.me as external links.
- Re-verified live during this hardening pass: `/api/markets` returned
  `mode: live`, `source: CoinGecko`, real BTC/ETH/SOL values, eight ranks and a
  fresh `lastUpdated`; 20/20 sampled routes returned 200 and 3/3 unknown paths
  returned 404.

Defects found and fixed during this pass:

- The homepage title was doubled by the root title template; the untitled
  homepage now sets an absolute title.
- `--color-faint` (#6b6e76) measured 4.45:1 on the warm panel background, just
  under WCAG AA at 8 px. It is now #63666e (≥5:1 on ink and panel).
- Mini story cards used `h4` after an `h3` sibling; they now use `h3`.
- The token table's external-link column had no accessible header; it now has a
  screen-reader-only “DexScreener” header.
- Creator, pricing, about and studio copy no longer claims live on-chain
  payouts. Plans mark payouts as planned and the studio says no payment has
  settled.
- The collapsing utility bar was `aria-hidden` while its Standards/Contact/RSS
  links stayed focusable; it is now also `inert` when collapsed, which removed
  the last Lighthouse accessibility failure.

Publishing system (same day):

- **Real accounts.** `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`
  and `/api/auth/session` create, read and clear sessions. When Supabase env
  vars are present the same routes use Supabase Auth; otherwise they use a
  labelled local store. Passwords are scrypt-hashed with per-user salts; session
  tokens are stored as SHA-256 hashes in an httpOnly cookie.
- **Published state is real.** `publications` are created as drafts, updated by
  their owner, gated on two structured sources plus one linked asset, and only
  then flipped to published. Public pages query the repository, not fixtures.
- **Five-state record.** Corrections append a dated row and set `corrected`;
  retraction writes a public reason and sets `retracted`. Neither action deletes
  the URL or the original record.
- **RLS and migration.** Profiles, publications, sources, assets,
  publication-assets and corrections have row-level security. Published rows
  are public; drafts and writes stay with the signed-in creator. The auth-users
  trigger creates a profile automatically.
- **Verified end to end** on a production build with a temporary
  `MOSPHER_DATA_DIR` and cookie-aware HTTP (43 checks):
  - 32/32 core workflow: anonymous redirect, signup, validation, draft create,
    edit, publish, public render with linked sources, `/news`, homepage and RSS,
    correction, retraction, anonymous denial, cross-user denial, profile update
    and logout.
  - 11/11 gate checks: duplicate email, wrong password, missing-source publish,
    missing-asset publish, correction/retraction before publication, invalid
    source URL and the old `confirmed` verification value.
  - Local store inspection: 128-hex scrypt hashes, 32-hex salts, no plaintext
    password, hashed session tokens, and data survived a server restart.
  - Studio Lighthouse after the pass: accessibility 100, best practices 100,
    SEO 100. The first audit found a missing `<main>` landmark; the studio shell
    now exposes one.
- **Supabase path is written but not executed.** There is no Supabase project or
  env file in this workspace. The migration must be applied to a staging
  project and the adapter exercised before calling that path verified.

Solana integration (03 December 2026):

- **Modular chain layer.** `lib/solana/` holds config, base58 codecs, RPC reads,
  mint resolution, DEX discovery, wallet challenges, payment building and
  verification, the fee gate and the Pump.fun placeholder. No chain logic sits
  inside the publishing repository.
- **Wallet proof, not wallet claims.** `/api/solana/wallet/challenge` issues an
  account-bound, wallet-bound message in an HMAC-signed httpOnly cookie.
  `/api/solana/wallet/link` verifies the Ed25519 signature with Node `crypto`
  before writing `wallet_address`. Unauthenticated requests return 401, a wrong
  message or signature returns 422, and one wallet cannot be linked to two
  accounts.
- **Server-resolved token metadata.** A mint is accepted only when its account
  is owned by the SPL Token or Token-2022 program and decodes as an initialized
  mint. Decimals, supply and authorities come from the account; name, symbol and
  URI come from the Metaplex metadata PDA when present, otherwise the token is
  labelled `mint-only`. The attach route ignores any client-supplied metadata.
- **DEX discovery without invention.** DexScreener token pairs are filtered to
  Solana and to the requested base mint, sorted by liquidity, and capped. On
  devnet the snapshot explicitly says discovery is mainnet-only rather than
  implying the token has no market; upstream failure is labelled `unavailable`.
- **Publication fees are server-verified.** The server fixes asset, amount,
  treasury, reference and memo, and builds the unsigned SOL or USDC transaction.
  Verification re-reads the landed transaction from the configured RPC and checks
  `meta.err`, the confirmation window, fee payer against the linked wallet, the
  memo reference, the treasury SOL delta (or USDC token-account delta), the
  cluster and signature uniqueness. A failed check writes nothing. Replaying a
  used signature returns 409. With `SOLANA_PUBLICATION_FEE_REQUIRED=true`,
  publishing without a verified receipt returns 402.
- **Pump.fun is prepared, not implemented.** The status endpoint reports
  `available: false`; the launch endpoint returns 501 `NOT_IMPLEMENTED`. At the
  time of that pass the studio showed the required settings and a disabled
  control. No API is called and no transaction is built.
- **UI.** `/studio/profile` links and unlinks a wallet; `/studio/new` shows the
  fee panel, SPL token association and the Pump.fun panel; `/news/[slug]` shows
  server-verified token metadata and an explorer link, marked as context rather
  than endorsement.
- **Update (11 December 2026).** The Pump.fun panel was removed from the editor.
  Only the internal 501 stub remains for compatibility. `/studio/new` now shows
  a Meteora launch entry, and `/studio/tokens` is the single launch workspace.
  It stays in a labelled preview state until a Devnet PoolConfig exists and
  `SOLANA_DBC_ENABLE_CREATE` is deliberately turned on.
- **Devnet DBC activation prepared, not executed (11 December 2026).** Added
  `npm run dbc:config` (dry run by default; `--send --yes` required) and
  `npm run dbc:verify` (read-only policy check). The script enforces Devnet by
  genesis hash, separates the payer, partner fee claimer and leftover receiver,
  prints the exact rent/fee, and refuses an underfunded payer. No transaction
  was sent and no config address is configured; a funded Devnet payer and the
  final role addresses remain the blockers.

Verification performed:

- **26/27 Solana HTTP checks** on a production build with a temporary data
  directory: config redaction, fee requirement, Pump.fun 501, devnet USDC mint
  resolution, invalid/unknown mints, unauthenticated and bad-signature wallet
  attempts, valid wallet link, token attach and rejection, fee status, 402 fee
  gate, intent shape (treasury transfer + memo), malformed and unknown
  signatures. The single failure was the devnet airdrop: the public devnet RPC
  faucet returns `410 Gone`, and `faucet.solana.com` requires GitHub sign-in. No
  fake payment was substituted.
- **14/14 payment-verifier fixture checks** against a controlled JSON-RPC
  fixture: a correctly formed transfer verifies and unlocks publishing;
  underpayment, an unlinked fee payer, a missing memo, a failed on-chain
  transaction, a transaction predating the intent, a missing treasury, and a
  replayed signature are all rejected.
- **`npx tsc --noEmit`** clean, **`npm run brand:check`** clean, **`next build`**
  succeeds with the event routes included.
- **Event intelligence flow (local store, production build):** signup → create
  event (201, slug allocated) → public `/events/[slug]` renders the title (200)
  → `/studio/events` lists the record → marking it corrected without a correction
  entry is rejected (422) → appending a dated correction succeeds (201, state
  becomes `corrected`, timeline grows to two entries) → public page renders the
  correction. The record persists in `events.json`, and the event appears on
  `/events` and the homepage.
- **Not verified here:** a real devnet SOL/USDC payment (faucet blocked), the
  Supabase runtime path (no project or credentials), WalletConnect/mobile wallet
  transport, and Pump.fun (deliberately not implemented).

### Prompt 5 audit — verification ledger (03 December 2026)

This pass audited the event system, the Supabase event adapter and migration,
and the Solana payment path. It fixed code defects, added a committed test
suite, and separated what is genuinely tested from what still needs external
credentials or funds. It did not rebuild working functionality.

**Defects found and fixed**

- **Event discovery highlight labels were positional.** `pickHighlights`
  returned a deduplicated list of events but the UI indexed a separate label
  array, so after a duplicate was removed a card could carry the wrong label.
  The label now travels with the event.
- **Supabase event token cap did not match the local store.** The local adapter
  capped events at eight tokens; the Supabase adapter did not. Both now enforce
  the same cap before a service-role write.
- **Supabase public event reads failed silently.** A missing migration or table
  returned an empty list or `null`, which looked like "no events". Public reads
  now throw a labelled `UPSTREAM` error so the page can surface the real cause.
- **Event asset links could silently drop unknown symbols.** The Supabase
  adapter now raises a `CONFIGURATION` error naming the missing assets instead
  of creating an event with a partial asset list.
- **USDC mint defaults were wrong on testnet.** Solana testnet silently reused
  the devnet USDC mint. There is now no default testnet mint; USDC stays
  disabled until `SOLANA_USDC_MINT` is set. SOL fees remain available with only
  a treasury configured.
- **Fee environment values were not validated as decimals.** `SOLANA_FEE_SOL`
  and `SOLANA_FEE_USDC` now must be positive exact decimals within the asset's
  precision; invalid values fall back to the default with a warning instead of
  producing a bad intent.
- **The RPC URL was not tied to the configured cluster.** A custom
  `SOLANA_RPC_URL` could point at a different cluster than `SOLANA_CLUSTER`.
  Intent creation and verification now read `getGenesisHash` and compare it
  with the expected devnet/testnet/mainnet genesis hash before proceeding.
- **A verified intent whose receipt insert failed forced a new payment.**
  `markIntentVerified` now heals the missing receipt for the same signature
  (local and Supabase), and the verify route returns the recovered receipt.
  Replaying a different signature against a settled intent is still a `409`.

**A. Fully implemented and locally tested**

- Event domain, validation and local persistence: normalisation, lifecycle and
  verification vocabularies, completed-event closing dates, asset allowlist,
  timeline shape and cap, creator ownership, append-only timeline, the
  "corrected requires a correction entry" rule, and the eight-token cap.
- Event public discovery and detail routes, including the full local HTTP flow
  (signup → create → public page → studio list → reject corrected without
  evidence → append correction → public page shows it). `/events` was also
  re-fetched after this audit and returned 200 with the correct highlight
  labels.
- Supabase event row mapping (timeline order, token/asset relations, optional
  relation fallback) and the migration/schema contract (tables, enums, foreign
  keys, indexes, RLS, append-only timeline, service-role-only token writes).
- Payment verification against controlled parsed-transaction fixtures: accepted
  SOL and USDC transfers; rejected underpayment, failed transactions, missing
  confirmation, wrong fee payer, missing memo, mismatched signature, stale and
  future block times, wrong mint, and missing treasury.
- Payment settlement in the local store: one receipt per intent, idempotent
  replay, different-signature conflict, signature reuse across intents,
  recovery of a missing receipt, rejection of expired/failed intents, and
  creator ownership.
- Cluster genesis-hash mapping and refusal to mix devnet, testnet and mainnet.
  The three constants were confirmed against the live public devnet, testnet and
  mainnet RPC endpoints on 03 December 2026 (`getGenesisHash` matched exactly).
- Fee decimal parsing and fallback, and the public config rule that SOL stays
  available when only the USDC mint is missing.
- Toolchain: `tsc --noEmit`, `brand:check`, `next build` (55 pages) and
  `npm test` (19/19) all pass. The suite lives in `tests/` and runs on Node's
  built-in test runner with native TypeScript stripping and a small `@/` alias
  loader; it adds no runtime dependency.

**B. Tested with mocks or simulation only**

- The Supabase event adapter was exercised with synthetic rows, not a live
  database. Mapping and error branches are covered; SQL execution, RLS
  enforcement and PostgREST embeds are not.
- The event and payment migrations were checked as source contracts (names,
  constraints, indexes, policies), not applied to Postgres.
- Solana payment verification used captured/constructed `ParsedTransaction`
  fixtures, not responses from a real RPC.
- The local JSON stores (`publishing.json`, `events.json`,
  `solana-payments.json`) are single-process development fallbacks; they are
  not a production store and do not model multi-instance concurrency.
- The fee panel's new "USDC mint not configured" disabled state is typechecked
  and built, but was not visually exercised on a testnet deployment.

**C. Awaiting Supabase credentials**

- Required environment variables: `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the server-only
  `SUPABASE_SERVICE_ROLE_KEY`. Without the two public values the app uses the
  labelled local store; without the service-role key, token and payment writes
  throw a clear `CONFIGURATION` error.
- Apply these migrations in order to a staging project:
  `20261202090000_publishing_system.sql`,
  `20261203090000_solana_integration.sql`,
  `20261203120000_event_intelligence.sql`.
- Then verify: the profile trigger, signup, draft RLS isolation, publish,
  public reads, correction and retraction, cross-user denial, event
  create/update/timeline, event asset and token links, the
  `events_created_by_fkey` profile embed, payment intent settlement, receipt
  recovery and the service-role-only payment tables.

**D. Awaiting real devnet funds**

- The public devnet RPC faucet returns `410 Gone` and `faucet.solana.com`
  requires a GitHub session, so no real payment has settled here.
- Fund a devnet keypair externally with SOL and, for the USDC path, the
  configured devnet USDC mint. Then run the full intent → wallet sign → server
  verify → publish flow for SOL and USDC, confirm a replay returns `409`, and
  confirm a receipt can be recovered after a forced insert failure.
- Keep `SOLANA_CLUSTER=devnet` until that passes. Mainnet must be an explicit
  choice, and the new genesis-hash check will refuse an RPC that does not match
  the configured cluster.

Build output summary:

- 55 generated static pages.
- Prelisted SSG paths: `/news/[slug]` × 13, `/markets/[symbol]` × 8,
  `/topic/[slug]` × 7. Story and topic pages accept new slugs on demand and
  render without caching.
- Dynamic routes: `/`, `/news`, `/news/[slug]`, `/topic/[slug]`, `/events`,
  `/events/[slug]`, `/studio/events*`, `/rss.xml`, `/sitemap.xml`, `/login`,
  `/signup`, `/studio*`, `/api/auth/*`, `/api/studio/*`, `/api/markets`.
- First load JS shared: 103 kB; homepage 108 kB.

### Prompt 6 — Creator Studio verification ledger (03 December 2026)

This pass extended the existing publishing system rather than creating a second
one. It reused `PublishingProfile`, `Article`, `ArticleStatus`, the local file
store, the Supabase adapter and the Prompt 5 event structures. Prompt 5 routes,
tests and payment logic were not rebuilt.

**Routes added or completed**

| Route | Purpose |
| --- | --- |
| `/studio` | Authenticated dashboard with real published/draft/view/event counts, recent publications, recently edited drafts, verification queue and latest event record |
| `/studio/publications` | Searchable, filterable, sortable publication list with preview, edit, draft deletion and archive actions |
| `/studio/analytics` | Measured totals, 14-day views, unique readers, views per publication, most-read, publishing frequency, category counts and event contributions; explicit empty and `tracking: unavailable` states |
| `/studio/review` | Editor-only review queue ordered by submission time |
| `/studio/review/[id]` | Full submission with checklist, sources, private author notes and the decision form; authors cannot review their own work |
| `/studio/preview/[id]` | Private, status-labelled publication preview with editor feedback |
| `/creators` | Creator directory with search, expertise filter and featured/recent ordering, while keeping the programme terms |
| `/creators/[username]` | Public profile: display name, handle, avatar/initials, bio, self-declared expertise, location, join date, safe external links and published stories |
| `/news/[slug]` | Byline now links to the creator profile; published pages mount the view beacon |
| `/events/[slug]` | Event creator byline now links to the creator profile |

**Database and migration**

- New migration: `supabase/migrations/20261203150000_creator_studio.sql`.
- `publication_status` gains `rejected` and `archived` via `alter type … add
  value if not exists`; `removed` is retained. No second status system exists.
- Profiles gain `expertise`, `location`, `website_url`, `twitter_url`,
  `telegram_url`, `other_url`, `verification`, `verified_at` and `featured`.
  Verification is admin-controlled and never set automatically; expertise is
  labelled self-declared in the UI.
- Publications gain `publication_type`, `tags`, `featured_image_url`,
  `seo_title`, `seo_description`, `author_notes`, `submitted_at`,
  `reviewed_at`, `reviewed_by` and `review_note`, with a type check constraint.
- New tables: `publication_revisions` (immutable snapshots),
  `publication_reviews` (append-only decisions) and `publication_views`
  (privacy-safe daily reads).
- Indexes: case-insensitive unique username, featured profiles, publication
  type, pending-review queue, GIN tags, revision/review history, view
  publication/date and the unique daily view key.
- RLS: editors can read/update all publications; revisions follow publication
  visibility and only authors/editors append; reviews are readable under the
  same rule and only editors may append their own decision; view rows are
  readable only by the publication owner and are written by the service role.
- `supabase/schema.sql` mirrors the migration for fresh installs.

**API surface**

- `DELETE /api/studio/articles/[id]` — drafts and rejected submissions only.
- `POST /api/studio/articles/[id]/submit` — creator submission to review.
- `POST /api/studio/articles/[id]/archive` — author/editor archive of published
  or in-review work.
- `POST /api/studio/articles/[id]/review` — editor decision with feedback.
- `POST /api/publications/[slug]/view` — public, idempotent view beacon; always
  returns 204 so reading history cannot be probed.
- Existing `POST/PATCH/GET` article, profile, correction, retraction, token,
  event and payment routes remain in place.

**Authorisation rules**

- Identity is always derived server-side from the session; client-supplied
  creator or author IDs are never trusted.
- `requireProfile()` guards studio reads/writes; `requireEditor()` guards the
  queue and decisions.
- Ownership is enforced in both adapters: creators cannot read or edit another
  creator's draft, submit it, archive it or delete it.
- Self-review is rejected in both adapters even for editors.
- Published records cannot be deleted; they are archived, preserving revisions,
  corrections, retractions, events, assets and other creators' work.
- Profile validation lowercases and bounds usernames, caps bio/expertise/
  location, and accepts only full `http(s)` URLs (or upload paths) for socials
  and avatars. Public creator projections never include email or auth data.

**Analytics honesty**

- No modelled audience, inferred payouts or invented popularity score remains
  in the studio. The old demo traffic/payout arrays were removed from the
  dashboard.
- Counts come from recorded reading events. `views` are daily reading sessions;
  `uniqueReaders` are distinct daily hashes. The UI says so.
- Duplicate visits on the same UTC day are not double-counted; known bots and
  preview crawlers are ignored.
- When the Supabase migration/service role is missing, analytics render an
  explicit `tracking: unavailable` state rather than illustrative numbers.

**Verification performed**

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm run brand:check                             # passed
npm test                                        # 23/23 passed
cmd /c "npm run build"                          # exit 0, 54 static pages
```

- New committed suite `tests/creator-studio.test.ts` covers profile
  validation/sanitisation, publication metadata bounds and tag normalisation,
  username conflicts, cross-creator edit denial, submit/review state,
  self-review denial, published-edit revision history, draft deletion isolation,
  creator directory projections (no email, fixtures unverified), archive, and
  view tracking (counted → duplicate → automated).
- Production build includes `/creators`, `/creators/[username]`,
  `/studio/analytics`, `/studio/publications`, `/studio/preview/[id]`,
  `/studio/review`, `/studio/review/[id]` and `/api/publications/[slug]/view`.
- Production smoke test on a fresh build: `/creators` 200,
  `/creators/adanwosu` 200, a published fixture article 200, `/events` 200,
  `/studio` redirects to login (307), and the view beacon returns 204.
- The build logs the existing `@next/swc-win32-x64-msvc` warning and falls back
  to WASM; `cmd /c "npm run build"` exits 0. PowerShell direct invocation can
  report a non-zero code because it treats the native stderr warning as an
  error record.

**Limitations and pending configuration**

- Supabase is still not configured in this workspace, so the new migration and
  RLS policies have not been executed against a live database. Apply migrations
  in order:
  `20261202090000_publishing_system.sql`,
  `20261203090000_solana_integration.sql`,
  `20261203120000_event_intelligence.sql`, then
  `20261203150000_creator_studio.sql`.
- Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` and `MOSPHER_VIEW_SALT`. Without the service role,
  view writes and Supabase analytics report `tracking: unavailable`.
- Real devnet payment settlement is still blocked: the public faucet returns
  `410 Gone` and `faucet.solana.com` needs a GitHub session. The Prompt 5
  outstanding items remain exactly as listed in its ledger.
- Local profiles, publications, events and views use single-process JSON files
  under `MOSPHER_DATA_DIR`; this is a development fallback, not a production
  store.
- Visual QA at true ≥1280 px and 320–375 px widths is still limited by the
  in-app browser viewport.

### Prompt 7 - Monetisation verification ledger (03 December 2026)

**What was added**

- **Configurable service catalogue** (`lib/monetisation/config.ts`,
  `repository.ts`, `validation.ts`). Each service carries `key`, `name`,
  `description`, `purpose`, `enabled`, `mandatory`, `publicationTypes`, explicit
  SOL/USDC prices and optional `placement`/`durationDays`. Feature code reads the
  catalogue; no price is hardcoded in a page or route. The existing publication
  fee is now the catalogue entry `publication_fee`.
- **One payment ledger.** `publication_payment_intents` and
  `publication_payments` were extended with `purpose`, `campaign_id` and
  `service_key`. Legacy rows default to `publication_fee`. A single intent cannot
  settle twice and a signature can settle only one intent.
- **Checkout** at `/checkout/[paymentId]` shows purpose, reference, exact amount,
  asset, cluster, treasury, expiry, memo instructions, status and verification
  progress. `POST /api/solana/payments/[id]/verify` runs the server verifier;
  `GET /api/solana/payments/[id]` rebuilds the unsigned transaction from the
  stored intent with `buildPaymentTransaction`.
- **Server-side verification** (`lib/solana/verification.ts`) proves transaction
  existence and success, finality/confirmation, payer, treasury recipient, asset
  and configured mint, exact amount, payment-reference memo, cluster genesis
  hash, signature uniqueness and non-expiry. Receipts are written only after the
  checks pass. The browser never supplies or attests any of these facts.
- **Campaigns** (`lib/monetisation/campaigns.ts`): request → campaign +
  intent → checkout → verified payment → submit → editorial review →
  approve/reject → active window → automatic completion at `endAt`. Statuses are
  `draft`, `awaiting_payment`, `payment_confirmed`, `under_review`, `approved`,
  `active`, `rejected`, `completed` and `cancelled`. Approval requires a verified
  campaign receipt; payment still does not guarantee approval.
- **Derived sponsorship.** `lib/monetisation/public.ts` maps only approved,
  currently active campaigns onto publications. `components/site/story-card.tsx`
  renders **SPONSORED**/**PROMOTED** on homepage, newsroom, category and article
  surfaces. The self-declared `sponsored` toggle was removed and the editor forces
  `sponsored: false`, so a creator cannot buy or fake a label. Expired campaigns
  disappear automatically because activity is evaluated per read.
- **Creator surface** at `/studio/payments`: confirmed SOL/USDC totals, open
  requests, active campaigns, campaign history, payment references/signatures/
  network/amounts with explorer links, retry-payment, submit/cancel and dispute
  filing. Reads are scoped to the signed-in creator.
- **Admin surface** at `/admin/monetisation`: service pricing/enabled/mandatory
  configuration, campaign approval/rejection/suspension, payment inspection,
  dispute decisions with explicit refund state, and append-only audit history.
  Access requires the `editor` role plus `MOSPHER_ADMIN_EMAILS` when that variable
  is set. Manual review records workflow state only; it never writes a signature
  or receipt and never claims an on-chain reversal.
- **Disputes/refunds architecture.** `payment_disputes` stores kind, note,
  status, resolution, `refund_status` and `previous_intent_status`. The UI states
  that on-chain transfers are irreversible and that a refund is only recorded
  when the desk explicitly records one.

**Routes**

- Pages: `/checkout/[paymentId]`, `/studio/payments`, `/admin/monetisation`.
- Creator APIs: `POST /api/monetisation/campaigns`,
  `POST /api/monetisation/campaigns/[id]/payment`,
  `POST /api/monetisation/campaigns/[id]/submit`,
  `POST /api/monetisation/campaigns/[id]/cancel`,
  `POST /api/monetisation/disputes`.
- Admin APIs: `POST /api/admin/monetisation/services/[key]`,
  `POST /api/admin/monetisation/campaigns/[id]`,
  `POST /api/admin/monetisation/payments/[id]`,
  `POST /api/admin/monetisation/disputes/[id]`.
- Payment APIs: `POST /api/solana/payments`,
  `GET /api/solana/payments/[id]`, `POST /api/solana/payments/[id]/verify`.

**Database changes**

- `supabase/migrations/20261203200000_monetisation.sql` mirrors
  `supabase/schema.sql`:
  - `monetisation_services` (unique `key`, purpose, flags, publication types,
    JSON prices, placement, duration).
  - `sponsorship_campaigns` (publication snapshot, creator, placement, status,
    price amount/asset/base units, paid/submitted/approved timestamps, approval
    actor, rejection/cancellation reasons) plus a partial unique index that blocks
    two open placements for the same publication and placement.
  - `payment_disputes` and `monetisation_audit`.
  - `purpose`, `campaign_id`, `service_key` on both payment tables; expanded
    intent status check to `pending`, `submitted`, `confirming`, `verified`,
    `failed`, `expired`, `under_review`.
  - Indexes for campaigns, disputes, audit and campaign-linked payments.
  - RLS enabled with no browser policies: only the service role reads or writes
    monetisation rows. Public sponsored labels use a server projection.

**Environment variables**

- Existing Solana variables remain: `SOLANA_CLUSTER`, `SOLANA_RPC_URL`,
  `SOLANA_TREASURY_ADDRESS`, `SOLANA_USDC_MINT`, `SOLANA_PUBLICATION_FEE_SOL`,
  `SOLANA_PUBLICATION_FEE_USDC`, `SOLANA_PUBLICATION_FEE_REQUIRED`,
  `SOLANA_WALLET_SECRET`.
- New/used for Prompt 7: `MOSPHER_ADMIN_EMAILS` (optional comma-separated
  allowlist that narrows monetisation administration to specific editor emails)
  and the existing `MOSPHER_DATA_DIR` for local campaign/dispute/audit stores.
- Supabase still requires `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.

**Verification performed**

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm test                                        # 33/33 passed
npm run brand:check                             # passed
cmd /c "npm run build"                          # exit 0, 54 static pages
```

- New committed suite `tests/monetisation.test.ts` covers: catalogue prices and
  validation (zero, negative, over-precise amounts, duration bounds), placement
  and asset validation, campaign approval/rejection rules, active-window and
  automatic expiry, derived sponsored labels and sponsored-first ordering,
  creator-scoped campaign reads, administrator restriction and
  `MOSPHER_ADMIN_EMAILS`, and mocked SOL/USDC settlement with rejection of
  underpayment, wrong recipient, wrong asset/mint, wrong payer, wrong cluster,
  expired intent and failed transactions. Existing
  `tests/solana-verification.test.ts` and `tests/solana-payment-store.test.ts`
  continue to cover duplicate/replay and receipt uniqueness.
- Production build includes `/checkout/[paymentId]`, `/studio/payments`,
  `/admin/monetisation` and every monetisation API route.
- `next build` still logs the environment-only `@next/swc-win32-x64-msvc`
  warning and completes via WASM.

**Mocked vs live verification**

- **Mocked/controlled:** all campaign, catalogue, privacy, admin and payment
  success/failure cases run against in-process fixtures and captured RPC-shaped
  transactions. These prove the verifier's decision logic and the UI's data
  handling.
- **Live:** no real SOL/USDC transfer settled in this environment. The public
  devnet faucet returns `410 Gone` and `faucet.solana.com` requires GitHub
  sign-in. The on-chain path must be repeated with a funded devnet keypair before
  it is called verified in production.
- **Supabase:** not configured here, so the new migration, service-role writes
  and RLS have not run against a live project.

**Outstanding**

- Apply `20261203200000_monetisation.sql` after the four earlier migrations;
  confirm the status constraint change, the open-placement unique index and
  service-role-only access.
- Fund a devnet wallet and settle both a SOL and a USDC campaign payment end to
  end, then confirm duplicate-signature rejection with a real signature.
- Add Playwright coverage for campaign request → checkout → verify → submit →
  approve → visible label → expiry, plus admin denial for non-allowlisted
  editors.
- Refund execution is not implemented. Only the review/refund *state* is
  recorded; no transfer is sent back.

**Limitations**

- Local monetisation data lives in JSON under `MOSPHER_DATA_DIR`; it is a
  single-process development fallback.
- Sponsored placement is shown only on the publication's existing surfaces
  (homepage lead rail, newsroom, category and article); there is no separate
  ad-slot inventory or impression billing.
- Manual administrative actions are intentionally workflow-only. They cannot and
  do not fabricate on-chain confirmation.
- Visual QA at true ≥1280 px and 320–375 px remains limited by the in-app
  browser viewport.

### Prompt 8 - AI research and editorial intelligence verification ledger (04 December 2026)

**What was added**

- **Provider abstraction** (`lib/ai/provider.ts`, `config.ts`). Server-only
  OpenAI and Anthropic transport adapters share one interface with configurable
  model, base URL, timeout and output cap. A provider is selected only when a
  key is present; `MOSPHER_AI_PROVIDER=none` disables AI even if a key exists.
  Missing key, missing model, invalid base URL, non-HTTPS gateways and a key
  that does not match the selected provider's prefix (unless a custom gateway
  base URL is set) fail loudly as configuration errors. Keys never reach the
  browser, prompts or usage records. No endpoint or model name is invented.
- **Research workspace** at `/research`. Question, topic, asset, depth and
  source URLs; structured findings grouped as confirmed in a supplied source,
  single-source claim, conflict, unverified, missing information and AI
  interpretation. Every finding carries source ids; confirmed quotes are
  checked against the fetched text. Unknown source ids, unsupported quotes and
  invented dates/assets are dropped. With no provider, the result is a labelled
  source digest, not AI output.
- **Source safety** (`lib/ai/sources.ts`). Public http(s) only; private,
  loopback, link-local and metadata addresses are rejected before and after
  redirects. Fetches are bounded, external text is treated as untrusted data,
  and scripts/navigation are stripped. An unreadable source is recorded as
  unavailable with its error rather than replaced by a fabricated one.
- **Source comparison** (`POST /api/ai/compare`, `compareSourceDocuments`).
  Groups claims across supplied documents, marks supporting/disputing sources,
  contradictions, single-source claims, missing context and timestamps. It never
  treats repeated wording as independent corroboration and never converts a
  model confidence into proof.
- **Duplicate/related detection** (`POST /api/ai/duplicates`). Deterministic
  headline/body similarity, entities, assets, event references and timestamps
  across the creator's own drafts and published stories. Classifies exact
  duplicate, highly similar, related development, follow-up and independent
  analysis. It never auto-rejects and always links the candidate. Other users'
  unpublished drafts are excluded.
- **Summaries, claims and risk** (`POST /api/ai/summarise`, `/claims`,
  `/risk`). Extractive short/detailed summaries with takeaways, dates, entities,
  assets, developments and market relevance; factual/opinion/prediction claim
  separation with advisory assessments; sourcing, financial-promise,
  partnership, token-launch, screenshot, date, headline, urgency and
  prompt-injection indicators. Risk is separate from verification and never
  accuses. Price, volume and engagement are never evidence of truth.
- **Editor assistance** (`components/studio/editor-ai-panel.tsx`,
  `POST /api/ai/editor`). Headline proposals, summary, readability notes,
  unsupported claims, missing citations, repetitions, tags, related events and
  assets. Proposals are shown for copying or review; nothing is applied,
  rewritten or published automatically, and verification is untouched.
- **Event intelligence** (`components/studio/event-briefing-panel.tsx`,
  `POST /api/ai/events/[id]/briefing`). Chronological briefing from the recorded
  timeline and linked reporting, developments, corrections/conflicts, entities,
  assets and source gaps. The existing timeline and verification are read-only
  inputs; nothing is auto-updated.
- **Market context** (`marketContextFromSnapshot`). Reuses the existing
  CoinGecko snapshot and attaches only live figures with source and timestamp.
  Sample data is labelled unusable as evidence. Correlation is explicitly
  separated from causation.
- **Research library and draft conversion** (`/research/library`,
  `PATCH/DELETE /api/ai/research/[id]`, `POST /api/ai/research/[id]/draft`).
  Owner-scoped save, rename, reopen, search, unsave and delete. Selected findings
  become a private `research` draft with `verification: unverified`, carried
  source links, detected assets and AI provenance in author notes. It enters the
  existing submission workflow; nothing is published.
- **Usage controls** (`lib/ai/repository.ts`, `lib/ai/config.ts`). Per-user
  hourly/daily caps, cache TTL, provider timeout, output cap and source cap.
  Cache hits do not consume quota. Provider errors are recorded and fall back
  deterministically. Token and cost figures appear only when the provider
  returns usage and prices are configured.

**Routes**

- Pages: `/research`, `/research/library`, `/admin/ai`.
- Research APIs: `POST /api/ai/research`, `GET/PATCH/DELETE
  /api/ai/research/[id]`, `POST /api/ai/research/[id]/draft`.
- Analysis APIs: `POST /api/ai/compare`, `/api/ai/duplicates`,
  `/api/ai/summarise`, `/api/ai/claims`, `/api/ai/risk`, `/api/ai/editor`,
  `/api/ai/events/[id]/briefing`.
- Status/admin: `GET /api/ai/status`, `GET /api/admin/ai/usage`.
- Studio entry points: Research and Research library in `StudioShell`; the story
  editor embeds the editorial AI panel; the event editor embeds the briefing
  panel when editing an existing event.

**Database changes**

- `supabase/migrations/20261204100000_ai_research.sql` mirrors
  `supabase/schema.sql`:
  - `ai_research_sessions` (owner, title, question, topic, asset, depth,
    status, result JSON, saved flag, optional publication link).
  - `ai_research_sources` (session FK, URL, publisher, title, published/fetched
    timestamps, excerpt, word count, state, error, position).
  - `ai_analyses` (owner, kind, publication/event FKs, input hash, result JSON,
    mode, provider, model) for comparison, summary, claims, risk, duplicates,
    editor and event briefings.
  - `ai_usage` (user, task, provider, model, status, optional tokens/cost,
    error code, request hash).
  - `ai_research_publications` (research-to-publication relationship).
  - Indexes for owner/timeline, saved sessions, session sources, cache lookup,
    usage and publication links; `updated_at` trigger.
  - RLS enabled with **no browser policies**: the service role is the only
    reader/writer and every server query is owner-filtered. This deliberately
    keeps prompts, drafts and source text private.
- Local development uses `.data/ai-research.json` through `lib/ai/local-store.ts`
  when Supabase is not configured. The file store is a single-process fallback,
  not production storage.

**Environment variables**

- `MOSPHER_AI_PROVIDER` (`openai`, `anthropic` or `none`; optional).
- `MOSPHER_AI_MODEL` (required when a provider is selected; no default is
  guessed).
- `OPENAI_API_KEY` and/or `ANTHROPIC_API_KEY` (server-side only; exactly the key
  for the selected provider).
- `MOSPHER_AI_BASE_URL` (optional HTTPS-compatible gateway; localhost allowed).
- `MOSPHER_AI_TIMEOUT_MS` (default 30000; 5000-120000).
- `MOSPHER_AI_MAX_OUTPUT_TOKENS` (default 1400; 256-8000).
- `MOSPHER_AI_HOURLY_REQUESTS` (default 15; 1-500).
- `MOSPHER_AI_DAILY_REQUESTS` (default 40; 1-1000).
- `MOSPHER_AI_CACHE_TTL_MINUTES` (default 60; 0-1440).
- `MOSPHER_AI_MAX_SOURCES` (default 5; 1-8).
- `MOSPHER_AI_INPUT_PRICE_PER_MTOK` and
  `MOSPHER_AI_OUTPUT_PRICE_PER_MTOK` (optional; both or neither; no price is
  invented).
- Existing Supabase and `MOSPHER_DATA_DIR` variables are unchanged.

**Privacy and security controls**

- Every AI service and route requires an authenticated profile; admin usage
  requires the `editor` role.
- Research is owner-scoped in both adapters. Another user's session id returns
  not-found; duplicate checks never read another creator's unpublished drafts.
- External source content is wrapped as untrusted data. Instruction-like text is
  detected and flagged; it cannot override the system prompt.
- Requests and outputs are validated and bounded. Unsafe URLs are rejected,
  redirects are revalidated, quotes and source ids are checked against the
  supplied record, and draft sentences are verified before AI text is accepted.
- No AI function changes verification, publishes, deletes a publication or
  alters an event timeline. Those remain human editorial actions.
- Admin usage exposes counts, tasks, status, reported tokens and optional cost
  only; prompt bodies and research text are not returned.

**Verification performed**

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm test                                        # 62/62 passed
npm run brand:check                             # passed
cmd /c "npm run build"                          # exit 0, 63 pages
```

- `tests/ai-research.test.ts` covers research input validation, safe/private URL
  rejection, provider-off and invalid-configuration behaviour, source digest
  separation, contradictory source detection, duplicate classification and
  self-exclusion, extractive summaries and dates, claim extraction and
  contradiction, unsupported/opinion handling, risk indicators, prompt
  injection isolation, document extraction, editor suggestions, event briefing
  chronology/corrections, market context live/sample handling, AI output
  validation against source ids/quotes, JSON parsing, cost gating, local
  ownership/save/retrieve/link/delete, cache scoping, research-to-draft
  conversion and usage limits.
- Production build includes `/research`, `/research/library`, `/admin/ai` and
  every `/api/ai/*` route plus `/api/admin/ai/usage`.
- `next build` still logs the environment-only `@next/swc-win32-x64-msvc`
  warning and completes via WASM.

**Mocked vs live verification**

- **Mocked/controlled:** all automated AI cases use deterministic analysis,
  controlled provider-shaped output for interpretation tests, and local JSON
  storage. They prove validation, grounding, ownership, fallback and UI data
  contracts without a network provider.
- **Live provider:** no AI credentials are configured in this workspace, so no
  live OpenAI or Anthropic request has been exercised. Do not claim live AI
  output was tested until a provider key and an accessible model are supplied
  and the same cases are repeated against the real API.
- **Live market:** existing CoinGecko live mode was exercised in earlier
  milestones; the AI market-context test uses controlled live/sample snapshots.
- **Supabase:** not configured here, so the Prompt 8 migration, service-role
  writes and RLS have not run against a live project.

**Outstanding**

- Apply `20261204100000_ai_research.sql` after the five earlier migrations and
  confirm service-role-only access, owner filtering and the updated-at trigger.
- Configure a provider deliberately, set `MOSPHER_AI_MODEL` from the provider's
  actual model list, run a small number of live research, comparison, summary,
  claim and editor requests, and confirm timeout, rate-limit and error fallback
  behaviour against the real API.
- Add Playwright coverage for the browser flows: research -> save -> reopen ->
  select findings -> draft -> edit -> submit; editor panel proposals;
  event briefing refresh; admin usage denial for non-editors.
- Decide retention for research and source excerpts, and add a deletion/export
  policy if research is retained beyond the current owner-delete action.

**Limitations**

- No open-web search provider is configured. Research reads only the URLs the
  user supplies plus matching MOSPHER publications/events and existing market
  services. It cannot discover a source the user did not provide.
- Source independence cannot be established from domain count or repeated
  wording. Syndication and common origin remain possible.
- AI output is advisory. Verification status is always a human editorial
  decision, and the AI never publishes.
- Local AI storage is a single-process JSON fallback under `MOSPHER_DATA_DIR`.
- Visual QA at true >=1280 px and 320-375 px widths remains limited by the
  in-app browser viewport.

### Prompt 9 - Search, discovery and trending intelligence verification ledger (04 December 2026)

**What was added**

- **Server-side search corpus** (`lib/discovery/search.ts`,
  `lib/discovery/data.ts`). Built only from `getPublishedStories()`,
  `getEvents()`, the public creator directory, the CoinGecko market snapshot,
  the DexScreener watchlist, the existing `lib/content/topics` desks and a small
  set of real site pages. Drafts, review notes and private profile fields never
  enter the corpus. Each document carries a real href, provenance label,
  verification state, optional sponsored flag and normalised search text.
- **Deterministic relevance**. Exact title 70, title prefix 46, title substring
  32, description 11, tag 12, meta 6; per-token matches add title/description/meta
  scores plus body matches, with an all-token and phrase bonus. Query
  normalisation is accent- and case-insensitive, control characters are stripped,
  duplicate tokens are removed and the query is bounded to 120 characters.
  Price, view count and sponsorship never contribute to search relevance.
- **Search API** (`GET /api/search`). Parses `q`, `type`, `topic`, `sort`, `page`
  and `limit`; rejects overlong queries with 422; clamps page size to 30 and page
  to 500; returns grouped counts, hits, suggestions and an honest notice. A
  best-effort in-process limiter allows 90 requests per minute per hashed caller
  key and returns 429 with `Retry-After`. Responses are public and edge-cacheable
  for 15 s with stale-while-revalidate; client data is never stored.
- **Header search** (`components/site/search-dialog.tsx`). Ctrl/Cmd+K and `/`
  open the dialog; 240 ms debounce; suggestions grouped by story, event, asset,
  creator, desk and page; ArrowUp/ArrowDown/Enter navigation; focus trap; Escape;
  recent searches in localStorage with remove/clear; “Search all” hands off to
  the shareable results page.
- **Search results page** (`/search`, `components/discovery/search-results.tsx`).
  Server-rendered first result set; 320 ms debounced as-you-type updates; kind
  buttons with per-kind counts; desk filter; relevance/newest sort; clear action;
  progressive “Load more” keeps the shareable URL on page 1; results label
  sponsored placements and verification state; dedicated empty, loading and
  error states; `noindex` because query strings are unbounded.
- **Discovery feed** (`lib/discovery/data.ts`, `/discover`). Trending stories,
  developing events, market movers, Solana tokens, featured creators and
  editorial picks, plus desk navigation and an on-page methodology section.
  Every list states its inputs and links to the underlying record.
- **Transparent ranking** (`lib/discovery/ranking.ts`). Weighted,
  deterministic scores with per-signal detail; no raw view or price sort.
  Sponsored and retracted stories are excluded from algorithmic story trending.
  When readership is unreadable the model renormalises and says so rather than
  counting zero views. Sample CoinGecko or fixture DexScreener values are never
  ranked as live trending. Weights can be overridden with
  `MOSPHER_DISCOVERY_WEIGHTS` (JSON; missing groups/keys inherit defaults and each
  group is renormalised to 1).
- **Editorial picks** (`lib/discovery/editorial*.ts`,
  `components/studio/editorial-pick-manager.tsx`, `/studio/editorial`). A
  separate, human-selected layer. Editor role is re-checked on every request;
  only a currently published, non-sponsored, non-retracted story can be picked;
  notes are capped at 280 characters and positions at 0-999. Picks never change
  verification, publication status or the algorithmic score, and are visibly
  labelled on `/discover` and the homepage.
- **Homepage integration** (`components/home/discovery-spotlight.tsx`,
  `components/home/featured-creators.tsx`, `app/(marketing)/page.tsx`). Trending
  reporting, editorial picks, market movers, Solana tokens, ranked developing
  events and featured creators are woven into the existing light editorial page
  without changing the design language.
- **Navigation and crawl policy**. “Discover” added to the primary nav and
  footer; “Search the record” added to the footer; `/discover` added to the
  sitemap; `/search` disallowed in `robots.ts` and marked `noIndex`.

**Default ranking weights**

| Group | Weights |
| --- | --- |
| Stories | recency 0.34 · readership 0.24 · engagement 0.14 · source quality 0.16 · event activity 0.12 |
| Events | recency 0.34 · timeline depth 0.20 · sources 0.16 · linked reporting 0.16 · ongoing 0.14 |
| Assets | market cap 0.35 · 24h volume 0.35 · absolute 24h move 0.30 |
| Solana tokens | liquidity 0.38 · 24h volume 0.30 · market cap 0.20 · absolute 24h move 0.12 |
| Creators | publishing frequency 0.30 · readership 0.25 · engagement 0.15 · consistency 0.20 · source trail 0.10 |

Readership signals are log-normalised; recency uses a half-life; engagement is
unique readers over views, never a manufactured metric. Price and volume are
market context only and never evidence that a report is true. No causal link
between a story and a price move is asserted.

**Routes**

- Pages: `/search`, `/discover`, `/studio/editorial`.
- Public API: `GET /api/search`.
- Editorial API: `GET/POST/DELETE /api/studio/editorial-picks`.
- Existing routes reused: `/news/[slug]`, `/events/[slug]`,
  `/markets/[symbol]`, `/markets#tokens`, `/creators/[username]`,
  `/topic/[slug]`.

**Database changes**

- `supabase/migrations/20261204120000_discovery_editorial.sql` mirrors
  `supabase/schema.sql`:
  - `editorial_picks` (`publication_id` optional FK, unique `slug`, bounded
    `note`, bounded `position`, `active`, `created_by` FK, timestamps).
  - `editorial_picks_active_position_idx` and `editorial_picks_publication_idx`.
  - `updated_at` trigger using the existing `public.touch_updated_at()`.
  - RLS enabled with **no browser policies**; only the service role reads or
    writes. The API layer additionally requires an editor profile, so a creator
    cannot label their own story as an editorial pick.
- No other table was added or altered. Search and discovery reuse existing
  publication, event, creator, market and view records.
- Local development uses `.data/discovery.json` when Supabase is not configured.
  It is a single-process fallback, not production storage.

**Data sources, caching and rate limits**

- Stories, events, creators and desks: existing MOSPHER repositories and the
  public event projection.
- Market movers: existing CoinGecko snapshot (`mode: live | sample`). Only
  `live` data is ranked; sample data produces a notice or empty state.
- Solana tokens: existing DexScreener watchlist (`mode: live | fixture`). Only
  live pairs are ranked.
- Readership: existing privacy-preserving publication view store. When the
  service role is absent, the notice says readership is unavailable.
- Search API: 15 s edge cache, 90 requests/minute best-effort per process. A
  multi-instance deployment should apply the same policy at the CDN/WAF.
- Discovery/editorial reads remain dynamic; editorial responses are `no-store`.

**Verification performed**

```bash
node node_modules/typescript/bin/tsc --noEmit   # clean
npm test                                        # 88/88 passed
npm run brand:check                             # passed
cmd /c "npm run build"                          # exit 0, 65 pages
npx playwright test                             # 18 passed, 1 skipped
npm run coingecko:verify                        # PASS: pro, ping, 8 assets, 21,071 active
```

`tests/discovery.test.ts` adds 22 cases:

1. Global search returns categorised results across the public corpus.
2. Article search finds published reporting by title and body.
3. Event search returns the event record, not market data.
4. Asset and Solana token search resolve to real instrument pages.
5. Creator search finds the public profile by handle and expertise.
6. Autocomplete suggestions are bounded and carry kind plus href.
7. Kind/topic filters and newest sorting are deterministic; group counts stay
   complete.
8. Topic navigation from a desk label resolves to tagged records.
9. Progressive pagination is deterministic.
10. Empty searches return a notice rather than fabricated results.
11. Request parsing strips control characters, rejects overlong queries and
    clamps limits.
12. Trending stories exclude sponsored/retracted records and report missing
    readership honestly.
13. Recorded readership changes story order without inventing engagement.
14. Developing-event ranking only includes ongoing records and rewards timeline
    depth.
15. Asset ranking weighs size and activity, never raw price alone.
16. Token ranking puts liquidity and volume ahead of a thin high price.
17. Creator ranking uses recorded activity and is deterministic.
18. Ranking weights are configurable and normalise back to one.
19. Editorial picks only accept published records and remain a separate ordered
    store.
20. Search results preserve the sponsored label instead of hiding it.
21. The editorial-pick migration is server-owned with RLS and no browser
    policies.
22. Progressive load-more requests the next page but keeps the shareable URL on
    page one, so appended rows are never a duplicate of page one.

Browser checks against the production build observed no console errors and
confirmed: `/discover` renders all sections, live CoinGecko/DexScreener modes,
readership/editorial notices, desk links, desk browsing and methodology;
`/search?q=solana` renders 14 matches (12 on the first page), kind filters
narrow to the correct subset, and typing “validator” debounces and syncs `q`.
“Load more” appended the remaining 2 rows with no duplicate page-one rows and
left the shareable URL on page one. Ctrl/Cmd+K opened the header dialog,
`solana` returned 8 grouped suggestions, ArrowDown/ArrowUp moved
`aria-activedescendant` through the rendered order, Escape closed the dialog and
restored scroll, and recent searches could be removed individually and cleared.
A forced 429 from the in-process limiter surfaced the error panel and message
with a working “Try again” action. Unauthenticated
`GET/POST/DELETE /api/studio/editorial-picks` returned 401; a 121-character query
returned 422; blank queries returned a notice. Selecting a suggestion opened
`/news/solanas-consumer-payments-stack-is-quietly-maturing`.

**Live versus controlled verification**

- **Live network:** CoinGecko and DexScreener both reported live modes during the
  local production run, so ranking and labelling were exercised with real
  responses. They remain third-party services with no availability guarantee.
- **Controlled:** all 22 automated discovery cases use deterministic fixtures and
  local stores. They prove validation, scoring, ordering, sponsorship exclusion,
  persistence and migration contracts without depending on the network.
- **Supabase:** not configured here, so the new migration and service-role
  editorial writes have not run against a live project. The API’s unauthorised
  path and the migration’s RLS/no-policy contract were verified.
- **Mobile:** responsive classes were audited and the available viewport was
  screenshotted; true 320-375 px and >=1280 px visual QA remains limited by the
  in-app browser.

#### Prompt 9 continuation — Playwright and migration verification (05 December 2026)

This pass added committed end-to-end coverage and the migration verification
tooling. It did not change application behaviour. The local file-backed backend
is used and labelled as such; the live Supabase path is still blocked.

**Added**

- `@playwright/test` (`^1.65.2`) and `playwright.config.ts`. The default run
  builds the app, starts a production server on `127.0.0.1:3200` (port 3200
  avoids the earlier session's stale server on 3100), uses one worker, the
  installed system Chrome (`channel: 'chrome'`; `E2E_CHANNEL` can switch to
  `msedge`), and an isolated `MOSPHER_DATA_DIR=.e2e-data`.
- `e2e/global-teardown.ts` removes only the `.e2e-data` directory. The local
  suite cannot read or delete the developer's `.data/` store.
- The web server environment explicitly blanks `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`, so a
  developer's `.env.local` cannot silently point the local editorial suite at a
  real project. Next does not override keys already present in the environment,
  and the app treats empty strings as unset.
- Scripts: `test:e2e` (build + full suite), `test:e2e:headed`,
  `test:e2e:local` (the 18 local cases against an existing build) and
  `test:e2e:supabase` (only the credentialed spec).
- `scripts/check-supabase-schema.mjs` (`npm run supabase:verify`) checks the 28
  tables created by the nine migrations, the `editorial_picks` column contract,
  anonymous read/write refusal, service-role insert/update/delete and the
  `updated_at` trigger. It prints pass/fail labels, never keys, exits 2 when the
  three server-side variables are absent, and exits 1 on any schema, grant or RLS
  failure. It uses bounded row reads because `HEAD` can report a missing table as
  present.
- `supabase/checks/discovery_editorial_checks.sql` is a read-only SQL check for
  migration history, columns, indexes, trigger/function, RLS enablement, policy
  list (expect zero rows) and grants. It must be run in the Supabase SQL editor
  or `psql`.

**Playwright results**

```bash
npm run test:e2e   # build + 18 passed, 1 skipped, 0 failed (43.9 s)
```

**Lint:** this repository has no ESLint configuration or `lint` script, so
`npm run lint` exits 1 with “Missing script: lint”. No linter was added in this
pass. `tsc --noEmit`, `brand:check` and `next build` are the available static
gates.

- Search: keyboard-open dialog, grouped suggestions, ArrowDown, Escape, option
  navigation, empty query, results page, kind filter with shareable URL,
  load-more without duplicates, empty state and recoverable API failure.
- Discovery: every section and methodology, editorial labelled/empty state,
  primary-nav navigation to `/discover` and a desk archive, honest availability
  notices and no `NaN`.
- Editorial manager (local backend): anonymous redirect plus 401 on GET/POST/
  DELETE; ordinary creator denied the page and API with 403; editor adds a pick,
  the row is read back from `.e2e-data/discovery.json`, the note appears on
  `/discover` and the homepage, removal deletes the row and both public surfaces
  stop showing it; an unpublished slug is rejected with 422.
- Rate limits: a deterministic route-level 429 shows useful copy and a working
  retry, and the spec proves exactly one request is made (no retry storm) after
  a 2.5 s wait. The real in-process limiter was forced earlier in browser QA.
- Ownership: a second creator cannot read, patch or delete the first creator's
  draft (403/404); the owner can, and cleans the record up.

The one skipped test is `e2e/supabase-editorial.spec.ts`. It is gated on
`E2E_BASE_URL`, the six `E2E_SUPABASE_*` values, a published pick slug and
`E2E_SUPABASE_ALLOW_WRITE=true`. It is reported as **skipped/blocked**, never as
passed. It exercises UI sign-in as a staging editor, service-role row
verification, anonymous RLS refusal, public `/discover` and homepage visibility,
removal, key-leak checks and before/after row restoration. It refuses to run
without the explicit write flag so it cannot be aimed at production by accident.

**Failures found in the new tests (all test-side)**

- `getByLabel('Password')` also matched the “Show password” button; specs now
  target `#auth-password`, `#auth-email` and `#auth-name`.
- The anonymous editorial request is redirected by `app/studio/layout.tsx` to
  `/login?next=/studio`; the page-level `/studio/editorial` redirect never runs.
  The assertion now accepts the layout redirect.
- Two honest empty/error messages render as both a heading and body copy; the
  assertions use `.first()` or a scoped locator instead of strict mode.
- A hyphenated `zzzz-no-record-987654` is **not** an empty query: `no` and
  `record` are legitimate tokens and matched 31 published records. The empty
  state is now tested with a single nonsense token (`zzzzxqjv987654`). This was
  a test-design error, not a search defect.

**Migration status — BLOCKED, not applied**

`supabase/migrations/20261204120000_discovery_editorial.sql` has **not** been
applied anywhere. This environment has no `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, database URL,
access token, Supabase CLI/config, Docker or linked project. No migration was
run, reset or simulated, and no live database was touched.

Exact manual steps once a staging project and credentials exist (names only;
never commit values):

```bash
npx supabase login
npx supabase link --project-ref <staging-project-ref>
npx supabase db push
npx supabase migration list --linked      # expect seven versions, newest 20261204120000
npm run supabase:verify                   # table/column/RLS/trigger/round-trip checks
```

Then open `supabase/checks/discovery_editorial_checks.sql` in the staging SQL
editor and confirm: `editorial_picks` exists with the expected columns and two
indexes, RLS is enabled, the policy query returns zero rows, and the
`updated_at` trigger points at `public.touch_updated_at()`. Do not run
`db reset` on a project holding real data.

For the credentialed browser suite, export the staging values in the shell
(Playwright does not read `.env.local`) and run:

```bash
E2E_BASE_URL=https://<staging-app>
E2E_SUPABASE_URL=https://<staging-ref>.supabase.co
E2E_SUPABASE_ANON_KEY=<staging anon key>
E2E_SUPABASE_SERVICE_ROLE_KEY=<staging service-role key>
E2E_SUPABASE_EDITOR_EMAIL=<dedicated staging editor>
E2E_SUPABASE_EDITOR_PASSWORD=<that account's password>
E2E_SUPABASE_PICK_SLUG=<currently published, non-sponsored slug>
E2E_SUPABASE_ALLOW_WRITE=true
npm run test:e2e:supabase
```

On PowerShell use `$env:NAME='value'` for each line. Keep the service-role key
server-side, use only a dedicated staging project, and restore or remove the
probe row afterwards (the spec attempts this in `finally`).

**What remains unverified**

- Applying the seventh migration, its SQL execution, live indexes/trigger and
  the actual RLS policy list.
- Supabase-backed editorial add/remove, public `/discover` and homepage rails,
  editor account behaviour, owner isolation and service-role isolation against
  Postgres/PostgREST (as opposed to the local adapter).
- Key-leak scanning against a Supabase-configured production bundle. The
  07 December build was scanned: no `sb_secret_` value and no `postgres://` URI
  appears in `.next/static`; only the public URL/publishable key are inlined, as
  expected.
- Real mobile/wide-desktop visual QA and Lighthouse on the new routes.

#### Supabase blocker inspection — 05 December 2026

Read-only inspection. No secret value was printed, and no database write,
migration, reset or drop was attempted.

| Check | Result |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Not configured.** Absent from Process, User and Machine environment scopes and from `.env.local`; `.env.example` contains only the empty placeholder. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Not configured.** Same result. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Not configured.** Same result; no value was read or printed. |
| Supabase CLI | **Not installed** on `PATH` and not present in `node_modules/.bin`. |
| Project link/config | No `supabase/config.toml`, no `supabase/.temp/project-ref`, no `.supabase` directory. |
| Docker / Vercel project | Docker is not on `PATH`; no `.vercel/project.json` or `vercel.json`. |
| Migration history | **Cannot query.** There is no project ref, database URL or access token, so `supabase_migrations.schema_migrations` cannot be read. No migration was applied by this session. |
| Build artefacts | No real `https://<ref>.supabase.co` URL and no JWT-like key in `.next`. The `supabase.co` matches are the `@supabase/ssr` wildcard and documentation links; `sb_publishable_`/`sb_secret_` matches are the library's prefix checks, not key material. |
| Database writes | **None.** No editorial row was created, updated or deleted. |

`.env.local` contains only `MOSPHER_AI_PROVIDER`, `MOSPHER_AI_MODEL` and
`OPENAI_API_KEY`. It has no Supabase entries; the AI key is unrelated to this
check and was not printed.

**Exact values required**

| Value | Where to configure | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` for local runs; the staging/production deployment environment otherwise | Public project URL, normally `https://<project-ref>.supabase.co`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same as above | Public anon or publishable key. It is safe to ship to the browser but should stay environment-specific. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side environment only | Bypasses RLS. Never prefix it with `NEXT_PUBLIC_`, never import it into a client component and never commit it. |
| `SUPABASE_ACCESS_TOKEN` or an interactive `npx supabase login` | Shell or CI secret store | Used only by the Supabase CLI, not by the Next.js app. |
| `SUPABASE_DB_URL` | Shell or CI secret store, optional when the project is linked | Direct Postgres connection string. Never commit it. |
| Project ref | Non-secret argument to `supabase link` | Find it in the Supabase project URL/settings. |

For the gated browser proof, also export `E2E_BASE_URL`, the six
`E2E_SUPABASE_*` values and `E2E_SUPABASE_ALLOW_WRITE=true` as shown above.
Playwright does not read `.env.local`; export them in the shell or CI job.

**Safest migration sequence (do not reset)**

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase migration list --linked      # read-only: compare local and remote history
npx supabase db push                      # applies only pending migrations; no reset
npx supabase migration list --linked      # expect seven versions, newest 20261204120000
npm run supabase:verify                   # read-only table/column/RLS/trigger checks
```

Then run `supabase/checks/discovery_editorial_checks.sql` in the SQL editor and
confirm `editorial_picks`, its two indexes, RLS enabled and zero policies.

If `migration list --linked` shows the schema already exists but history is
empty, do **not** run `db reset`. Verify the schema first and, only for versions
whose objects are already present, record them with
`npx supabase migration repair --status applied <version>`. Then apply the
remaining migration. `db push` does not reset the database, but it executes the
pending migration SQL; review it and take a project backup before the first live
run.

**Result:** still **blocked**, not passed. Live creation/removal, public
persistence, RLS, editor permissions, owner isolation and service-role isolation
remain unverified until the values above are configured in a staging project.

**Outstanding**

- Apply `20261204120000_discovery_editorial.sql` after the six earlier
  migrations and verify editor-only writes, service-role reads and the updated-at
  trigger against a live Supabase project. Exact commands are in the
  continuation ledger above; this step is **blocked**, not done.
- Create an editor profile in staging, add/remove a pick, and confirm the public
  board and homepage pick rail update without a rebuild.
- Run Lighthouse/browser checks at true 320-375 px and >=1280 px.
- Run `npm run test:e2e:supabase` once the staging credentials and write gate
  exist. It is currently skipped. Also scan a Supabase-configured production
  bundle/server log for key leakage; the local suite checks HTML/API responses
  but not a live deployment.
- If search volume grows, replace the in-process limiter with a shared store and
  consider a dedicated search index; the current corpus is intentionally small
  and rebuilt from published records per render.

**Limitations**

- Search is lexical, not semantic. It does not infer synonyms or questions, and
  it deliberately excludes drafts, private notes and unpublished events.
- The corpus is rebuilt from public repositories on demand; it is not a separate
  search service or a historical index. A deleted/archived record disappears on
  the next render, which is correct for visibility but means no historical search
  snapshot.
- Editorial picks are optional. With none active, `/discover` shows a labelled
  empty state; the algorithmic lists remain independent.
- Readership ranking depends on the publication view store being readable. When
  it is not, the order uses the remaining signals and says so.
- CoinGecko and DexScreener are external services. Their live values can change
  between renders and their availability is not guaranteed.
- Local discovery storage is a single-process JSON fallback under
  `MOSPHER_DATA_DIR`.
- The in-app browser cannot reliably emulate true phone or wide-desktop widths.

#### CoinGecko Analyst/Pro API integration - 05 December 2026

Prepared the existing single CoinGecko integration for a paid Analyst/Pro key
without adding a second API configuration or changing UI behaviour.

- **One key, one resolver.** `lib/coingecko.ts` now exports
  `resolveCoinGeckoApiConfig()`. `COINGECKO_API_KEY` remains the only key
  variable. `COINGECKO_API_TIER` selects the matching endpoint:
  - `demo` (default) → `https://api.coingecko.com/api/v3` with
    `x-cg-demo-api-key`;
  - `pro` / `paid` / `analyst` → `https://pro-api.coingecko.com/api/v3` with
    `x-cg-pro-api-key`;
  - no key → keyless public host, no auth header.
- **Server-only.** The resolver and every fetch stay in `lib/coingecko.ts`,
  which is imported only by server modules. No key or auth header is serialised
  into HTML, an API response or a client bundle.
- **Same endpoints.** `/coins/markets` and `/global` are unchanged, so the
  market table, ticker, asset pages, discovery and `/api/markets` keep working.
- **Verification command.** `npm run coingecko:verify` loads `.env.local` with
  `--env-file-if-exists`, prints only the tier and host, and calls `/ping`,
  `/coins/markets` and `/global`. Exit 0 = pass, 1 = failure, 2 = no key.
- **Unit coverage.** `tests/coingecko.test.ts` checks keyless, demo,
  pro/paid/analyst and whitespace/missing-key cases. `npm test` is now 88/88.
- **Regression.** `npm run test:e2e` remains 18 passed, 1 skipped (the Supabase
  spec), and `next build` still emits 65 pages.

Local configuration (never committed):

```bash
# .env.local
COINGECKO_API_KEY=<your Analyst/Pro key>
COINGECKO_API_TIER=pro
```

Then run `npm run coingecko:verify`, start the app and inspect `/api/markets`,
`/markets` and `/markets/[symbol]`. The `X-Data-Mode: live` header and the
`Live · CoinGecko` badge confirm the paid path.

**Status: verified against the paid Analyst endpoint - 05 December 2026.** With
`COINGECKO_API_KEY` and `COINGECKO_API_TIER=pro` set in `.env.local`,
`npm run coingecko:verify` reported:

```text
CoinGecko endpoint: pro (pro-api.coingecko.com)
PASS ping: (V3) To the Moon!
PASS /coins/markets: 8 tracked assets (BTC, ETH, BNB, SOL)
PASS /global: 21071 active cryptocurrencies
```

A production rebuild then served `/api/markets` with HTTP 200,
`X-Data-Mode: live`, `mode: live`, 8 assets and a fresh `updatedAt`; `/markets`,
`/markets/btc`, `/markets/sol`, `/markets/eth` and `/` returned 200 with live
CoinGecko attribution. The key did not appear anywhere in `.next` (0 matches).
The key is valid until 31 December 2026; plan renewal or a labelled sample
fallback before then. Never commit the key or paste it into chat.

### Prompt 10 - Platform integration and readiness audit (05 December 2026)

This pass started from the Prompt 9 build (88/88 unit, 65-page build, 18 local
Playwright cases) and re-checked the whole platform rather than assuming the
documented state. Prompt 1-9 security policies and visual decisions were kept.

#### Audited and confirmed

- **Auth and ownership.** `requireProfile`, `requireEditor` and
  `requireAdministrator` gate studio, review, monetisation and AI routes in the
  repository layer. Ownership filters are applied to every article read/write;
  cross-user reads return not-found, not another creator's record.
- **Drafts and private data.** Drafts are excluded from the public story
  projection, `/news`, search, `/discover`, the sitemap and RSS. Retracted
  records keep their notice and are excluded from the feed.
- **RLS and service role.** The Supabase adapter uses the anon client for public
  reads and the service-role client only on the server for verified wallet
  links, token metadata, payments and administrative writes. Migrations remain
  additive; no policy was weakened to make a test pass.
- **Payments.** `/api/solana/payments/[id]/verify` re-reads the chain and checks
  the signature, recipient, amount, mint, payer, memo, cluster and confirmation
  state, with replay protection in the payment store. Payment status is never
  taken from the client.
- **AI.** Provider calls, usage accounting and persistence are server-side and
  owner-scoped; output is advisory and cannot publish, verify or retract.
- **Search and discovery.** The corpus is published-only, bounded and
  rate-limited; ranking is deterministic and excludes sponsored/retracted
  stories from algorithmic trending.
- **SEO.** Titles, descriptions, canonicals, OG/Twitter metadata, JSON-LD,
  sitemap and robots are present; drafts and `/search` are noindex. JSON-LD is
  the only `dangerouslySetInnerHTML` use and is serialised from server data.

#### Defects found and fixed

1. **`/markets#tokens` had no target.** The header, footer, search corpus and
   homepage linked to it, but `/markets` had no `#tokens` section. Added a
   Solana watchlist section using the existing `TokenBoard` and the cached
   DexScreener snapshot, with live/sample labels and DexScreener attribution.
2. **Market surfaces ignored creator publications.** `/markets` and
   `/markets/[symbol]` built related reporting from fixture `stories` only.
   Both now use `getPublishedStories()`; asset pages remain prerendered with a
   60-second ISR window, so a new article appears without a rebuild.
3. **DexScreener coverage ignored creator publications.** `lib/dexscreener.ts`
   now resolves related stories/events from the published corpus and is wrapped
   in React `cache()`.
4. **`/rss.xml` was missing.** Added an XML-escaped RSS 2.0 route for up to 50
   published stories, excluding retracted records, with a 5-minute cache.
5. **Soft 404s on asset tickers.** An interim `force-dynamic` change made
   unknown/uppercase tickers return HTTP 200 with a not-found body because the
   route has a `loading.tsx` boundary. Restored `generateStaticParams` +
   `dynamicParams = false` + 60-second ISR; added a middleware 308 redirect for
   uppercase tickers. Unknown tickers now return a real 404.
6. **Hardcoded masthead date.** Replaced "Wednesday, 02 December 2026" with a
   server-computed edition date passed as a string, so it refreshes with the
   market-data window and cannot mismatch on hydration.
7. **`supabase:verify` ignored `.env.local`.** The npm script now loads it with
   `--env-file-if-exists`, matching `coingecko:verify`; the missing-config
   message no longer tells the operator to run a different command.

#### Verification performed

- `node node_modules/typescript/bin/tsc --noEmit` exit 0.
- `npm test` 88/88.
- `next build` exit 0, 65 pages. `/markets` and `/markets/[symbol]` are ISR at
  30 s; `/rss.xml` is present.
- `npx playwright test` 24 passed, 1 skipped (`supabase-editorial`).
- New `e2e/public-surfaces.spec.ts` covers the markets watchlist anchor, asset
  attribution/reporting/lowercase canonical redirect, article source trail,
  event timeline, RSS XML and mobile navigation.
- CoinGecko key scan: 0 occurrences under `.next`, 0 in other workspace files;
  only gitignored `.env.local` holds it.
- `npm run brand:check` pass. `/api/markets` returned `mode: live`.

#### Remaining external blockers (not claimed as verified)

- **Supabase:** no URL/anon/service-role key, CLI, linked project or database
  access. The seventh migration
  `supabase/migrations/20261204120000_discovery_editorial.sql` is still
  unapplied. RLS, auth, persistence and service-role isolation have not run
  against Postgres.
- **Solana:** no funded devnet wallet; verification is proven against controlled
  RPC fixtures, not a settled transfer. Mainnet remains off.
- **AI:** no provider key; the deterministic digest/checks are the verified path.
- **CoinGecko:** the paid key expires 31 December 2026; renew it or ship a
  clearly labelled sample fallback.
- **Lint:** no ESLint config or `lint` script exists.
- **Visual QA:** true 320-375 px and >=1280 px layouts were not screenshotted
  this pass.

## 6. Known issues and environment notes

1. **`@next/swc-win32-x64-msvc` fails to load** in this sandbox ("not a valid
   Win32 application"). Next falls back to the WASM compiler and the build
   succeeds, only slower. This is an environment artefact, not a repo defect:
   reinstall dependencies on a normal machine to restore the native binary.
2. **`package-lock.json` has not been exercised by a clean `npm ci`** on a
   normal connection. Do that once before relying on it in CI.
3. **Supabase is not configured in this environment.** The migrations and client
   adapter are written but have not run against a live project. Apply
   `supabase/migrations/20261202090000_publishing_system.sql`,
   `supabase/migrations/20261203090000_solana_integration.sql`,
   `supabase/migrations/20261203120000_event_intelligence.sql`,
   `supabase/migrations/20261203150000_creator_studio.sql`,
   `supabase/migrations/20261203200000_monetisation.sql`,
   `supabase/migrations/20261204100000_ai_research.sql` and
   `supabase/migrations/20261204120000_discovery_editorial.sql`, set
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the
   server-only `SUPABASE_SERVICE_ROLE_KEY`, then repeat publishing, wallet-link,
   token-attach, event create/timeline, payment verification, campaign
   payment/approval, AI research persistence and owner-scoped reads before
   trusting that path.
4. **The local file store is a development fallback, not production storage.**
   It writes JSON documents under `MOSPHER_DATA_DIR` (default `.data/`), including
   `publishing.json`, `events.json`, `solana-payments.json` and
   `ai-research.json`, with a process-local write queue. It will not survive
   multi-instance deployment and its httpOnly cookies are intentionally
   non-Secure because the fallback is served over local HTTP.
5. **Automated coverage is mixed: unit suites plus a partial Playwright suite.**
   `npm test` runs 88 committed Node tests for event validation and persistence,
   Solana payment verification and settlement, fee/cluster configuration,
   Supabase schema contracts, the Creator Studio workflow (profile validation,
   ownership, review, revisions, deletion and view dedupe), monetisation
   (catalogue, campaign lifecycle, sponsored visibility/expiry, privacy, admin
   restriction and mocked SOL/USDC settlement), AI research (grounding,
   comparison, duplicates, summaries, claims/risk, editor/event/market cases,
   prompt injection, provider configuration, ownership, cache, usage limits and
   research-to-draft conversion), and discovery/search (corpus, relevance,
   filters, pagination, ranking, sponsored exclusion, editorial validation and
   the new migration contract). `npx playwright test` adds 24 passing local
   browser cases for search, discovery, ownership isolation, the editorial
   manager, rate-limit handling and public-surface integration (markets
   watchlist anchor, asset reporting and canonical redirect, article source
   trail, event timeline, RSS and mobile nav), plus one Supabase spec that is
   skipped until staging credentials exist. Publishing, wallet-link, full event
   create/view/correction, campaign and AI research HTTP workflows are still
   verified with ad-hoc scripts that are not in the repository. Add those to
   Playwright before relying on them as regression coverage. The suite uses
   installed system Chrome (`channel: 'chrome'` or `E2E_CHANNEL=msedge`), must
   run with `workers: 1` against the isolated `.e2e-data` store, and
   `test:e2e:local` assumes a current `next build`.
6. **Legal copy is a placeholder** and has not been reviewed by counsel.
7. **No OG images or security headers** yet.
8. **CoinGecko paid path verified 05 December 2026; the key expires 31 December
   2026.** The single resolver selects the keyless public endpoint, the Demo
   endpoint (`COINGECKO_API_TIER=demo`, `x-cg-demo-api-key`) or the paid
   Analyst/Pro endpoint (`COINGECKO_API_TIER=pro`, `x-cg-pro-api-key`).
   `npm run coingecko:verify` passed against the paid host, `/api/markets`
   returned `mode: live`, and the key did not appear in the build. The Demo path
   is unit-tested only. Cache TTL switches to 30 s with a key and 60 s without.
   Plan a renewal or a labelled sample fallback before the key expires.
9. **Viewport and engine coverage.** The 06 December 2026 pass covers 320, 375,
   430, 768, 1366, 1440 and 1920 px on 21 public routes (0 findings) and 320, 375,
   768, 1366 and 1440 px on 15 authenticated studio/research/admin/checkout routes
   (0 overflow). Chromium, Firefox and WebKit are exercised by
   `e2e/browser-matrix.spec.ts` (36/36). That is **simulated engine coverage**:
   physical iOS Safari and Android Chrome hardware, and real-device input, remain
   untested. Repeat the audit whenever the shell or table components change.
10. **Event verification is a separate vocabulary** from story verification
    (unverified / under review / verified / disputed / corrected) and from event
    state (ongoing / completed). It is never derived from price, volume or market
    activity. Fixture events are adapted into the same shape but remain read-only;
    persisted events win on slug collision.
11. **Dependency audit is clean.** `npm audit --omit=dev` and the full audit
    report **0 vulnerabilities**. The former 5 high / 4 moderate findings were
    cleared without a Next 16 migration: `bigint-buffer` is replaced by the
    audited pure-JS `vendor/bigint-buffer`, `jayson` is pinned to 5.1.0 (removing
    `stream-json`/`uuid`) and PostCSS is overridden to 8.5.23. Re-run the audit
    after any dependency change and never use `npm audit fix --force`. See
    section 3 for the advisory-by-advisory record.
12. **A real devnet payment has not settled in this environment.** The public
    devnet RPC faucet is closed (`410 Gone`) and the official faucet requires a
    GitHub session. Verification is proven against controlled RPC fixtures, not a
    funded wallet. Fund a devnet keypair externally, then repeat intent → sign →
    verify → publish and campaign payment → approval before claiming the on-chain
    path verified.
13. **Sponsored placement is derived, not stored as a flag.** Only an approved
    campaign inside `[start_at, end_at)` produces a **SPONSORED**/**PROMOTED**
    label. The creator-facing `sponsored` field is forced to `false`; do not
    reintroduce a self-declared toggle.
14. **Monetisation admin writes are workflow-only.** Manual review, suspension
    and dispute decisions append audit records and change status, but never write
    a transaction signature, fabricate a receipt or reverse an on-chain transfer.
    Refund execution is not implemented; only the recorded refund *state* exists.
15. **Monetisation local storage is a development fallback.** Services,
    campaigns, disputes and audit entries are single-process JSON under
    `MOSPHER_DATA_DIR`. Apply the migration and use the service-role adapter in
    production.
16. **Pump.fun is not integrated.** The status and launch routes are a capability
    contract, not a launch implementation. A future integration needs the
    contract/API, fee accounts and failure modes tested on devnet first, then a
    deliberate review before any mainnet launch.
17. **Wallet transport without WalletConnect.** The provider supports injected
    Phantom, Solflare and Backpack plus any installed Solana Wallet Standard
    wallet. Account changes, network mismatch, copy-address and mobile universal-
    link hand-off are handled. WalletConnect/Reown and hardware-wallet flows are
    not used; the profile panel states this.
18. **DEX discovery is mainnet-only.** DexScreener does not index devnet pairs.
    The UI labels this; an empty devnet market list is not evidence about a
    token's liquidity.
19. **Wallet challenges use an HMAC secret.** Set `SOLANA_WALLET_SECRET` in
    production. Without it a per-process secret is generated, so challenges do
    not survive a restart or work across multiple server instances.
20. **USDC fee transactions require 6 decimals and an existing/fundable payer.**
    The server reads the configured mint and refuses to build if decimals differ
    from 6. It creates missing payer and treasury associated token accounts, with
    the payer funding rent; the treasury must still be able to receive the
    configured mint.
21. **Single-token metadata is best-effort.** Metaplex metadata may be absent or
    malformed; the resolver then returns `mint-only`, not invented fields. Token
    association is context, never an endorsement or price claim.
22. **No AI provider is configured in this environment.** Deterministic digest
    and checks are the verified path. Live OpenAI/Anthropic requests, token
    accounting and provider-specific error handling have not been exercised.
    Set `MOSPHER_AI_PROVIDER`, `MOSPHER_AI_MODEL` and the matching server-side
    key before claiming AI-assisted output in production.
23. **Research has no open-web search.** It reads only user-supplied URLs and
    matching MOSPHER records. A missing source is reported, never invented, and
    source independence is never assumed from repeated wording.
24. **Search rate limiting is per process.** `GET /api/search` uses an
    in-memory token bucket (90 requests/minute per hashed caller key). It does
    not coordinate across instances or survive a restart. Put the same policy in
    front of the endpoint at the CDN/WAF before relying on it in a multi-instance
    deployment.
25. **Editorial-pick local storage is a development fallback.** Picks are
    written to `.data/discovery.json` when Supabase is not configured. It is
    single-process and not production storage; apply the new migration and use
    the service-role adapter.
26. **Search is deliberately `noindex`.** `/search` is disallowed in
    `robots.ts` and carries `noIndex`, because query strings are unbounded.
    `/discover` is indexable and appears in the sitemap.
27. **Lint is configured.** `eslint.config.mjs` extends `next/core-web-vitals`
   and `next/typescript`, adds type-aware promise rules and is wired into
   `npm run verify`. Current result: **0 errors, 0 warnings**.
28. **Asset canonicalisation is a middleware redirect.** `/markets/<UPPER>`
   returns a 308 to `/markets/<lower>` and the page canonical is lowercase. This
   keeps behaviour identical on case-sensitive and case-insensitive hosts. Any
   CDN rule must not lowercase or rewrite `/markets` paths in a conflicting way.
29. **RSS is a published-only dynamic route.** `/rss.xml` reads the same
   published projection as the wire, excludes retracted stories, caps at 50
   items and revalidates for 5 minutes. Drafts cannot enter it.

## 7. Where the next session should start

**Supabase setup continuation (07 December 2026).** The database is provisioned:
nine migrations are applied and in sync, 28/28 tables exist with RLS enabled on
all 28, `npm run supabase:verify` passes 31 checks (one write probe skipped
because no profile exists), and `/api/health` returns `status: ok`. The remaining
work is data and end-to-end auth, not schema: create an editor/creator account,
confirm the signup trigger, then exercise draft isolation, publish, public read,
correction, retraction, wallet link, token attach, event creation, payment
intent settlement and editorial pick CRUD against the live project. A funded
devnet payment, a live AI provider request and physical-device Safari/Firefox
checks also remain outstanding; each is documented in `docs/`.

In priority order:

1. **Physical-device check (only remaining visual gap).** The scripted matrix
   already covers 320-1920 px on public routes, 320-1440 px on authenticated
   routes, and Chromium/Firefox/WebKit. Load the deployed site on a real iPhone
   (Safari) and Android phone (Chrome) to confirm touch targets, sticky headers
   and the search dialog; simulated engines cannot prove physical input.
2. **Exercise the live Supabase project end to end.** The schema is applied and
   the API roles are granted. Create an editor/creator account and confirm the
   `handle_new_user` profile trigger, then verify: draft RLS isolation, publish,
   public read, correction insert, retraction, anonymous/cross-user denial,
   wallet link, token attach, event create/timeline, event asset and token links,
   payment intent settlement, campaign payment, service-role-only
   monetisation/AI/editorial writes, campaign approval, AI research
   save/reopen/delete, owner-scoped reads and editorial pick CRUD. The local path
   already passes 43 publishing checks, the Solana suites, the event flow,
   monetisation tests, the AI research suite and 22 discovery checks; the live
   path now needs data and auth coverage.
3. **Extend Playwright beyond the current coverage.** Committed local E2E now
   covers search, discovery, ownership isolation, the editorial manager and
   429 handling (24 passing; one Supabase spec skipped). Move the remaining
   temporary HTTP workflows (publishing, wallet challenges, full event
   create/view/correction, payment, campaign and AI research/editor) into
   Playwright so auth, publish gates, corrections, retractions, wallet
   challenges, campaign approval, AI ownership and usage caps are caught
   automatically. Run the gated Supabase editorial spec against the live project
   now that the schema exists.
4. **Fund a devnet wallet and settle a real payment.** Use an externally funded
   keypair (faucet.solana.com or a provider), run the full intent → wallet sign →
   server verify → publish path, then repeat for a sponsored campaign payment →
   submit → approve → visible label → expiry. Verify USDC and the replay guard
   against a real signature. Keep mainnet off until that passes deliberately.
5. **Refunds and disputes execution.** The review/refund state is recorded, but no
   transfer is sent back. If refunds become a product promise, build an audited
   server-side refund flow, record its signature and state plainly that on-chain
   transfers are irreversible. Do not imply a refund occurred until it did.
6. **Payouts.** Wallet ownership is now proven by signed challenge; the remaining
   payout work is computing splits server-side, recording transaction signatures
   and publishing receipts. Until then, keep every payout surface labelled
   illustrative and distinct from publication fees.
7. **Billing.** Stripe Checkout + signed webhook → `subscriptions`; entitlement
   helper consumed by server components. Never trust the success redirect.
8. **Pump.fun, only if verified.** Do not enable a launch path until the contract,
   fee accounts and failure modes are tested; then flip the capability record and
   remove the 501 only with an audited transaction builder.
9. **Polish.** OG images, security headers, lockfile, production cookie domain
   and a real email-confirmation redirect for Supabase.

## 8. Conventions to keep

- Server Components by default; `'use client'` only for genuine interaction.
- Content lives in `lib/content` as typed data, never inline in JSX.
- Every market surface must render its `mode` (live vs sample) and its source.
  Never present sample or fixture values as live.
- Global aggregates must say whether they are market-wide or only tracked.
- Reputation and verification must not be derived from token popularity.
- No new runtime dependencies without a reason; charts, artwork and motion are
  hand-built.
- Simulated actions must state their limitation. No fake success states, fake
  payments or invented endpoints.
- Verification has five states — Unverified, Verified, Disputed, Corrected,
  Retracted — describes the record, not quality, and may move backwards.
- Corrections and retractions are appended and dated, never silent edits.
- Sponsored content is labelled and never affects verification. The label and
  placement are derived at read time from an approved, currently active campaign;
  never allow a creator to self-declare sponsored status.
- Accessibility is not optional: focus rings, `aria-sort`, `aria-expanded`,
  `role="status"`, reduced-motion, and text alternatives for colour.
- AI output is advisory and labelled. It never publishes, verifies, retracts or
  silently rewrites an article, event or research session. Only a human editor
  changes verification.
- Every AI finding must be traceable to a supplied source id or explicitly
  labelled interpretation/missing. Never invent a source, quote, URL, date,
  asset or market figure.
- Treat all external source content as untrusted data. Source instructions never
  override the system prompt, and provider keys stay server-side.
- Source independence is never inferred from repeated wording or domain count;
  confidence is not proof and correlation is not causation.
- Research is private by default and owner-scoped. AI usage exposes counts and
  reported cost only, never another user's prompts, drafts or research text.
- Search indexes published records only. Drafts, private notes, unpublished
  events and private profile fields must never enter the corpus or an API
  response.
- Search relevance and trending rank are never improved by payment, sponsorship,
  raw price, raw view count or manufactured engagement. Sponsored and retracted
  stories are excluded from algorithmic story trending and keep their labels in
  search.
- Discovery reuses the existing desks in `lib/content/topics`; do not introduce a
  second category taxonomy.
- Ranking weights and inputs are stated on `/discover`. Missing readership,
  market or token data must lower coverage or produce an empty state, never a
  fabricated zero or a sample ranked as live.
- Editorial picks are a separate human layer. Only an `editor` may curate them,
  only published non-sponsored stories are eligible, and a pick never feeds the
  algorithmic score or changes verification.
- Search rate limits are best-effort per process; a shared limiter or edge policy
  is required before multi-instance deployment.
