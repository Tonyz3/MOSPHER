# Development status

**Last updated:** 02 December 2026
**Milestone:** 1 — frontend and homepage
**Verified state:** `npm run brand:check` ✅ · `npx tsc --noEmit` ✅ · `next build` ✅ (37 routes)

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
and `npm run brand:check` enforces that in CI.

## 2. Build state

### Complete

| Area | What exists |
| --- | --- |
| Design system | `app/globals.css`: tokens (`@theme`), base typography, component classes (`.btn`, `.chip`, `.input`, `.eyebrow`, `.article-body`), motion + reduced-motion, reveal utilities |
| Type | Self-hosted Instrument Serif, Instrument Sans, JetBrains Mono (`public/fonts`, 4 files, ~104 kB) |
| Content layer | Typed fixtures in `lib/content`: 8 stories, 5 events, 6 assets, 3 plans, site config. Shared types in `lib/types.ts` |
| Market data | `lib/coingecko.ts` → `lib/markets.ts` → `/api/markets`, with an explicit `mode: 'live' \| 'sample'` |
| Layouts | Root (metadata, fonts, skip link), marketing (header + ticker + footer), auth (split screen), studio (app shell) |
| Homepage | Hero instrument, the wire, market snapshot, signal chain, events, studio, standards, pricing, FAQ, closing CTA |
| The Wire | `/news` filterable archive with empty state and sticky rail |
| Article | `/news/[slug]` — body blocks, source list, verification panel, linked assets/event, related stories, JSON-LD |
| Markets | `/markets` sortable table, movers, coverage index, methodology |
| Asset page | `/markets/[symbol]` — chart, stats, contract copy, reporting, events |
| Event tracker | `/events` — dated timelines, state labels, linked stories |
| Creator programme | `/creators` |
| Membership | `/pricing` — plan toggle, comparison matrix, billing FAQ |
| About | `/about` — thesis, principles, desk, roadmap |
| Standards | `/standards` — verification ladder, independence, corrections log, AI, privacy |
| Contact | `/contact` — validated form that hands off to the email client |
| Legal | `/legal/terms`, `/legal/privacy` — structured placeholders with a visible preview notice |
| Auth shell | `/login`, `/signup` — validated, preview state, no fake OAuth |
| Studio | `/studio` dashboard, `/studio/new` editor (checklist, preview, local autosave, draft seeding) |
| Search | ⌘K / `/` command palette over stories, events, assets, pages |
| Discovery | `sitemap.ts`, `robots.ts`, `/rss.xml`, per-page metadata, `app/not-found.tsx` |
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
- **Payments / payouts** — illustrative figures only.
- **Market history** — sparklines and the asset chart are deterministic sample
  series; live mode samples CoinGecko's 7-day series.

## 3. Verification performed

```bash
npm run brand:check     # no legacy identity strings in app/, components/, lib/, supabase/, public/
npx tsc --noEmit        # clean, strict
npx next build          # 37 routes, 0 errors
```

Browser checks on a production build:

- Every route returns 200; an unknown slug returns 404.
- No console errors on the homepage, article, events, markets, pricing, auth or studio pages.
- No horizontal overflow at 375 px, 768 px or 1000 px.
- Lighthouse (homepage): **accessibility 100, best practices 100, SEO 100**.

Two defects were found by that pass and fixed:

- `Reveal` used `threshold: 0.08`, so a block taller than 12 viewports could never
  reveal on a phone. It now uses `threshold: 0` with the same root margin.
- `--color-faint` (#6b6861) failed WCAG AA at small sizes (3.6:1). It is now
  #7f7c75 (≈4.9:1 on ink), and the header's ⌘K hint is `aria-hidden` so it no
  longer breaks the visible-label/accessible-name match.

Build output summary:

- 29 static routes, 2 SSG route groups (`/news/[slug]` × 8, `/markets/[symbol]` × 6)
- 3 dynamic routes: `/api/markets`, `/signup` (search params), `/studio/new` (search params)
- First load JS shared: 103 kB

Manual checks: 320 / 768 / 1280 px layouts, keyboard navigation of the header
drawer, search dialog and accordion, and a no-JS render of the homepage.

## 4. Known issues and environment notes

1. **`@next/swc-win32-x64-msvc` fails to load** in this sandbox ("not a valid
   Win32 application"). Next falls back to the WASM compiler and the build
   succeeds, only slower. This is an environment artefact, not a repo defect:
   reinstall dependencies on a normal machine to restore the native binary.
2. **`package-lock.json` was generated from a mirror** and its `resolved` URLs
   were normalised to `registry.npmjs.org`; integrity hashes are unchanged.
   Run one clean `npm ci` on a normal connection before relying on it in CI.
3. **No automated tests.** Verification is typecheck + build + manual route
   review. Add Playwright or Vitest when behaviour (not markup) lands.
4. **Legal copy is a placeholder** and has not been reviewed by counsel.
5. **No OG images or security headers** yet.
6. **Live market mode is untested against a real key** (no key available in the
   sandbox). The sample path is fully exercised.

## 5. Where the next session should start

In priority order:

1. **Supabase foundation.** Apply `supabase/schema.sql` (rebranded, with a
   `corrections` table and verification states aligned to the UI), enable RLS
   on every table, and add public-read / owner-write policies before exposing
   anything.
2. **Auth.** Supabase Auth with magic link + OAuth, middleware protecting
   `/studio`, `profiles` mapping, editor role claims.
3. **Publishing.** Server actions for publication CRUD, source attachments and
   verification transitions. Replace `lib/content` imports with typed queries —
   keep the existing domain types so components do not change.
4. **Billing.** Stripe Checkout + signed webhook → `subscriptions`; entitlement
   helper consumed by server components. Never trust the success redirect.
5. **Payouts.** Verify Solana wallet ownership by signed message, compute splits
   server-side, record transaction signatures, publish receipts.
6. **Polish.** OG images, security headers, lockfile, tests.

## 6. Conventions to keep

- Server Components by default; `'use client'` only for genuine interaction.
- Content lives in `lib/content` as typed data, never inline in JSX.
- Every market surface must render its `mode` (live vs sample). Never present
  sample values as live.
- No new runtime dependencies without a reason; charts, artwork and motion are
  hand-built.
- Simulated actions must state their limitation. No fake success states.
- Verification labels describe the record, not quality, and may move backwards.
- Corrections are appended and dated, never silent edits.
- Accessibility is not optional: focus rings, `aria-sort`, `aria-expanded`,
  `role="status"`, reduced-motion, and text alternatives for colour.
