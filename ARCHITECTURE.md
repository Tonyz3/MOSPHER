# Architecture

## Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js 15 (App Router, React 19) | Server Components by default; static generation for editorial routes |
| Language | TypeScript (strict) | Path alias `@/*` |
| Styling | Tailwind CSS v4 + CSS custom properties | Tokens in `app/globals.css` via `@theme`; semantic classes in `@layer components` |
| Icons | `lucide-react` | Tree-shaken, no icon font |
| Data | Typed modules + CoinGecko, Alternative.me and DexScreener (all server-side) | No database in this milestone |
| Fonts | Self-hosted woff2 | Newsreader (variable normal + italic), Instrument Sans (variable), JetBrains Mono (variable) |

No state library, chart library, animation library or CSS-in-JS runtime is used. Charts, the orb and editorial artwork are hand-built SVG; interaction is React state plus CSS transitions.

## Rendering model

```
Request
  └─ app/layout.tsx                 root metadata, fonts, skip link
     ├─ (marketing)/layout.tsx      fetches market snapshot → SiteHeader + <main> + SiteFooter
     ├─ (auth)/layout.tsx           split-screen shell, no site nav
     └─ studio/layout.tsx           StudioShell (client) + dashboard/editor
```

- **Static by default.** Public marketing routes are statically generated or ISR, except the live/interactive surfaces (`/`, `/news`, `/discover`, `/events`, `/creators`, `/search`) which render on demand so published records and market data stay fresh. `getMarketSnapshot()` always attempts the keyless CoinGecko public API and revalidates every 30 s with an optional key, 60 s without. A paid Analyst/Pro key is selected with `COINGECKO_API_TIER=pro` and uses the `pro-api` host and `x-cg-pro-api-key` header; Demo keys use the free host and `x-cg-demo-api-key`. If the request fails, it returns labelled sample data instead of throwing.
- **Server Components** render all content, metadata and market tables. Client Components are limited to genuine interaction: header/drawer, search dialog, accordion, sortable table, pricing toggle, forms, editor, reveals.
- **No hydration of editorial data** beyond what a client component needs (e.g. the search index is a compact static list).

`app/(marketing)/markets/[symbol]` uses `generateStaticParams` with `dynamicParams = false`, so unknown tickers return 404 without a runtime lookup; uppercase tickers are 308-redirected to their lowercase canonical URL in `middleware.ts`. `app/(marketing)/news/[slug]` and `app/(marketing)/topic/[slug]` render on demand (`dynamicParams = true`) so creator publications and topic feeds appear immediately, while known fixture slugs are still prerendered.

## Directory map

```
app/
  layout.tsx                  Root: metadata, viewport, noscript reveal fallback
  globals.css                 Tokens, base styles, component classes, utilities
  icon.svg                    Favicon
  not-found.tsx               Standalone 404
  robots.ts / sitemap.ts
  rss.xml/route.ts
  api/markets/route.ts        JSON snapshot: { assets, mode, global, updatedAt, source }
  (marketing)/
    layout.tsx  page.tsx
    news/       page.tsx, [slug]/page.tsx
    markets/    page.tsx, [symbol]/page.tsx
    topic/      [slug]/page.tsx (seven desks)
    events/ creators/ pricing/ about/ standards/ contact/
    legal/terms/ legal/privacy/
  (auth)/login/ (auth)/signup/
  studio/page.tsx  studio/new/page.tsx
components/
  brand/       Logo, LogoMark
  ui/          Button, Reveal, SectionHeading, Sparkline, Delta, Badge, Avatar, CopyButton
  site/        Header, Footer, Ticker, SearchDialog, PageHeader, StoryCard*, StoryVisual,
               MarketTable, SignalOrb, Accordion, PricingTable, NewsletterForm, ContactForm, LegalDoc
  home/        MarketIntelligence, TokenBoard, CreatorSpotlight, StudioPreview, StandardsLadder
  markets/     PriceChart
  studio/      StudioShell, AudienceChart, StoryEditor
  auth/        AuthForm
lib/
  content/     site, stories, events, assets, plans, topics, creators (typed fixtures)
  markets.ts   Snapshot builder + deterministic sparkline fallback
  coingecko.ts Server-only CoinGecko fetch (keyless, Demo or paid Analyst/Pro)
  sentiment.ts Server-only Alternative.me Fear & Greed fetch
  dexscreener.ts Server-only Solana token snapshot + labelled fixture fallback
  format.ts    Currency / compact / percent / date helpers
  types.ts     Domain types
  verification.ts  Story and event label metadata
  search-index.ts  Static command-palette index
  seo.ts       Metadata factory
  publishing/  types, validation, Supabase adapter, local store, auth, public story mapping
supabase/
  schema.sql        Consolidated fresh-install schema
  migrations/       Publishing system migration with RLS
scripts/       fetch-fonts.mjs, check-brand.mjs
public/fonts/  Newsreader + Instrument Sans + JetBrains Mono (~340 kB total)
```

## Market data flow

```
        CoinGecko public API ─┐
   optional Demo/paid key ───┤──► lib/coingecko.ts
                             │      /coins/markets + /global
                             ▼
                   lib/markets.ts getMarketSnapshot()
                        │ live               │ unreachable
                        ▼                    ▼
              MarketSnapshot{mode:'live'}   MarketSnapshot{mode:'sample'}
                        │
        ┌───────────────┼───────────────────────┐
        ▼               ▼                       ▼
(marketing)/layout  market tables/homepage   /api/markets JSON
   header ticker     asset + article rails   (Cache-Control: 30s)
```

Global aggregates come from CoinGecko `/global` when it responds; otherwise
`deriveGlobal()` sums only the tracked assets and sets `source: 'tracked'`, so
the UI never calls tracked figures global. Sample values come from
`lib/content/assets.ts`; sparklines use a seeded PRNG from the symbol, so server
and client renders agree. `mode` is threaded through every market surface and
rendered as a visible label.

Two other data paths are deliberately narrow:

- `lib/sentiment.ts` reads Alternative.me Fear & Greed. If the feed fails, the
  homepage says so; it does not estimate a replacement number.
- `lib/dexscreener.ts` reads a fixed six-token Solana watchlist from
  DexScreener's `/tokens/v1/solana` endpoint, chooses the deepest pair per
  token and labels the fixture path “Fixture · not live”. It is not an
  algorithmic trending feed and carries no token promotion.

## Publishing data flow

```
browser form ──► /api/auth/* ─────────────► lib/publishing/auth.ts
                                              │ Supabase configured
                                              ▼
                                        Supabase Auth + cookies
                                              │ otherwise
                                              ▼
                                        local-store.ts (.data/)

studio editor ─► /api/studio/articles/* ──► lib/publishing/articles.ts
                                              │
                    ┌─────────────────────────┴─────────────────────────┐
                    ▼                                                   ▼
          lib/publishing/supabase.ts                         lib/publishing/local-store.ts
          publications + sources + assets + corrections      JSON document with scrypt hashes
                    │                                                   │
                    └─────────────────► lib/publishing/public.ts ◄──────┘
                                        articleToStory() → Story
                                              │
              /news, /news/[slug], homepage, topic desks, RSS, sitemap
```

The API resolves the session on the server; the client never supplies an author
id. Supabase RLS is the final authority for reads and writes. Published rows are
public; drafts and writes are limited to `auth.uid()`. The local fallback mirrors
the same ownership checks at the repository boundary and is labelled **Local
dev** everywhere it matters. Corrections are append-only; retraction stores a
public reason without removing the URL.

## Design system

Tokens live in `@theme`:

- Colours: `ink`, `ink-raised`, `panel`, `panel-2`, `line`, `line-strong`, `paper`, `paper-dim`, `muted`, `faint`, `signal`, `signal-soft`, `up`, `down`. The token names are historical: `ink` is now the warm page, `paper` the near-black type. `.surface-dark` flips the same tokens for market panels.
- Type: `font-display` (Newsreader), `font-sans` (Instrument Sans), `font-mono` (JetBrains Mono).
- Motion: named animations `marquee`, `orbit`, `breathe`, `blink`, `rise`.

Semantic component classes (`.btn`, `.chip`, `.card`, `.input`, `.eyebrow`, `.display`, `.article-body`, `.reveal`) keep repeated patterns consistent and let utilities override them (utilities layer beats components layer in Tailwind v4).

Fonts are self-hosted because:
1. no third-party request or layout shift on first paint;
2. the build works offline;
3. total type payload is ~340 kB rather than multiple CSS fetches.

## Accessibility implementation

- Root skip link targets `#main`.
- Header drawer: `role="dialog"`, `aria-modal`, Escape, body scroll lock, focus moved to the close button.
- Search: autofocus, ArrowUp/Down/Enter handling, Escape, Tab focus trap, `aria-label` and result count.
- `aria-sort` on sortable headers; every sort control is a real button.
- Accordion headings wrap buttons with `aria-expanded`/`aria-controls`; panels are labelled regions.
- Form errors are associated with `aria-describedby` and `aria-invalid`; async/status messages use `role="status"`.
- Colour is never the sole carrier of meaning: verification badges have text, deltas have signs/arrows, the sample state is written out.
- Reduced motion is handled globally and in `.reveal`.
- A `<noscript>` style block makes reveal-wrapped content visible without JS.

## Performance

- No image requests: all artwork is inline SVG or CSS gradients.
- No client-side chart or animation libraries.
- Static generation for the fixture archive and market pages; publishing,
  studio, homepage, wire, RSS and sitemap render on demand so new stories appear
  immediately.
- Fonts preloaded? Not currently — `font-display: swap` with subset files keeps first paint cheap; `next/font` local loading is a candidate follow-up.
- Market table and sparklines are server-rendered; only the sort state is client-side.

## Security

- `COINGECKO_API_KEY` and `COINGECKO_API_TIER` are read only in server modules and are never referenced from a client component. The paid path uses `https://pro-api.coingecko.com/api/v3` and sends the key only in the server-side `x-cg-pro-api-key` header.
- All external links/emails are static strings. Story bodies are stored as plain
  text and parsed into typed blocks; they are never rendered as raw HTML. The
  only `dangerouslySetInnerHTML` use is trusted JSON-LD.
- Auth and publishing requests are validated on the server. Passwords are
  handled by Supabase Auth when configured; the local fallback stores scrypt
  hashes with per-user salts and SHA-256 session-token hashes.
- Supabase RLS is enabled on profiles, publications, sources, assets,
  publication-assets and corrections. Service-role credentials are not used by
  the creator workflow.
- The local file store is development-only and should not be deployed.
- Security headers (CSP, HSTS) are not configured yet — recommend adding them at the host/proxy layer before launch.

## Integration plan (next milestone)

1. **Supabase verification**
   - Apply `supabase/migrations/20261202090000_publishing_system.sql` to a
     staging project; confirm the profile trigger, RLS, auth confirmation and
     all publishing transitions.
   - Add automated API/UI tests around the verified workflow.

2. **Editorial operations**
   - Reviewer role, moderation queue and scheduled publishing.

3. **Billing**
   - Stripe Checkout + webhook → `subscriptions` table; entitlement helper used by server components.
   - Do not trust client success redirects; verify webhook signatures.

4. **Payouts**
   - Verify Solana wallet ownership via signed message; compute splits server-side; record transaction signatures; never trust client-reported payment status.

5. **Observability**
   - Structured request logging, error reporting and a public status page.

## Known technical debt

- `npm install` was completed from a mirror after registry resets; the committed
  `package-lock.json` has had its `resolved` hosts normalised to npmjs.org but
  has not yet been exercised by `npm ci` on a clean machine.
- Legal copy is a placeholder and requires review.
- No automated test suite; verification is typecheck + production build + manual route checks.
- Security headers and OG images are not yet implemented.
- Market history is illustrative; live sparklines are sampled from CoinGecko's 7-day series, not a dedicated OHLC endpoint.
