# Changelog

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
