-- ---------------------------------------------------------------------------
-- API role privileges for the public schema
--
-- The schema migrations create the tables, enable RLS and define policies, but
-- they rely on the project's default privileges to grant the PostgREST roles
-- table access. On this project the `postgres` default ACL grants only
-- TRUNCATE/REFERENCES/TRIGGER/MAINTAIN to anon, authenticated and service_role,
-- so every API read and write failed with "permission denied for table ..."
-- even though the RLS policies were correct.
--
-- This migration grants the table privileges those policies assume:
--   * anon / authenticated: SELECT (RLS still decides which rows are visible)
--   * authenticated: INSERT/UPDATE/DELETE (RLS still decides which rows)
--   * service_role: ALL (server-only; it bypasses RLS by design)
--
-- Column-level grants on public.profiles preserve the trust boundary:
--   * wallet_address / wallet_verified_at stay service-role-only
--   * role / reputation_score / verification / verified_at / featured stay
--     service-role-only, so a creator cannot promote themselves to editor
--
-- It also updates default privileges so future tables created by `postgres`
-- receive the same grants. Re-running is safe: GRANT and REVOKE are idempotent.
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;

grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- Profiles are the only table with browser-writable columns that must not be
-- writable wholesale. Replace the table-level write grants with column grants.
revoke insert, update on public.profiles from authenticated;
grant insert (id, username, display_name, bio, avatar_url)
  on public.profiles to authenticated;
grant update (
  display_name,
  username,
  bio,
  expertise,
  location,
  website_url,
  twitter_url,
  telegram_url,
  other_url,
  avatar_url,
  updated_at
) on public.profiles to authenticated;

-- Keep the original wallet protection explicit even though the column grants
-- above already omit the wallet columns.
revoke update (wallet_address, wallet_verified_at) on public.profiles
  from anon, authenticated;

alter default privileges in schema public
  grant select on tables to anon, authenticated;
alter default privileges in schema public
  grant insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated, service_role;
