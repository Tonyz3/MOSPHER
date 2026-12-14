# MOSPHER — Product Specification

> This document is the authoritative description of the product implemented in this repository. It is derived from the original starter brief and the decisions taken while building milestones 1–2. Where the original brief was silent, the decision and its rationale are recorded at the end.

## 1. Identity

**MOSPHER** — *Intelligence moves markets.*

A Solana-native crypto publication and market-intelligence platform. MOSPHER joins independent reporting to the market context and on-chain record behind it: every story is linked to the assets it touches and the event it belongs to, and every claim carries a verification state.

The project was bootstrapped from a starter with an unrelated brand identity. All shipped source, metadata and public assets now use the MOSPHER identity; `npm run brand:check` enforces this.

## 2. The problem

Crypto information is split in two, and neither half is accountable to the other:

- **Newsrooms** publish stories with no durable link to the assets, prices or blockchain records they describe.
- **Terminals and data products** show price and volume with no reporting, sourcing or correction record.
- **Social feeds** collapse both into screenshots and claims with no provenance.

A reader who wants to understand a move has to reconstruct the record themselves. A reader who wants to check a claim has no obvious place to start.

## 3. The product

One record with four linked layers:

1. **Reporting** — a bylined story with a verification state and a source trail.
2. **Assets** — the tickers the story touches, each with a market page showing the reporting around it.
3. **Events** — a dated timeline that groups developing stories so the record survives the news cycle.
4. **On-chain** — verified token associations, designed token discovery and creator payouts with public receipts once the payout rail ships.

The link runs both ways: a story lists its assets and event; an asset page lists the stories that cite it; an event collects the entries and sources behind it.

## 4. Audience

| Persona | Job to be done | What MOSPHER gives them |
| --- | --- | --- |
| **The crypto-native reader** | Understand why a market moved and whether the explanation is credible | Reporting linked to assets and events, with visible verification state |
| **The independent researcher / creator** | Publish rigorous work, build reputation, get paid | Creator Studio: drafts, verification workflow, analytics, planned on-chain splits |
| **The small newsroom / desk** | Run a publication without building infrastructure | Team seats, review queue, publication analytics, exportable audience |

## 5. Product principles

These are non-negotiable and are reflected in the interface, not just the copy.

1. **News is independent of tokens.** Coverage cannot be bought. There is no MOSPHER token and no plan to launch one.
2. **Verification is a record, not a score.** Unverified / Verified / Disputed / Corrected / Retracted describe what has been checked at publication. They can move backwards.
3. **Corrections are dated and preserved.** Silent edits to material claims are prohibited.
4. **Sponsorship is labelled and quarantined.** Sponsored placements never enter the wire or the event tracker and never affect verification.
5. **Market data is context, not advice.** No price targets, no trading signals, no paid asset coverage.
6. **Sample data is labelled.** The keyless CoinGecko path is attempted first. If it is unreachable the interface says “Sample”; illustrative values are never presented as live prices.
7. **The reader can leave.** Watchlists, notes, audience records and payout history are exportable. Creators keep copyright in their work.

## 6. Information architecture

```
/                         Homepage
├── /news                 The Wire (archive, filterable)
│   └── /news/[slug]      Article + sources + linked assets + event
├── /markets              Market snapshot, movers, coverage index
│   └── /markets/[symbol] Asset page: chart, stats, reporting, events
├── /topic/[slug]         Seven desks: Bitcoin, Ethereum, Solana, DeFi, Technology, Regulation, Analysis
├── /events               Event tracker with dated timelines
├── /creators             Creator programme
├── /pricing              Membership plans + comparison
├── /about                Why MOSPHER exists, the desk, roadmap
├── /standards            Verification, independence, corrections, AI, privacy
├── /contact              Desk contact
├── /login /signup        Real account signup and sign-in
├── /studio               Authenticated Creator Studio dashboard
│   ├── /studio/new       Persisted story editor (?draft=[id])
│   └── /studio/profile   Byline and profile settings
├── /legal/terms
├── /legal/privacy
└── /rss.xml /sitemap.xml /robots.txt
```

## 7. Experience requirements

### 7.1 Homepage

The homepage must communicate the whole product in one scroll, with real interaction rather than a static brochure.

- **Utility bar + 10-desk navigation** — edition, date, live-data state, search, sign-in and publish, plus Latest, Markets, Bitcoin, Ethereum, Solana, DeFi, Technology, Regulation, Analysis and Events.
- **Lead block** — asymmetric lead story with an oversized serif headline, latest rail, most-read list and event watch.
- **From the desk** — three secondary stories with verification states, bylines and asset chips.
- **Market intelligence** — a full-bleed dark panel: global cap, 24h volume, BTC/ETH dominance, Alternative.me sentiment, leaders, gainers and losers, with source and freshness visible.
- **Event intelligence** — dated records linked to their stories.
- **Token discovery** — a desk-curated Solana watchlist from DexScreener with contract attribution, coverage links and a labelled fixture fallback.
- **Creator discovery** — profiles with beat, source count and verification rate, independent of token popularity.
- **Standards** — the five verification states explained.
- **Newsletter and footer** — newsletter capture, five-column footer with desks, preview-build disclosure.

### 7.2 The Wire

- Client-side category filter and free-text query over headline, standfirst, assets and author.
- Empty state with a reset action.
- Sticky rail with open events, newsletter and verification explanation.

### 7.3 Article

- Verification badge, publication date, read time, byline.
- Generated editorial artwork derived from the story slug (no stock photography).
- Long-form body with subheads, pull quotes, lists and callouts.
- Numbered source list; note where links are withheld.
- Sidebar: verification definition, linked assets with live/sample prices, linked event, newsletter.
- Related stories ranked by category and shared assets.
- Correction link, author box, copy-link action and `NewsArticle` JSON-LD.

### 7.4 Markets

- Full sortable table (asset, price, 24h, market cap, volume, 7-day sparkline).
- Top mover / weakest mover cards.
- Coverage-by-asset index with linked story counts.
- Methodology panel that explains caching and the sample state.

### 7.5 Asset page

- Price, 24h change, seven-day area chart.
- Market cap, volume, chain and contract address (copy action for Solana mints).
- “Why we track it” editorial rationale and a risk note.
- Reporting that cites the asset and linked events.
- Watchlist CTA.

### 7.6 Event tracker

- Each event is an addressable record (`/events#slug`) with state, source count and opened date.
- Timeline entries are dated and appended, never overwritten.
- Linked stories and assets on every record.
- Explanation of how events work and a tip-off CTA.

### 7.7 Creator programme

- Three benefit pillars, a Studio preview, four-step onboarding, transparent 80/20 split visual, application CTAs.

### 7.8 Creator Studio

- Persistent sidebar with the signed-in creator's identity, navigation and a labelled backend (Supabase or local development store).
- Dashboard: KPI cards, 14-day audience chart (illustrative), traffic sources (illustrative), the creator's real story list with status and verification, verification queue, payouts (illustrative) and tracked event.
- Editor: headline, standfirst, desk, verification state, body; live publish checklist; structured source rows (publisher, document, optional URL); asset toggles; reader preview; persisted drafts; publish gate requiring two sources and one asset.
- Published records: dated correction log and retraction action with a public reason. Both keep the URL and original record online.
- Opening a draft from the dashboard loads the persisted article (`/studio/new?draft=<id>`).
- Profile settings edit display name, username and bio.

### 7.9 Membership

- Three plans with monthly/annual toggle (annual shows two months free).
- Feature comparison matrix.
- Billing FAQ.
- “No paid coverage” reassurance.

### 7.10 Authentication

- Real signup, login, logout and session endpoints.
- Supabase Auth when its public env vars are configured; otherwise a labelled local store with scrypt-hashed passwords and hashed session tokens.
- `/studio` routes require a session and redirect anonymous visitors to `/login?next=…`.
- Supabase email-confirmation projects show a confirmation state instead of a fake session.
- No fake OAuth providers.

### 7.11 Standards and legal

- Standards page with anchored sections, the five-state verification ladder and a dated corrections log.
- Legal pages generated from structured content with a visible “preview build, not legal advice” notice.

## 8. Content model

```ts
Story {
  slug, title, dek, category, verification,
  publishedAt, updatedAt?, readMinutes, author,
  assets[], eventSlug?, featured?, sponsored?, developing?,
  blocks[] (p | h2 | quote | list | callout),
  sources[], corrections[]?, retraction?
}

EventRecord {
  slug, title, summary, status,
  assets[], stories[], sourceCount, openedAt,
  timeline[{ date, label, note }]
}

MarketAsset {
  id, symbol, name, price, change24h,
  marketCap, volume24h, sparkline[], chain, contract?, about
}

MarketGlobal {
  totalMarketCap, totalVolume, btcDominance, ethDominance,
  marketCapChange24h, source (coingecko | tracked)
}

TokenSnapshot { mode, tokens[], notice? }
Token        { address, symbol, name, priceUsd, change24h, liquidityUsd,
               volume24h, marketCap?, dex, pairUrl, relatedStory? }

Author         { name, handle, role, initials }
CreatorProfile { handle, name, role, beat, bio, sourceCount,
                 verificationRate, latestSlug }
Plan           { id, name, summary, monthly, annual, cta, href, features[] }
```

The Supabase schema in `supabase/schema.sql` and
`supabase/migrations/20261202090000_publishing_system.sql` is the relational
home for profiles, publications, sources, assets, corrections, events, token
associations and payments. Publishing uses it when Supabase is configured; a
labelled local file store is the fallback for environments without Supabase.

## 9. Monetisation

| Plan | Price | Purpose |
| --- | --- | --- |
| Reader | Free | Reach, habit, newsletter |
| Pro | $18/mo or $180/yr | Real-time data, alerts, archive, exports |
| Newsroom | $149/mo or $1,490/yr | Publishing, verification workflow, payouts, analytics, 5 seats |

No advertising in the editorial feed. Commercial placements, if introduced, must be labelled and excluded from editorial surfaces.

## 10. Brand and design direction

- **Editorial, not “crypto startup”.** Newspaper structure — hairline rules, numbered sections, asymmetric leads — combined with terminal-grade data typography.
- **Light editorial surface, dark data panels.** Warm `#f7f4ed` ink, `#fcfaf5` raised paper, `#14151a` type and a restrained cobalt `#1d3fbf` signal. Market intelligence inverts to a dark panel via `.surface-dark`; it is a deliberate second surface, not a second theme.
- **Typography.** Newsreader for display and pull quotes; Instrument Sans for UI; JetBrains Mono for prices, labels and timestamps. All self-hosted.
- **No stock photography.** Story artwork is generated deterministically from the slug and category, so the visual language is consistent and every story has a stable fingerprint.
- **Motion is functional.** Marquee ticker, orbit rings, scroll reveals, hover rules. Everything respects `prefers-reduced-motion`.
- **Mobile first at 320px.** Tables scroll, navigation becomes a full-screen drawer, the ticker simplifies.

## 11. Accessibility requirements

- Semantic landmarks (`header`, `nav`, `main`, `aside`, `footer`) and a skip link.
- Visible focus rings (`2px` signal) on every interactive element.
- Search dialog: focus management, `role="dialog"`, `aria-modal`, keyboard navigation, focus trap and Escape to close.
- Accordions use `aria-expanded` / `aria-controls` with a labelled region.
- Sortable table headers expose `aria-sort`.
- Toasts and form results use `role="status"`.
- Verification badges carry a title description; colour is never the only signal.
- Reduced-motion support disables marquee, orbit and reveal transitions.
- No-JS fallback keeps scroll-revealed content visible.

## 12. Data integrity rules

- Live prices: server-side CoinGecko request, keyless by default with an optional server-only Demo or paid Analyst/Pro key; `COINGECKO_API_TIER=pro` selects the paid `pro-api` host and `x-cg-pro-api-key` header; 30–60-second revalidation.
- If CoinGecko is unreachable: `mode: "sample"`, badge in the ticker, notice on the table, note on asset pages and the API response.
- Global aggregates come from CoinGecko `/global`; tracked-only fallbacks are labelled tracked, never global.
- Sentiment comes from Alternative.me; an unreachable feed says so rather than estimating a number.
- Token discovery comes from DexScreener for a fixed six-token watchlist; the fixture path says “Fixture · not live”.
- Studio figures and payout records are explicitly labelled illustrative; no payment is claimed as settled.
- Newsletter sign-ups in this build are stored in the browser only, and the success message says so.
- Contact form hands off to the user’s email client; nothing is stored server-side.
- Authentication and publishing are real when a backend is configured. Without
  Supabase, the local development store is labelled in the studio and auth form;
  no duplicate or cross-user write is permitted by either backend.
- Published stories, corrections and retractions are read from the repository.
  Drafts never appear on public routes.

## 13. Non-goals for milestone 2

- Payments, subscriptions or on-chain settlement.
- Real-time websockets or order-book data.
- Token creation, trading or wallet connection.
- A full CMS admin beyond the Creator Studio.
- Editorial moderation and scheduling beyond the publish gate.
- Multi-language content.

## 14. Decisions and rationale

| Decision | Rationale |
| --- | --- |
| Next.js App Router with React Server Components | Content is static and SEO-critical; server rendering avoids shipping editorial data to the client and gives per-route metadata. |
| Static editorial content in typed TS modules, with database-published stories merged in | Fixtures seed the archive and catch errors at build time; creator publications come from the repository without changing the shared `Story` shape. |
| Keyless public market data with an explicit fallback mode | Empty price fields look broken; unlabelled sample prices violate the brief. A labelled fallback is honest and demonstrates the full UI. |
| Light editorial page with scoped dark market panels | Reads as a publication rather than a terminal, while keeping data visually distinct and legible. |
| Generated SVG artwork | No licensed imagery available; deterministic visuals keep the site cohesive and fast. |
| Local-only demo interactions (newsletter, payouts, billing) | No payment backend in scope. Every simulated action states its limitation rather than faking success. Publishing and auth use Supabase when configured and a labelled local store otherwise. |
| Fictional bylines and sample stories | Avoids attributing invented claims to real people or outlets; all content is clearly flagged as preview material in the footer. |
| Newsreader + Instrument Sans + JetBrains Mono | Distinctive editorial voice with strong data legibility; all open-licensed and self-hosted. |
| 80/20 creator split and plan pricing | Concrete enough to demo the business model; deliberately documented as provisional. |

## 15. Next milestones

1. **Supabase verification** — apply the publishing migration to a staging project, exercise auth, RLS, drafts, publishing, corrections and retractions, then add automated tests.
2. **Live editorial operations** — moderation queue, scheduled publishing and a reviewer role.
3. **Membership** — Stripe subscriptions, entitlement gating, billing portal.
4. **Creator payouts** — Solana wallet verification, splits, signed receipts, public payout records.
5. **Market depth** — historical charts, watchlists, alerts, additional venues.
6. **Distribution** — newsletter delivery, push alerts, share cards and OG images.
