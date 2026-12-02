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

- **Static by default.** All marketing routes are statically generated. `getMarketSnapshot()` always attempts the keyless CoinGecko public API and revalidates every 30 s with an optional key, 60 s without. If the request fails, it returns labelled sample data instead of throwing.
- **Server Components** render all content, metadata and market tables. Client Components are limited to genuine interaction: header/drawer, search dialog, accordion, sortable table, pricing toggle, forms, editor, reveals.
- **No hydration of editorial data** beyond what a client component needs (e.g. the search index is a compact static list).

`app/(marketing)/news/[slug]`, `app/(marketing)/markets/[symbol]` and `app/(marketing)/topic/[slug]` use `generateStaticParams` with `dynamicParams = false`, so unknown slugs return 404 without a runtime lookup.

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
  coingecko.ts Server-only CoinGecko fetch (keyless or demo key)
  sentiment.ts Server-only Alternative.me Fear & Greed fetch
  dexscreener.ts Server-only Solana token snapshot + labelled fixture fallback
  format.ts    Currency / compact / percent / date helpers
  types.ts     Domain types
  verification.ts  Story and event label metadata
  search-index.ts  Static command-palette index
  seo.ts       Metadata factory
supabase/schema.sql   Target relational model (not connected)
scripts/       fetch-fonts.mjs, check-brand.mjs
public/fonts/  Newsreader + Instrument Sans + JetBrains Mono (~340 kB total)
```

## Market data flow

```
        CoinGecko public API ─┐
   optional demo API key ────┤──► lib/coingecko.ts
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
- Static generation for all public pages; only genuine interactions hydrate.
- Fonts preloaded? Not currently — `font-display: swap` with subset files keeps first paint cheap; `next/font` local loading is a candidate follow-up.
- Market table and sparklines are server-rendered; only the sort state is client-side.

## Security

- `COINGECKO_API_KEY` is read only in server modules and is never referenced from a client component.
- All external links/emails are static strings; there is no user-generated HTML. Story blocks are rendered structurally, not with `dangerouslySetInnerHTML` (the only such use is trusted JSON-LD built from static content).
- Forms perform client-side validation only; no data is transmitted or persisted server-side in this milestone.
- Supabase service-role key is documented as server-only and unused.
- Security headers (CSP, HSTS) are not configured yet — recommend adding them at the host/proxy layer before launch.

## Integration plan (next milestone)

1. **Supabase**
   - Enable RLS on every table in `supabase/schema.sql`; add policies for public read of published rows, creator write of own drafts.
   - Server actions for publication CRUD, source attachments and verification transitions.
   - Replace `lib/content` imports with typed queries; keep the same domain types.

2. **Auth**
   - Supabase Auth (email magic link + OAuth), middleware-protected `/studio`.
   - Map `auth.users` to `profiles`; role claims for editor/reviewer.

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
