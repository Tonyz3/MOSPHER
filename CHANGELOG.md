# Changelog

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
