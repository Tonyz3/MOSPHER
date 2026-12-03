# Development status

**Last updated:** 03 December 2026
**Milestone:** 2 — light editorial system, publishing system and Solana integration
**Verified state:** `npm run brand:check` ✅ · `npx tsc --noEmit` ✅ · `next build` ✅ (55 pages) · publishing workflow 43/43 · Solana HTTP 26/27 (devnet faucet blocked) · payment-verifier fixtures 14/14 · Lighthouse 100/100/100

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
| Market data | `lib/coingecko.ts` → `lib/markets.ts` → `/api/markets`; keyless CoinGecko public endpoints, optional `COINGECKO_API_KEY`, 30–60 s cache, `/global` aggregates, per-asset metadata (rank, supply, 24h range, ATH, last update), explicit `mode: 'live' \| 'sample'` and a human-readable fallback `notice` |
| Sentiment | `lib/sentiment.ts` reads Alternative.me Fear & Greed server-side; renders the real index or an explicit “feed unreachable” message — never an estimate |
| Token discovery | `lib/dexscreener.ts` reads the DexScreener `/tokens/v1/solana` endpoint for a desk-curated watchlist (JUP, PYTH, RAY, JTO, BONK, WIF), deepest pair per token, labelled fixture fallback |
| Layouts | Root (metadata, fonts, skip link), marketing (utility bar + 10-desk nav + ticker + footer), auth (split screen), studio (app shell) |
| Homepage | Utility bar, 10-section nav, live ticker, asymmetric lead hero + latest rail + most-read + event watch, “From the desk” cards, full-bleed dark market intelligence (global cap, volume, dominance, sentiment, leaders, gainers/losers), event intelligence, token board, creator spotlight, standards ladder, newsletter, data attribution |
| Topic desks | `/topic/[slug]` × 7 (Bitcoin, Ethereum, Solana, DeFi, Technology, Regulation, Analysis) with story rows, related events, standards sidebar |
| The Wire | `/news` filterable archive with empty state and sticky rail |
| Article | `/news/[slug]` — body blocks, source list, five-state verification panel, correction history, retraction notice, linked assets/event, related stories, JSON-LD |
| Markets | `/markets` sortable table with market rank, movers, coverage index, methodology, global vs tracked labelling, fallback notice, `loading.tsx` skeleton and `error.tsx` boundary |
| Asset page | `/markets/[symbol]` — chart, eight-field stats block (rank, supply, 24h range, ATH, distance from ATH), CoinGecko attribution and timestamp, contract copy, reporting, events, skeleton `loading.tsx` |
| Event tracker | `/events` — dated timelines, event state labels, linked stories |
| Creator programme | `/creators` — programme terms, studio preview, build status for payouts |
| Membership | `/pricing` — plan toggle, comparison matrix, billing FAQ, visible “billing is not live” notice |
| About | `/about` — thesis, principles, desk, honest roadmap (token discovery shipped, payouts in build) |
| Standards | `/standards` — five-state verification ladder, independence, corrections log, AI, privacy |
| Contact | `/contact` — validated form that hands off to the email client |
| Legal | `/legal/terms`, `/legal/privacy` — structured placeholders with a visible preview notice |
| Auth shell | `/login`, `/signup` — real signup/login/logout through `/api/auth/*`; Supabase Auth when configured, labelled local fallback otherwise; email-confirmation path handled |
| Studio | `/studio` dashboard, `/studio/new` editor, `/studio/profile`; authenticated per creator; persisted drafts, source editor, asset linking, preview, publish gate, correction log and retraction; payout figures remain explicitly illustrative |
| Publishing data | `lib/publishing/*`: typed repository, validation, Supabase adapter and a labelled file store (`MOSPHER_DATA_DIR`, default `.data/publishing.json`) for environments without Supabase; scrypt password hashes and hashed session tokens locally |
| Solana | `lib/solana/*`: base58/address validation, JSON-RPC reads, SPL mint resolution (Token + Token-2022) with Metaplex metadata, DexScreener market discovery, signed wallet-link challenges, server-built SOL/USDC fee transactions, on-chain payment verification, and a prepared-but-disabled Pump.fun status |
| Wallet and fee UI | `/studio/profile` links a browser wallet by signing a server challenge; `/studio/new` shows the publication-fee panel, SPL token association and a Pump.fun “prepared, not live” panel; `/news/[slug]` renders server-verified token metadata |
| Public rendering | `/news`, `/news/[slug]`, homepage lead/latest, topic desks, `/rss.xml` and `sitemap.xml` read published stories from the repository and merge them with the fixture archive; new publications appear immediately |
| Database | `supabase/schema.sql` and `supabase/migrations/20261202090000_publishing_system.sql`: five-state publication verification, profiles trigger, publications, structured sources, assets, corrections, retractions, indexes, updated-at triggers and full RLS |
| Search | ⌘K / `/` command palette over stories, events, assets, pages |
| Discovery | `sitemap.ts` (including topic routes), `robots.ts`, `/rss.xml`, per-page metadata, `app/not-found.tsx` |
| Guards | `scripts/check-brand.mjs` (legacy identity), `scripts/fetch-fonts.mjs` (font provenance) |

### Deliberately not connected

These are UI-complete but have no backend. Each surface says so in its own
words rather than faking success.

- **Supabase environment** — no project or env vars are configured here, so the
  Supabase adapter and migration have not been exercised against a live
  database. The local file store is the verified path in this workspace.
- **Newsletter** — stores addresses in `localStorage` and says so.
- **Contact** — composes a `mailto:`; nothing is stored server-side.
- **Payments / payouts** — on-chain **publication fees** are implemented
  server-side (SOL and USDC) and can be enforced with
  `SOLANA_PUBLICATION_FEE_REQUIRED=true`. Subscription billing and creator
  payouts remain unbuilt and illustrative; no payout has settled.
- **Market history** — sparklines are deterministic fixtures; live mode samples
  CoinGecko's 7-day series. The market table and ticker are live when CoinGecko
  responds.

## 3. Verification performed

```bash
npm run brand:check     # no legacy identity strings in app/, components/, lib/, supabase/, public/
npx tsc --noEmit        # clean, strict
npx next build          # 51 pages, 0 errors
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
  `available: false`; the launch endpoint returns 501 `NOT_IMPLEMENTED`. The
  studio shows the required settings and a disabled control. No API is called and
  no transaction is built.
- **UI.** `/studio/profile` links and unlinks a wallet; `/studio/new` shows the
  fee panel, SPL token association and the Pump.fun panel; `/news/[slug]` shows
  server-verified token metadata and an explorer link, marked as context rather
  than endorsement.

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
  succeeds with 55 static pages.
- **Not verified here:** a real devnet SOL/USDC payment (faucet blocked), the
  Supabase runtime path (no project or credentials), WalletConnect/mobile wallet
  transport, and Pump.fun (deliberately not implemented).

Build output summary:

- 55 generated static pages.
- Prelisted SSG paths: `/news/[slug]` × 13, `/markets/[symbol]` × 8,
  `/topic/[slug]` × 7. Story and topic pages accept new slugs on demand and
  render without caching.
- Dynamic routes: `/`, `/news`, `/news/[slug]`, `/topic/[slug]`, `/rss.xml`,
  `/sitemap.xml`, `/login`, `/signup`, `/studio*`, `/api/auth/*`,
  `/api/studio/*`, `/api/markets`.
- First load JS shared: 103 kB; homepage 108 kB.

## 4. Known issues and environment notes

1. **`@next/swc-win32-x64-msvc` fails to load** in this sandbox ("not a valid
   Win32 application"). Next falls back to the WASM compiler and the build
   succeeds, only slower. This is an environment artefact, not a repo defect:
   reinstall dependencies on a normal machine to restore the native binary.
2. **`package-lock.json` has not been exercised by a clean `npm ci`** on a
   normal connection. Do that once before relying on it in CI.
3. **Supabase is not configured in this environment.** The migrations and client
   adapter are written but have not run against a live project. Apply
   `supabase/migrations/20261202090000_publishing_system.sql` and
   `supabase/migrations/20261203090000_solana_integration.sql`, set
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and the
   server-only `SUPABASE_SERVICE_ROLE_KEY`, then repeat publishing, wallet-link,
   token-attach and payment verification before trusting that path.
4. **The local file store is a development fallback, not production storage.**
   It writes JSON documents under `MOSPHER_DATA_DIR` (default `.data/`), including
   `publishing.json` and `solana-payments.json`, with a process-local write queue.
   It will not survive multi-instance deployment and its httpOnly cookies are
   intentionally non-Secure because the fallback is served over local HTTP.
5. **No committed automated tests.** Publishing was verified with ad-hoc HTTP
   scripts in a temporary directory; they are not in the repo. Add Playwright or
   Vitest before relying on behaviour changes.
6. **Legal copy is a placeholder** and has not been reviewed by counsel.
7. **No OG images or security headers** yet.
8. **Optional `COINGECKO_API_KEY` path is unverified** in this environment; the
   keyless public path is verified. Cache TTL switches to 30 s with a key and
   60 s without.
9. **Viewport coverage is incomplete.** The in-app browser runs between roughly
   800 and 1000 px CSS width, so the stacked hero below 1024 px was checked,
   but true ≥1280 px and 320–375 px layouts were not screenshotted this pass.
   Earlier passes covered 375 / 768 / 1000 px.
10. **Event state is a separate vocabulary** from story verification
    (developing / confirmed / resolved / disputed). The events page explains
    this; do not collapse the two models.
11. **npm audit reports 2 advisories** (1 high, 1 moderate) after the Supabase
    install: Next 15.5.29 and the PostCSS copy bundled inside it. `npm audit fix
    --force` resolves them only by upgrading to Next 16, a breaking major. The
    PostCSS issue concerns attacker-controlled CSS input, which this app does not
    process at runtime. Plan the Next 16 upgrade deliberately rather than forcing
    it; do not run `npm audit fix --force` casually.
12. **A real devnet payment has not settled in this environment.** The public
    devnet RPC faucet is closed (`410 Gone`) and the official faucet requires a
    GitHub session. Verification is proven against controlled RPC fixtures, not a
    funded wallet. Fund a devnet keypair externally, then repeat intent → sign →
    verify → publish before claiming the on-chain path verified.
13. **Pump.fun is not integrated.** The status and launch routes are a capability
    contract, not a launch implementation. A future integration needs the
    contract/API, fee accounts and failure modes tested on devnet first, then a
    deliberate review before any mainnet launch.
14. **Injected wallets only.** The wallet provider supports providers that expose
    an object on `window` (Phantom, Solflare, Backpack and compatible wallets).
    WalletConnect, mobile deep links and hardware-wallet flows are not supported;
    the profile panel says so.
15. **DEX discovery is mainnet-only.** DexScreener does not index devnet pairs.
    The UI labels this; an empty devnet market list is not evidence about a
    token's liquidity.
16. **Wallet challenges use an HMAC secret.** Set `SOLANA_WALLET_SECRET` in
    production. Without it a per-process secret is generated, so challenges do
    not survive a restart or work across multiple server instances.
17. **USDC fee transactions require 6 decimals and an existing/fundable payer.**
    The server reads the configured mint and refuses to build if decimals differ
    from 6. It creates missing payer and treasury associated token accounts, with
    the payer funding rent; the treasury must still be able to receive the
    configured mint.
18. **Single-token metadata is best-effort.** Metaplex metadata may be absent or
    malformed; the resolver then returns `mint-only`, not invented fields. Token
    association is context, never an endorsement or price claim.

## 5. Where the next session should start

In priority order:

1. **Visual QA at true desktop and phone widths.** Confirm the 10-desk nav,
   lead grid, dark market panel, studio dashboard and story editor at ≥1280 px
   and 320–375 px.
2. **Exercise Supabase, including the Solana migration.** Create a staging
   project, apply `20261202090000_publishing_system.sql` and
   `20261203090000_solana_integration.sql`, set the public env vars plus the
   server-only service-role key, and verify: profile trigger, signup confirmation,
   draft RLS isolation, publish, public read, correction insert, retraction,
   anonymous/cross-user denial, wallet link, token attach and payment intent
   settlement. The local path already passes 43 publishing checks plus the Solana
   suites; this closes the one unverified backend.
3. **Commit automated tests.** Move the temporary HTTP workflow and Solana
   fixture verifier into a small Playwright/Vitest suite so auth, publish gates,
   corrections, retractions, wallet challenges, fee verification and RLS
   regressions are caught automatically.
4. **Fund a devnet wallet and settle a real payment.** Use an externally funded
   keypair (faucet.solana.com or a provider), run the full intent → wallet sign →
   server verify → publish path, then verify USDC and the 409 replay guard against
   a real signature. Keep mainnet off until that passes deliberately.
5. **Payouts.** Wallet ownership is now proven by signed challenge; the remaining
   payout work is computing splits server-side, recording transaction signatures
   and publishing receipts. Until then, keep every payout surface labelled
   illustrative and distinct from publication fees.
6. **Billing.** Stripe Checkout + signed webhook → `subscriptions`; entitlement
   helper consumed by server components. Never trust the success redirect.
7. **Pump.fun, only if verified.** Do not enable a launch path until the contract,
   fee accounts and failure modes are tested; then flip the capability record and
   remove the 501 only with an audited transaction builder.
8. **Polish.** OG images, security headers, lockfile, production cookie domain
   and a real email-confirmation redirect for Supabase.

## 6. Conventions to keep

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
- Sponsored content is labelled, excluded from the wire, and never affects
  verification.
- Accessibility is not optional: focus rings, `aria-sort`, `aria-expanded`,
  `role="status"`, reduced-motion, and text alternatives for colour.
