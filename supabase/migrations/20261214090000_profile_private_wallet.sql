-- ---------------------------------------------------------------------------
-- Profiles stay public; wallet addresses do not.
--
-- The earlier grant migration gave anon and authenticated table-wide SELECT on
-- public.profiles, which also exposed wallet_address and wallet_verified_at to
-- any visitor. RLS is row-level, so it cannot hide a column. Replace the
-- table-level grant with an explicit column grant that omits the wallet.
--
-- The owner still needs the linked wallet in the Creator Studio. `own_wallet()`
-- is a security-definer function filtered by auth.uid(); it returns at most the
-- caller's own row. No anon or other authenticated user can read someone
-- else's wallet through it.
--
-- Re-running is safe: GRANT/REVOKE and CREATE OR REPLACE are idempotent.
-- ---------------------------------------------------------------------------

revoke select on public.profiles from anon, authenticated;

grant select (
  id,
  username,
  display_name,
  bio,
  avatar_url,
  role,
  created_at,
  expertise,
  location,
  website_url,
  twitter_url,
  telegram_url,
  other_url,
  verification,
  verified_at,
  featured,
  updated_at
) on public.profiles to anon, authenticated;

create or replace function public.own_wallet()
returns table (wallet_address text, wallet_verified_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select p.wallet_address, p.wallet_verified_at
  from public.profiles p
  where p.id = auth.uid()
$$;

revoke all on function public.own_wallet() from public, anon;
grant execute on function public.own_wallet() to authenticated, service_role;

comment on function public.own_wallet() is
  'Returns the calling user''s linked Solana wallet only. Wallet columns are not selectable by browser roles.';
