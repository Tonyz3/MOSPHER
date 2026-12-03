-- MOSPHER relational model (Supabase/Postgres)
--
-- This file is the consolidated fresh-install schema. The incremental path is
-- supabase/migrations/20261202090000_publishing_system.sql, which reconciles an
-- earlier four-state publication enum if this schema had already been applied.
--
-- Reader-facing verification is separate from event state. A story is
-- verified, unverified, disputed, corrected or retracted; "false" is absent
-- because a story is corrected or retracted, never silently deleted.
create extension if not exists pgcrypto;

create type public.publication_status as enum ('draft', 'pending_review', 'published', 'removed');
create type public.publication_verification as enum (
  'verified', 'unverified', 'disputed', 'corrected', 'retracted'
);
create type public.event_status as enum ('developing', 'confirmed', 'resolved', 'disputed');

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  bio text,
  avatar_url text,
  role text not null default 'creator' check (role in ('creator', 'editor')),
  reputation_score integer not null default 0,
  -- Set only by the server after verifying an Ed25519 challenge signature.
  wallet_address text unique,
  wallet_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text,
  status public.event_status not null default 'developing',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Publications
-- ---------------------------------------------------------------------------

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid references public.events(id),
  title text not null,
  slug text unique not null,
  dek text,
  body text not null,
  category text not null,
  status public.publication_status not null default 'draft',
  verification public.publication_verification not null default 'unverified',
  event_slug text,
  developing boolean not null default false,
  featured boolean not null default false,
  sponsored boolean not null default false,
  read_minutes integer not null default 1,
  published_at timestamptz,
  retracted_at timestamptz,
  retraction_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index publications_creator_idx on public.publications (creator_id);
create index publications_status_idx on public.publications (status);
create index publications_published_idx on public.publications (published_at desc);
create index publications_category_idx on public.publications (category);

-- ---------------------------------------------------------------------------
-- Sources and assets
-- ---------------------------------------------------------------------------

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  publisher text not null,
  title text not null,
  url text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index sources_publication_idx on public.sources (publication_id, position);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  coingecko_id text unique,
  symbol text unique not null,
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

-- ---------------------------------------------------------------------------
-- Tokens and payments
-- ---------------------------------------------------------------------------

create table public.tokens (
  id uuid primary key default gen_random_uuid(),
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

-- Solana publication fee intents. The amount, treasury and reference are fixed
-- by the server; the client only submits a signature for verification.
create table public.publication_payment_intents (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null check (asset in ('SOL', 'USDC')),
  amount numeric not null check (amount > 0),
  amount_base_units numeric not null check (amount_base_units > 0),
  decimals integer not null,
  cluster text not null check (cluster in ('devnet', 'testnet', 'mainnet-beta')),
  reference text not null unique,
  wallet_address text not null,
  treasury_address text not null,
  memo text not null,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'expired', 'failed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  signature text unique,
  payer_address text,
  verified_at timestamptz,
  failure_reason text
);

create index publication_payment_intents_publication_idx
  on public.publication_payment_intents (publication_id);
create index publication_payment_intents_creator_idx
  on public.publication_payment_intents (creator_id);

-- A verified on-chain receipt. signature is unique, so a transaction cannot
-- settle two intents or two publications.
create table public.publication_payments (
  id uuid primary key default gen_random_uuid(),
  intent_id uuid not null unique
    references public.publication_payment_intents(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  asset text not null check (asset in ('SOL', 'USDC')),
  amount numeric not null check (amount > 0),
  amount_base_units numeric not null check (amount_base_units > 0),
  cluster text not null check (cluster in ('devnet', 'testnet', 'mainnet-beta')),
  signature text not null unique,
  payer_address text not null,
  verified_at timestamptz not null default now()
);

create index publication_payments_publication_idx
  on public.publication_payments (publication_id);

-- ---------------------------------------------------------------------------
-- Corrections
-- ---------------------------------------------------------------------------

-- Dated correction history. Rows are appended, never edited: the published
-- story body may be updated, but the record of what changed stays visible.
create table public.corrections (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  changed_at timestamptz not null default now(),
  summary text not null,
  original_text text,
  corrected_text text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index corrections_publication_idx on public.corrections (publication_id, changed_at);

-- ---------------------------------------------------------------------------
-- Seeded asset reference
-- ---------------------------------------------------------------------------

insert into public.assets (coingecko_id, symbol, name, chain) values
  ('bitcoin', 'BTC', 'Bitcoin', 'bitcoin'),
  ('ethereum', 'ETH', 'Ethereum', 'ethereum'),
  ('solana', 'SOL', 'Solana', 'solana'),
  ('binancecoin', 'BNB', 'BNB', 'bnb'),
  ('dogecoin', 'DOGE', 'Dogecoin', 'multi'),
  ('jupiter-exchange-solana', 'JUP', 'Jupiter', 'solana'),
  ('pyth-network', 'PYTH', 'Pyth Network', 'solana'),
  ('chainlink', 'LINK', 'Chainlink', 'multi');

-- ---------------------------------------------------------------------------
-- Timestamps and profile bootstrap
-- ---------------------------------------------------------------------------

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger publications_touch_updated_at
  before update on public.publications
  for each row execute function public.touch_updated_at();

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  candidate text;
  suffix integer := 0;
begin
  base_username := lower(regexp_replace(split_part(new.email, '@', 1), '[^a-z0-9]+', '', 'g'));
  if base_username = '' or base_username is null then
    base_username := 'creator';
  end if;
  candidate := left(base_username, 24);

  while exists (select 1 from public.profiles where username = candidate) loop
    suffix := suffix + 1;
    candidate := left(base_username, 20) || suffix::text;
  end loop;

  insert into public.profiles (id, username, display_name, bio, role)
  values (
    new.id,
    candidate,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(new.email, '@', 1)
    ),
    '',
    'creator'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.publications enable row level security;
alter table public.sources enable row level security;
alter table public.assets enable row level security;
alter table public.publication_assets enable row level security;
alter table public.corrections enable row level security;
alter table public.tokens enable row level security;
alter table public.publication_tokens enable row level security;
alter table public.payments enable row level security;
alter table public.publication_payment_intents enable row level security;
alter table public.publication_payments enable row level security;

-- Wallet columns are written only by the server after signature verification.
revoke update (wallet_address, wallet_verified_at) on public.profiles from anon, authenticated;

create policy "tokens are readable"
  on public.tokens for select using (true);

create policy "publication tokens follow visibility"
  on public.publication_tokens for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_tokens.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

-- publication_payment_intents and publication_payments intentionally have no
-- policies: only the service role may create or read them.

create policy "profiles are readable"
  on public.profiles for select using (true);

create policy "creators insert their own profile"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());

create policy "creators update their own profile"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "published publications are readable"
  on public.publications for select
  using (status = 'published' or creator_id = auth.uid());

create policy "creators create their own publications"
  on public.publications for insert to authenticated
  with check (creator_id = auth.uid());

create policy "creators update their own publications"
  on public.publications for update to authenticated
  using (creator_id = auth.uid()) with check (creator_id = auth.uid());

create policy "creators delete their own drafts"
  on public.publications for delete to authenticated
  using (creator_id = auth.uid() and status <> 'published');

create policy "sources follow publication visibility"
  on public.sources for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = sources.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

create policy "creators write sources on their publications"
  on public.sources for all to authenticated
  using (
    exists (
      select 1 from public.publications p
       where p.id = sources.publication_id and p.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.publications p
       where p.id = sources.publication_id and p.creator_id = auth.uid()
    )
  );

create policy "assets are readable"
  on public.assets for select using (true);

create policy "publication assets follow publication visibility"
  on public.publication_assets for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_assets.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

create policy "creators write assets on their publications"
  on public.publication_assets for all to authenticated
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_assets.publication_id and p.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.publications p
       where p.id = publication_assets.publication_id and p.creator_id = auth.uid()
    )
  );

create policy "corrections follow publication visibility"
  on public.corrections for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = corrections.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

create policy "creators append corrections"
  on public.corrections for insert to authenticated
  with check (
    exists (
      select 1 from public.publications p
       where p.id = corrections.publication_id and p.creator_id = auth.uid()
    )
  );

-- Before production: validate all payment signatures server-side. Never trust
-- client-submitted payment status.
