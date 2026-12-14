-- ---------------------------------------------------------------------------
-- Prompt 9 — discovery/editorial migration verification
--
-- Run in the Supabase SQL editor (or psql) against the target project after
-- applying 20261204120000_discovery_editorial.sql. Every statement is
-- read-only; it does not create, alter or delete anything.
-- ---------------------------------------------------------------------------

-- 1. Migration history (Supabase CLI projects). Expect all seven versions.
select version, name
from supabase_migrations.schema_migrations
order by version;

-- 2. All tables created by the seven migrations.
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'profiles', 'publications', 'sources', 'assets', 'publication_assets', 'corrections',
    'publication_payment_intents', 'publication_payments',
    'events', 'event_timeline', 'event_assets', 'event_tokens',
    'publication_revisions', 'publication_reviews', 'publication_views',
    'monetisation_services', 'sponsorship_campaigns', 'payment_disputes',
    'monetisation_audit',
    'ai_research_sessions', 'ai_research_sources', 'ai_analyses', 'ai_usage',
    'ai_research_publications',
    'editorial_picks'
  )
order by table_name;

-- 3. editorial_picks column contract.
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'editorial_picks'
order by ordinal_position;

-- 4. Expected indexes.
select indexname, indexdef
from pg_indexes
where schemaname = 'public' and tablename = 'editorial_picks'
order by indexname;

-- 5. updated_at trigger and its function.
select t.tgname, pg_get_triggerdef(t.oid) as definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'editorial_picks' and not t.tgisinternal;

select proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and proname = 'touch_updated_at';

-- 6. RLS must be enabled and there must be no browser policies.
select c.relname, c.relrowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'editorial_picks';

select polname, polcmd, polroles::regrole[]
from pg_policy
where polrelid = 'public.editorial_picks'::regclass;
-- Expect zero rows.

-- 7. Grants. service_role must be able to read/write; anon/authenticated may
-- hold table grants in Supabase by default but RLS (no policies) blocks them.
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'editorial_picks'
order by grantee, privilege_type;
