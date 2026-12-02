-- MOSPHER initial relational model (Supabase/Postgres)
--
-- Not applied yet. Milestone 1 ships static, typed content in lib/content;
-- this file is the intended home for that data once auth and persistence land.
-- Before production: enable RLS on every table, add policies, and validate
-- all payment signatures server-side. Never trust client-submitted payment status.
create extension if not exists pgcrypto;

create type public.publication_status as enum ('draft','pending_review','published','removed');
-- Matches the four reader-facing states on the site. "false" is deliberately
-- absent: a story is corrected, not deleted, so the record stays public.
create type public.verification_status as enum ('confirmed','developing','unverified','disputed');
create type public.event_status as enum ('developing','confirmed','resolved','disputed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  bio text,
  avatar_url text,
  reputation_score integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text,
  status public.event_status not null default 'developing',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id),
  event_id uuid references public.events(id),
  title text not null,
  slug text unique not null,
  body text not null,
  category text not null,
  status public.publication_status not null default 'draft',
  verification public.verification_status not null default 'unverified',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  url text not null,
  publisher text,
  source_type text,
  created_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  coingecko_id text unique,
  symbol text not null,
  name text not null,
  chain text,
  contract_address text,
  created_at timestamptz not null default now()
);

create table public.publication_assets (
  publication_id uuid references public.publications(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete cascade,
  relationship text not null default 'mentioned',
  primary key (publication_id, asset_id)
);

create table public.event_assets (
  event_id uuid references public.events(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete cascade,
  primary key (event_id, asset_id)
);

create table public.tokens (
  id uuid primary key default gen_random_uuid(),
  chain text not null default 'solana',
  mint_address text not null unique,
  name text,
  symbol text,
  source text,
  created_at timestamptz not null default now()
);

create table public.publication_tokens (
  publication_id uuid references public.publications(id) on delete cascade,
  token_id uuid references public.tokens(id) on delete cascade,
  relationship text not null default 'community-associated',
  primary key (publication_id, token_id)
);

create table public.payments (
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

-- Dated correction history. Rows are appended, never edited: the published
-- story body may be updated, but the record of what changed stays visible.
create table public.corrections (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  changed_at timestamptz not null default now(),
  summary text not null,
  original_text text,
  corrected_text text,
  created_by uuid references public.profiles(id)
);

-- Before production: enable RLS on every table, add policies, and validate
-- all payment signatures server-side. Never trust client-submitted payment status.
