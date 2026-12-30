-- ---------------------------------------------------------------------------
-- Token and payment base tables
--
-- These three tables are part of the consolidated fresh-install schema
-- (supabase/schema.sql) and are referenced by the Solana integration migration
-- (20261203090000) and the event-intelligence migration (20261203120000), but
-- no earlier migration created them. Without this migration `db push` fails at:
--
--   alter table public.tokens add column if not exists decimals ...
--   ERROR: relation "public.tokens" does not exist (SQLSTATE 42P01)
--
-- The definitions below match supabase/schema.sql exactly. They are idempotent
-- (`if not exists`), so re-running is safe. The timestamp is deliberately before
-- 20261203090000 so the existing Solana migration applies unchanged and the
-- migration history stays linear. RLS for these tables is enabled by the Solana
-- migration, which owns the token/publication policies and the service-role-only
-- payments contract.
-- ---------------------------------------------------------------------------

create table if not exists public.tokens (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid references public.profiles(id) on delete set null,
  chain text not null default 'solana',
  mint_address text not null unique,
  name text,
  symbol text,
  source text,
  decimals integer,
  program text,
  metadata_source text,
  cluster text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.publication_tokens (
  publication_id uuid references public.publications(id) on delete cascade,
  token_id uuid references public.tokens(id) on delete cascade,
  relationship text not null default 'community-associated',
  primary key (publication_id, token_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  payer_id uuid references public.profiles(id),
  publication_id uuid references public.publications(id),
  network text not null default 'solana',
  token_mint text not null,
  amount numeric not null,
  transaction_signature text unique not null,
  purpose text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
