-- ---------------------------------------------------------------------------
-- Profile wallet privacy checks.
--
-- Run in the Supabase SQL editor or psql as a privileged role, one block at a
-- time. Nothing here writes data; the role/claim settings are transaction-local.
--
-- Expected:
--   * anon cannot select wallet_address or execute own_wallet()
--   * an authenticated user reading own_wallet() sees at most their own row
--   * a different authenticated uid sees zero rows
-- ---------------------------------------------------------------------------

-- Static privilege contract.
select
  has_column_privilege('anon', 'public.profiles', 'wallet_address', 'SELECT') as anon_can_read_wallet,
  has_column_privilege('authenticated', 'public.profiles', 'wallet_address', 'SELECT') as auth_can_read_wallet,
  has_column_privilege('anon', 'public.profiles', 'username', 'SELECT') as anon_can_read_profile,
  has_function_privilege('anon', 'public.own_wallet()', 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', 'public.own_wallet()', 'EXECUTE') as auth_can_execute;

-- Owner vs other authenticated user. Replace the UUID with a real profile id
-- from public.profiles, then run each block separately.
--
-- begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims',
--     json_build_object('sub', '<profile-uuid>', 'role', 'authenticated')::text, true);
--   select set_config('request.jwt.claim.sub', '<profile-uuid>', true);
--   select * from public.own_wallet();          -- at most one row
--   select wallet_address from public.profiles; -- expected: 42501
-- rollback;
--
-- begin;
--   set local role authenticated;
--   select set_config('request.jwt.claims',
--     json_build_object('sub', '00000000-0000-4000-8000-000000000000', 'role', 'authenticated')::text, true);
--   select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000000', true);
--   select * from public.own_wallet();          -- expected: zero rows
-- rollback;
