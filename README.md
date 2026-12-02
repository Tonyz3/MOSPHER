# MOSPHER

**Where news meets markets.** A Solana-native crypto publication and market-intelligence platform.

MOSPHER connects independent reporting to the assets, events and on-chain records behind it. A story is not an isolated article: it carries a verification state, a source trail and links to the market context it describes.

This repository contains the complete frontend and homepage for the first milestone, rebranded from the original starter identity.

---

## What is in this build

- **A full editorial frontend** — homepage, the wire, article pages, markets, asset detail pages, event tracker, creator programme, membership, about, standards, contact and legal pages.
- **Creator Studio** — a working dashboard shell and a functional draft editor with a publish checklist, preview mode and local autosave.
- **A real design system** — self-hosted type, tokens, components, motion and responsive layouts, built for the brand rather than borrowed from a template.
- **Server-side market data** — CoinGecko through `/api/markets`, cached for 30 seconds, with an explicitly labelled sample mode when no API key is configured.
- **Search** — a keyboard-first command palette (`⌘K` / `/`) across stories, events, assets and pages.
- **SEO and syndication** — per-page metadata, JSON-LD for articles, sitemap, robots and a working RSS feed.

## Quick start

```bash
# Node 20.9+ is required
npm install

# Optional: copy the environment file and add your keys
cp .env.example .env.local

npm run dev
```

Open <http://localhost:3000>.

Without `COINGECKO_API_KEY` the market surfaces render illustrative values and mark them **Sample**. They are never presented as live prices.

## Environment

| Variable | Purpose | Required |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Server-side CoinGecko key for live prices | No |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for metadata, sitemap and RSS | No (defaults to `https://mospher.news`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (next milestone) | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (next milestone) | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase key (next milestone) | No |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | TypeScript, no emit |
| `npm run brand:check` | Fails if the legacy starter identity appears in shipped source |
| `npm run verify` | Brand check + typecheck + production build |

## Routes

| Route | Description |
| --- | --- |
| `/` | Homepage: hero pulse, the wire, market snapshot, signal chain, events, studio, standards, pricing, FAQ |
| `/news` | Filterable story archive |
| `/news/[slug]` | Article with source trail, verification state, linked assets and event |
| `/markets` | Full market snapshot, movers and coverage index |
| `/markets/[symbol]` | Asset page: chart, stats, linked reporting and events |
| `/events` | Dated event tracker |
| `/creators` | Creator programme |
| `/pricing` | Membership plans and comparison |
| `/about` | Why MOSPHER exists, the desk, roadmap |
| `/standards` | Verification, independence, corrections, AI and privacy policy |
| `/contact` | Desk contact form (hands off to email) |
| `/login`, `/signup` | Auth UI shell (validated, intentionally not connected) |
| `/studio` | Creator Studio dashboard |
| `/studio/new` | Story editor with publish checklist and preview |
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
  brand/ ui/ site/ home/ markets/ news/ studio/ auth/
lib/
  content/          Typed editorial content and site configuration
  markets.ts        Snapshot builder: live CoinGecko or labelled sample
  types.ts          Shared domain types
supabase/schema.sql Initial relational model (not yet connected)
public/fonts/       Self-hosted Instrument Serif, Instrument Sans, JetBrains Mono
scripts/            Font fetch + brand guard
```

## Product decisions preserved from the brief

- Public reading; authenticated creator publishing.
- News is independent of tokens.
- Existing token association is supported; token creation is optional, later, and never required for coverage.
- Verification is separate from token activity and market performance.
- Sponsored placement must be labelled and is excluded from the wire.
- Sample market values are never presented as live data.
- Corrections are dated and preserved.

## Documentation

- [`PRODUCT.md`](./PRODUCT.md) — the product specification implemented here.
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — stack, rendering model, design system and integration plan.
- [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) — exact build state and where the next session should continue.
- [`CHANGELOG.md`](./CHANGELOG.md) — milestone history.

## Status

Milestone 1 (frontend + homepage) is implemented. Authentication, persistence and on-chain payouts are **not** connected; the UI states this explicitly where relevant. See `DEVELOPMENT_STATUS.md` for the verified build state.
