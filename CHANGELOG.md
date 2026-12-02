# Changelog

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
