# Supabase setup and production readiness

MOSPHER runs without Supabase on a local JSON store so the public site and
Creator Studio remain usable in development. That store is **not** production
persistence; on a read-only serverless filesystem writes return
`503 CONFIGURATION`. Apply the schema and set the environment variables below
before treating any deployment as production.

Current status in this workspace: **connected and applied**. The project URL,
publishable key, server-only secret key and `SUPABASE_DB_URL` are configured for
project `iknebmrvemyahdxuyyjb`. All eleven migrations are applied and in sync; the
database has **28/28 required tables**, RLS enabled on all 28 and 31 policies.
`npm run supabase:verify` reports 40 passed, 0 skipped and 0 failed, and
`GET /api/health` reports `status: ok`, `schemaReady: true`. No `db reset` or
destructive statement has been run.

The app accepts both Supabase key generations: legacy JWT keys (`eyJ...`) or the
newer `sb_publishable_...` / `sb_secret_...` API keys, under the same variable
names. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` are also
accepted as aliases. Non-secret diagnostics are available at `GET /api/health`.

## 1. Required variables

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Yes | Project URL, e.g. `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Yes | Auth and RLS-protected reads; accepts `sb_publishable_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Yes | Wallet links, SPL metadata, payment receipts, event token links, admin checks; accepts `sb_secret_...` |
| `SUPABASE_DB_URL` | **Server only** | For migrations | Session pooler (5432) or direct Postgres URI used by `supabase db push` |
| `MOSPHER_EDITORIAL_REVIEW_REQUIRED` | Server | No | When `true`, creator submissions need editorial approval before publishing |
| `MOSPHER_EDITOR_EMAILS` | Server | Local only | Promotes matching local accounts; use `profiles.role` in production |
| `MOSPHER_ADMIN_EMAILS` | Server | Local only | Monetisation/AI admin allowlist; use roles in production |

Never prefix the service-role/secret key or `SUPABASE_DB_URL` with `NEXT_PUBLIC_`,
put them in a client component, or commit them. The app only reads them in
server modules and API routes.

The anon/publishable and service/secret keys authenticate PostgREST and Auth;
**they cannot run DDL**. Applying migrations needs a Postgres connection string
or a Management API token (`supabase login`).

## 2. Migration order

Apply every migration exactly once, in timestamp order. They are additive and
idempotent where practical, but order matters because later files reference
earlier tables and functions.

| # | File | Adds |
| --- | --- | --- |
| 1 | `supabase/migrations/20261202090000_publishing_system.sql` | Profiles, articles, revisions, corrections, sources, assets, editorial workflow, RLS |
| 2 | `supabase/migrations/20261203080000_token_and_payment_tables.sql` | Base `tokens`, `publication_tokens` and `payments` tables referenced by later migrations |
| 3 | `supabase/migrations/20261203090000_solana_integration.sql` | Wallet links, SPL token metadata, publication-fee intents and verified receipts |
| 4 | `supabase/migrations/20261203120000_event_intelligence.sql` | Event records, timelines, corrections and public read policies |
| 5 | `supabase/migrations/20261203150000_creator_studio.sql` | Review queue, revision/view contracts, analytics and profile fields |
| 6 | `supabase/migrations/20261203200000_monetisation.sql` | Service catalogue, campaigns, placements, disputes and audit records |
| 7 | `supabase/migrations/20261204100000_ai_research.sql` | Research runs, sources, usage counters and cache records |
| 8 | `supabase/migrations/20261204120000_discovery_editorial.sql` | Editorial picks and discovery ranking inputs |
| 9 | `supabase/migrations/20261204130000_api_role_grants.sql` | Table/sequence privileges and default privileges for `anon`, `authenticated` and `service_role` |
| 10 | `supabase/migrations/20261210120000_token_coingecko_id.sql` | Adds the nullable, unique `tokens.coingecko_id` column used when attaching a verified CoinGecko id |
| 11 | `supabase/migrations/20261214090000_profile_private_wallet.sql` | Replaces profile table-level `SELECT` with column grants that omit wallet fields, and adds the owner-only `public.own_wallet()` RPC |

`supabase/schema.sql` is the consolidated fresh-install schema. Use it only for
a brand-new project; an existing project must use the eleven migrations so data
is preserved. A fresh install on a project with hardened default privileges also
needs the grant statements from `20261204130000_api_role_grants.sql`, otherwise
PostgREST will return `permission denied` even though the tables exist.

Migration 11 is the profile privacy contract. RLS is row-level, so it cannot hide
one column: the migration revokes table `SELECT` on `public.profiles` and grants
only the non-wallet columns to `anon`/`authenticated`. The owner reads their own
wallet through `public.own_wallet()`, a `SECURITY DEFINER` function filtered by
`auth.uid()` and executable only by `authenticated`/`service_role`. Run
`supabase/checks/profile_wallet_privacy.sql` to confirm anon refusal and the
owner/other split.

The two setup migrations are additive repairs:

- `20261203080000` exists because `tokens`, `publication_tokens` and `payments`
  are defined in `supabase/schema.sql` but were absent from the original
  migration chain, so the Solana migration failed at
  `alter table public.tokens`.
- `20261204130000` exists because some projects (including this one) grant the
  API roles only `TRUNCATE/REFERENCES/TRIGGER/MAINTAIN` by default. Without
  explicit grants PostgREST returns `permission denied for table ...` even when
  every RLS policy is correct. It grants `SELECT` to `anon`/`authenticated`,
  `INSERT/UPDATE/DELETE` to `authenticated`, `ALL` to `service_role`, and matching
  default privileges for future tables. Profile writes stay column-scoped, so
  `wallet_address`, `role` and the verification fields remain service-role-only.

### Apply with the dashboard

1. Open **SQL Editor** in the Supabase dashboard.
2. Paste and run each file in the table above, in order.
3. Confirm no statement failed before running the next file.

### Apply with the CLI

The CLI is not installed globally; use `npx supabase@3.5.0`. `supabase init` has
already created `supabase/config.jsonc` and `supabase/.gitignore` in this
workspace. Either link the project interactively:

```bash
npx supabase@3.5.0 login
npx supabase@3.5.0 link --project-ref iknebmrvemyahdxuyyjb
npx supabase@3.5.0 db push
```

Or apply directly with a database URI (no Management API login required). Put the
**Session pooler** URI (port `5432`) or the **Direct connection** URI in
`SUPABASE_DB_URL`; do **not** use the transaction pooler on port `6543` for
migrations.

```bash
npx supabase@3.5.0 db push --remote="$SUPABASE_DB_URL" --dry-run --yes
npx supabase@3.5.0 db push --remote="$SUPABASE_DB_URL" --yes
```

### Apply without the CLI

If neither the dashboard nor the CLI is available, a workstation can apply the
files with any Postgres client over the Session pooler. Read each file, refuse
any file containing `drop table` or `drop column`, run it inside a transaction,
and record the version in `supabase_migrations.schema_migrations` so `db push`
stays in sync. The two additive files added in December 2026 are
`20261210120000_token_coingecko_id.sql` and
`20261214090000_profile_private_wallet.sql`; both were applied this way and
verified with `npm run supabase:verify`. Never run `db reset` against a project
with real data.

`--dry-run` lists the pending migrations before anything changes. `db push` is
additive: it applies pending migrations and never resets the database, drops a
table or deletes rows. Never run `supabase db reset` against this project.

PowerShell does not load `.env.local` automatically, so `$env:SUPABASE_DB_URL`
is empty unless it is assigned first. Read it from the file without echoing it:

```powershell
$env:SUPABASE_DB_URL = ((Get-Content .env.local | Where-Object { $_ -match '^\s*SUPABASE_DB_URL\s*=' } | Select-Object -First 1) -replace '^\s*SUPABASE_DB_URL\s*=\s*','').Trim()
```

If the password contains reserved URI characters, percent-encode them in
`.env.local` (`+` to `%2B`, `/` to `%2F`, `?` to `%3F`, `#` to `%23`). A literal
`+` or `/` makes the connection string unparsable.

`supabase db push` applies pending migrations from `supabase/migrations/` in
lexical order. Do not rename the files: their timestamps are the order.

## 3. RLS verification

Run these after the migrations. They must all return the expected result.

```sql
-- Every application table must have RLS enabled.
select relname, relrowsecurity
from pg_class
where relnamespace = 'public'::regnamespace
  and relkind = 'r'
  and relname in (
    'profiles','publications','sources','assets','publication_assets',
    'corrections','tokens','publication_tokens','payments',
    'publication_payment_intents','publication_payments','events',
    'event_timeline','event_tokens','event_assets','publication_revisions',
    'publication_reviews','publication_views','monetisation_services',
    'sponsorship_campaigns','payment_disputes','monetisation_audit',
    'ai_research_sessions','ai_research_sources','ai_analyses','ai_usage',
    'ai_research_publications','editorial_picks'
  )
order by relname;

-- Policies must exist for the tables the public reads.
select schemaname, tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

Functional checks with the **anon** key (not the service-role key):

1. `select * from publications` returns only `status = 'published'` rows. Drafts,
   submitted and in-review rows must not appear.
2. `select * from events` returns public events; unpublished drafts must not
   appear.
3. Inserting or updating a publication as an anonymous user fails.
4. A signed-in creator can read and update only their own drafts. Another
   creator's draft is invisible and unwritable.
5. `payments`, `publication_payment_intents`, `publication_payments`,
   `sponsorship_campaigns` and `editorial_picks` are not readable or writable by
   anonymous or non-owner sessions; those operations go through the server-only
   secret key.
6. The service-role key can perform the server-side operations the API routes
   need, but is never sent to the browser.

If check 1 or 2 returns a draft, stop: public pages would expose unpublished
work. Fix the policy before deploying.

## 4. Editorial workflow verification

Use a staging project only.

1. Sign up two accounts: a creator and an editor.
2. In `profiles`, set the editor account's `role` to `editor`.
3. As the creator, create a draft in `/studio/new`, save it, reload the page and
   confirm the content persisted.
4. Submit for review. Confirm the draft disappears from the public newsroom and
   search.
5. As the editor, open `/studio/review`, read the revision and approve it.
6. Publish. Confirm the story appears at `/news/<slug>`, in `/search`, in
   `/rss.xml` and in the sitemap.
7. Add a correction as the editor. Confirm the public article shows the dated
   correction and the original text remains in the revision history.
8. Confirm a second creator cannot view or edit the first creator's draft.
9. Repeat with `MOSPHER_EDITORIAL_REVIEW_REQUIRED=true` and confirm direct
   publish is blocked until approval.

The optional Playwright spec exercises this against a dedicated staging project:

```bash
E2E_BASE_URL=https://<staging-host> \
E2E_SUPABASE_URL=... \
E2E_SUPABASE_ANON_KEY=... \
E2E_SUPABASE_SERVICE_ROLE_KEY=... \
E2E_SUPABASE_EDITOR_EMAIL=... \
E2E_SUPABASE_EDITOR_PASSWORD=... \
E2E_SUPABASE_PICK_SLUG=... \
E2E_SUPABASE_ALLOW_WRITE=true \
npm run test:e2e:supabase
```

Never point that spec at production or a project with real reader data.

## 5. Schema and environment verification

Non-secret status (works with the app running):

```bash
curl http://localhost:3000/api/health
```

It returns the configured host, whether each key is a publishable/secret/JWT
generation, `schemaReady`, and the list of missing tables. It never returns a
key or a database URL. A healthy project returns `status: ok`,
`schemaReady: true` and `presentCount: 28`; `schemaReady: false` with a list of
tables means the migrations have not been applied.

With `.env.local` populated:

```bash
npm run supabase:verify
```

The script exits `0` when the required tables, columns and policies are present,
`2` when credentials are missing, and `1` on a schema, grant or RLS mismatch. It
does not print key material. It uses bounded row reads rather than `HEAD` and
treats a missing table as a failure, so it cannot report success on an empty
project. A healthy run is 31 passed, 1 skipped (no profile exists for the
editorial write probe) and 0 failed.

## 6. Production requirements

- Set all three Supabase variables in the hosting provider's encrypted
  environment, scoped to Production and Preview separately.
- Apply migrations **before** deploying code that expects them.
- Add the production and preview callback URLs to Supabase Auth redirect URLs.
- Keep the service-role key server-only. Rotate it if it is ever exposed.
- Enable point-in-time recovery/backups and a retention policy for editorial
  records.
- Keep `MOSPHER_DATA_DIR` unset in production. Serverless filesystems are
  read-only and the JSON store is not durable.
- Restrict the editor/admin role in `profiles`; do not rely on local email
  allowlists.
- Re-run the RLS checks after any policy change and after every migration.

## 7. Local development vs production persistence

| Mode | Storage | Writes | Intended use |
| --- | --- | --- | --- |
| No Supabase env | `.data/*.json` (or `MOSPHER_DATA_DIR`) | Work on a writable disk | Local development, tests, audits |
| No Supabase env on Vercel | `.data/*.json` | `503 CONFIGURATION` | Public reading only; no fake success |
| Supabase env set | Postgres + RLS | Real persistence | Staging and production |

The studio displays a banner whenever the local store is active so a local
screenshot can never be mistaken for production persistence.
