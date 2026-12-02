# MOSPHER

**Intelligence moves markets.** A Solana-native crypto news, financial-intelligence and on-chain discovery platform.

MOSPHER connects independent reporting to the assets, events and on-chain records behind it. A story is not an isolated article: it carries a verification state, a source trail and links to the market context it describes.

This repository contains the complete frontend, light editorial system and intelligence homepage, rebranded from the original starter identity.

---

## What is in this build

- **A full editorial frontend** — homepage, the wire, article pages, markets, asset detail pages, event tracker, creator programme, membership, about, standards, contact and legal pages.
- **Creator Studio** — authenticated creator accounts, a persisted draft editor with structured sources, asset linking, a publish checklist and reader preview, plus dated corrections, retraction and byline editing. Supabase Auth/Postgres when configured; a clearly labelled local file store otherwise.
- **A real design system** — self-hosted type, tokens, components, motion and responsive layouts, built for the brand rather than borrowed from a template.
- **Server-side market data** — keyless CoinGecko through `/api/markets`, cached for 30–60 seconds, with global aggregates, Alternative.me sentiment and a desk-curated DexScreener watchlist. Every source and live/sample state is labelled.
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

Without `COINGECKO_API_KEY` the public CoinGecko endpoints are still used. If CoinGecko is unreachable, market surfaces render illustrative values and mark them **Sample**; they are never presented as live prices. Sentiment and token discovery fall back to explicit “unreachable” or “fixture” labels.

## Environment

| Variable | Purpose | Required |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Server-side CoinGecko key for live prices | No |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for metadata, sitemap and RSS | No (defaults to `https://mospher.news`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL; enables Supabase Auth and Postgres publishing | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key; used with RLS | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase key (unused by the creator workflow) | No |
| `MOSPHER_DATA_DIR` | Directory for the local development publishing store | No (defaults to `.data/`) |

Without the two public Supabase values, signup/login and publishing use a local
file store and the studio labels it **Local dev**. Apply
`supabase/migrations/20261202090000_publishing_system.sql` before pointing at a
Supabase project.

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
| `/` | Homepage: lead story, latest rail, dark market intelligence, events, token discovery, creators, standards |
| `/news` | Filterable story archive |
| `/news/[slug]` | Article with source trail, verification state, linked assets and event |
| `/markets` | Full market snapshot, movers and coverage index |
| `/markets/[symbol]` | Asset page: chart, stats, linked reporting and events |
| `/topic/[slug]` | Seven desk pages: Bitcoin, Ethereum, Solana, DeFi, Technology, Regulation, Analysis |
| `/events` | Dated event tracker |
| `/creators` | Creator programme |
| `/pricing` | Membership plans and comparison |
| `/about` | Why MOSPHER exists, the desk, roadmap |
| `/standards` | Verification, independence, corrections, AI and privacy policy |
| `/contact` | Desk contact form (hands off to email) |
| `/login`, `/signup` | Real signup/login/logout |
| `/studio` | Creator Studio dashboard for the signed-in creator |
| `/studio/new` | Persisted story editor with sources, assets, preview and publish gate |
| `/studio/profile` | Public byline and profile settings |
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
  content/          Typed editorial content, topic desks and creator profiles
  publishing/       Shared types, validation, Supabase adapter, local store, auth and public mapping
  markets.ts        Snapshot builder: live CoinGecko or labelled sample
  sentiment.ts      Alternative.me Fear & Greed, server-side
  dexscreener.ts    Curated Solana token watchlist, server-side
  types.ts          Shared domain types
supabase/
  schema.sql        Consolidated fresh-install schema
  migrations/       Incremental publishing system migration with RLS
public/fonts/       Self-hosted Newsreader, Instrument Sans, JetBrains Mono
scripts/            Font fetch + brand guard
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

## Status

Milestone 2 (light editorial system, full homepage and creator publishing) is
implemented. Creator accounts, drafts, publication, corrections and retractions
are real. The Supabase adapter and RLS migration are written but have not been
exercised against a live project, so this workspace verifies the labelled local
fallback. Billing and on-chain payouts are **not** connected; every affected
surface states this explicitly. See `DEVELOPMENT_STATUS.md` for the verified
build state.
