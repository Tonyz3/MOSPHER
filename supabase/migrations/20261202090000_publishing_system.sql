-- MOSPHER publishing system
--
-- Adds the creator-facing publication model: profiles, drafts, structured
-- sources, linked assets, dated corrections, retractions and row-level
-- security. Safe to run against a fresh Supabase project and reconciles the
-- earlier four-state publication enum if schema.sql was applied previously.
--
-- The reader-facing verification states are deliberately separate from event
-- states: verified, unverified, disputed, corrected, retracted.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'publication_status') then
    create type public.publication_status as enum ('draft', 'pending_review', 'published', 'removed');
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'publication_verification') then
    create type public.publication_verification as enum (
      'verified', 'unverified', 'disputed', 'corrected', 'retracted'
    );
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'event_status') then
    create type public.event_status as enum ('developing', 'confirmed', 'resolved', 'disputed');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  bio text,
  avatar_url text,
  role text not null default 'creator',
  reputation_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_check check (role in ('creator', 'editor'))
);

alter table public.profiles add column if not exists role text not null default 'creator';
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- Publications
-- ---------------------------------------------------------------------------

create table if not exists public.publications (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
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

alter table public.publications add column if not exists dek text;
alter table public.publications add column if not exists event_slug text;
alter table public.publications add column if not exists developing boolean not null default false;
alter table public.publications add column if not exists featured boolean not null default false;
alter table public.publications add column if not exists sponsored boolean not null default false;
alter table public.publications add column if not exists read_minutes integer not null default 1;
alter table public.publications add column if not exists retracted_at timestamptz;
alter table public.publications add column if not exists retraction_reason text;

-- Reconcile the legacy four-state `verification_status` column, if present.
do $$
declare
  existing_type text;
begin
  select t.typname
    into existing_type
    from pg_attribute a
    join pg_type t on t.oid = a.atttypid
   where a.attrelid = 'public.publications'::regclass
     and a.attname = 'verification'
     and not a.attisdropped;

  if existing_type is not null and existing_type <> 'publication_verification' then
    alter table public.publications add column verification_new public.publication_verification;
    update public.publications
       set verification_new = case verification::text
         when 'confirmed' then 'verified'::public.publication_verification
         when 'developing' then 'unverified'::public.publication_verification
         when 'verified' then 'verified'::public.publication_verification
         when 'unverified' then 'unverified'::public.publication_verification
         when 'disputed' then 'disputed'::public.publication_verification
         when 'corrected' then 'corrected'::public.publication_verification
         when 'retracted' then 'retracted'::public.publication_verification
         else 'unverified'::public.publication_verification
       end;
    alter table public.publications drop column verification;
    alter table public.publications rename column verification_new to verification;
    alter table public.publications alter column verification set not null;
    alter table public.publications alter column verification set default 'unverified';
  end if;
end $$;

create index if not exists publications_creator_idx on public.publications (creator_id);
create index if not exists publications_status_idx on public.publications (status);
create index if not exists publications_published_idx on public.publications (published_at desc);
create index if not exists publications_category_idx on public.publications (category);

-- ---------------------------------------------------------------------------
-- Sources
-- ---------------------------------------------------------------------------

create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  publisher text not null,
  title text not null,
  url text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.sources add column if not exists publisher text;
alter table public.sources add column if not exists title text;
alter table public.sources add column if not exists url text;
alter table public.sources add column if not exists position integer not null default 0;

-- Source URLs are optional in the creator editor; the legacy table required one.
alter table public.sources alter column url drop not null;

create index if not exists sources_publication_idx on public.sources (publication_id, position);

-- ---------------------------------------------------------------------------
-- Assets
-- ---------------------------------------------------------------------------

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  coingecko_id text,
  symbol text not null,
  name text not null,
  chain text,
  contract_address text,
  created_at timestamptz not null default now()
);

create unique index if not exists assets_symbol_key on public.assets (symbol);

create table if not exists public.publication_assets (
  publication_id uuid references public.publications(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete cascade,
  relationship text not null default 'mentioned',
  primary key (publication_id, asset_id)
);

insert into public.assets (coingecko_id, symbol, name, chain) values
  ('bitcoin', 'BTC', 'Bitcoin', 'bitcoin'),
  ('ethereum', 'ETH', 'Ethereum', 'ethereum'),
  ('solana', 'SOL', 'Solana', 'solana'),
  ('binancecoin', 'BNB', 'BNB', 'bnb'),
  ('dogecoin', 'DOGE', 'Dogecoin', 'multi'),
  ('jupiter-exchange-solana', 'JUP', 'Jupiter', 'solana'),
  ('pyth-network', 'PYTH', 'Pyth Network', 'solana'),
  ('chainlink', 'LINK', 'Chainlink', 'multi')
on conflict (symbol) do nothing;

-- ---------------------------------------------------------------------------
-- Corrections
-- ---------------------------------------------------------------------------

create table if not exists public.corrections (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  changed_at timestamptz not null default now(),
  summary text not null,
  original_text text,
  corrected_text text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists corrections_publication_idx on public.corrections (publication_id, changed_at);

-- ---------------------------------------------------------------------------
-- Updated-at trigger
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists publications_touch_updated_at on public.publications;
create trigger publications_touch_updated_at
  before update on public.publications
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Profile bootstrap
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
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

drop trigger if exists on_auth_user_created on auth.users;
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

-- Profiles: public bylines, self-service writes.
drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable"
  on public.profiles for select
  using (true);

drop policy if exists "creators insert their own profile" on public.profiles;
create policy "creators insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "creators update their own profile" on public.profiles;
create policy "creators update their own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Publications: published rows are public; drafts stay with their creator.
drop policy if exists "published publications are readable" on public.publications;
create policy "published publications are readable"
  on public.publications for select
  using (status = 'published' or creator_id = auth.uid());

drop policy if exists "creators create their own publications" on public.publications;
create policy "creators create their own publications"
  on public.publications for insert
  to authenticated
  with check (creator_id = auth.uid());

drop policy if exists "creators update their own publications" on public.publications;
create policy "creators update their own publications"
  on public.publications for update
  to authenticated
  using (creator_id = auth.uid())
  with check (creator_id = auth.uid());

drop policy if exists "creators delete their own drafts" on public.publications;
create policy "creators delete their own drafts"
  on public.publications for delete
  to authenticated
  using (creator_id = auth.uid() and status <> 'published');

-- Sources: visible when the parent publication is visible.
drop policy if exists "sources follow publication visibility" on public.sources;
create policy "sources follow publication visibility"
  on public.sources for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = sources.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

drop policy if exists "creators write sources on their publications" on public.sources;
create policy "creators write sources on their publications"
  on public.sources for all
  to authenticated
  using (
    exists (
      select 1 from public.publications p
       where p.id = sources.publication_id
         and p.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.publications p
       where p.id = sources.publication_id
         and p.creator_id = auth.uid()
    )
  );

-- Assets are a shared reference table.
drop policy if exists "assets are readable" on public.assets;
create policy "assets are readable"
  on public.assets for select
  using (true);

drop policy if exists "publication assets follow publication visibility" on public.publication_assets;
create policy "publication assets follow publication visibility"
  on public.publication_assets for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_assets.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

drop policy if exists "creators write assets on their publications" on public.publication_assets;
create policy "creators write assets on their publications"
  on public.publication_assets for all
  to authenticated
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_assets.publication_id
         and p.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.publications p
       where p.id = publication_assets.publication_id
         and p.creator_id = auth.uid()
    )
  );

-- Corrections are append-only: readable with the publication, insertable by
-- its creator, never updated or deleted through the API.
drop policy if exists "corrections follow publication visibility" on public.corrections;
create policy "corrections follow publication visibility"
  on public.corrections for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = corrections.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

drop policy if exists "creators append corrections" on public.corrections;
create policy "creators append corrections"
  on public.corrections for insert
  to authenticated
  with check (
    exists (
      select 1 from public.publications p
       where p.id = corrections.publication_id
         and p.creator_id = auth.uid()
    )
  );
