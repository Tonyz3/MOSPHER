# Development status

**Last updated:** 02 December 2026
**Milestone:** 2 — light editorial system and full homepage
**Verified state:** `npm run brand:check` ✅ · `npx tsc --noEmit` ✅ · `next build` ✅ (51 pages) · route smoke 46/46 · Lighthouse 100/100/100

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
| Auth shell | `/login`, `/signup` — validated, preview state, no fake OAuth |
| Studio | `/studio` dashboard, `/studio/new` editor (checklist, preview, local autosave, draft seeding); payout figures explicitly illustrative |
| Search | ⌘K / `/` command palette over stories, events, assets, pages |
| Discovery | `sitemap.ts` (including topic routes), `robots.ts`, `/rss.xml`, per-page metadata, `app/not-found.tsx` |
| Guards | `scripts/check-brand.mjs` (legacy identity), `scripts/fetch-fonts.mjs` (font provenance) |

### Deliberately not connected

These are UI-complete but have no backend. Each surface says so in its own
words rather than faking success.

- **Authentication** — forms validate, then show a preview state. No account is
  created, no password leaves the browser.
- **Publishing** — the editor autosaves to `localStorage`. "Publish" runs the
  checklist and states that nothing was published.
- **Newsletter** — stores addresses in `localStorage` and says so.
- **Contact** — composes a `mailto:`; nothing is stored server-side.
- **Payments / payouts** — billing is not live and payouts are in build.
  Illustrative figures are labelled in the studio and on the creator pages.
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

Build output summary:

- 51 generated pages.
- SSG groups: `/news/[slug]` × 13, `/markets/[symbol]` × 8, `/topic/[slug]` × 7.
- Dynamic routes: `/api/markets`, `/signup`, `/studio/new`.
- First load JS shared: 103 kB; homepage 108 kB.

## 4. Known issues and environment notes

1. **`@next/swc-win32-x64-msvc` fails to load** in this sandbox ("not a valid
   Win32 application"). Next falls back to the WASM compiler and the build
   succeeds, only slower. This is an environment artefact, not a repo defect:
   reinstall dependencies on a normal machine to restore the native binary.
2. **`package-lock.json` has not been exercised by a clean `npm ci`** on a
   normal connection. Do that once before relying on it in CI.
3. **No automated tests.** Verification is typecheck + build + manual route
   review. Add Playwright or Vitest when behaviour (not markup) lands.
4. **Legal copy is a placeholder** and has not been reviewed by counsel.
5. **No OG images or security headers** yet.
6. **Optional `COINGECKO_API_KEY` path is unverified** in this environment; the
   keyless public path is verified. Cache TTL switches to 30 s with a key and
   60 s without.
7. **Viewport coverage is incomplete.** The in-app browser runs between roughly
   800 and 1000 px CSS width, so the stacked hero below 1024 px was checked,
   but true ≥1280 px and 320–375 px layouts were not screenshotted this pass.
   Earlier passes covered 375 / 768 / 1000 px.
8. **Event state is a separate vocabulary** from story verification
   (developing / confirmed / resolved / disputed). The events page explains
   this; do not collapse the two models.

## 5. Where the next session should start

In priority order:

1. **Visual QA at true desktop and phone widths.** Confirm the 10-desk nav,
   lead grid, dark market panel and token table at ≥1280 px and 320–375 px.
2. **Supabase foundation.** Apply `supabase/schema.sql` (rebranded, with a
   `corrections` table and verification states aligned to the UI), enable RLS
   on every table, and add public-read / owner-write policies before exposing
   anything.
3. **Auth.** Supabase Auth with magic link + OAuth, middleware protecting
   `/studio`, `profiles` mapping, editor role claims.
4. **Publishing.** Server actions for publication CRUD, source attachments and
   verification transitions. Replace `lib/content` imports with typed queries —
   keep the existing domain types so components do not change.
5. **Payouts.** Verify Solana wallet ownership by signed message, compute splits
   server-side, record transaction signatures, publish receipts. Until then,
   keep every payout surface labelled illustrative.
6. **Billing.** Stripe Checkout + signed webhook → `subscriptions`; entitlement
   helper consumed by server components. Never trust the success redirect.
7. **Polish.** OG images, security headers, lockfile, tests.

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
