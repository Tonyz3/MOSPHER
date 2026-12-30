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

create type public.publication_status as enum (
  'draft', 'pending_review', 'published', 'rejected', 'archived', 'removed'
);
create type public.publication_verification as enum (
  'verified', 'unverified', 'disputed', 'corrected', 'retracted'
);
create type public.event_status as enum ('developing', 'confirmed', 'resolved', 'disputed');
create type public.event_state as enum ('ongoing', 'completed');
create type public.event_verification as enum (
  'unverified', 'under_review', 'verified', 'disputed', 'corrected'
);
create type public.event_timeline_kind as enum (
  'original', 'follow_up', 'correction', 'update'
);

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
  -- Self-declared beat, not a credential.
  expertise text,
  location text,
  website_url text,
  twitter_url text,
  telegram_url text,
  other_url text,
  -- Set only by an editor/admin. Never inferred from activity or payments.
  verification text not null default 'unverified'
    check (verification in ('unverified', 'verified')),
  verified_at timestamptz,
  featured boolean not null default false,
  -- Set only by the server after verifying an Ed25519 challenge signature.
  wallet_address text unique,
  wallet_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_username_lower_key on public.profiles (lower(username));
create index profiles_featured_idx on public.profiles (featured, created_at desc);

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  summary text,
  description text,
  category text not null default 'Markets',
  status public.event_status not null default 'developing',
  state public.event_state not null default 'ongoing',
  verification public.event_verification not null default 'unverified',
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  related_slugs text[] not null default '{}',
  created_by uuid constraint events_created_by_fkey references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index events_updated_idx on public.events (updated_at desc);
create index events_creator_idx on public.events (created_by);
create index events_state_idx on public.events (state);

-- Dated, append-only record of how an event developed.
create table public.event_timeline (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  at timestamptz not null,
  kind public.event_timeline_kind not null default 'update',
  title text not null,
  note text,
  publication_slug text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index event_timeline_event_idx on public.event_timeline (event_id, at desc);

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
  publication_type text not null default 'news_report'
    check (publication_type in (
      'breaking_news', 'news_report', 'analysis', 'opinion', 'research', 'historical_report'
    )),
  tags text[] not null default '{}',
  status public.publication_status not null default 'draft',
  verification public.publication_verification not null default 'unverified',
  event_slug text,
  developing boolean not null default false,
  featured boolean not null default false,
  sponsored boolean not null default false,
  featured_image_url text,
  seo_title text,
  seo_description text,
  -- Private working notes. Never rendered on the public article.
  author_notes text,
  read_minutes integer not null default 1,
  published_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  retracted_at timestamptz,
  retraction_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index publications_creator_idx on public.publications (creator_id);
create index publications_status_idx on public.publications (status);
create index publications_published_idx on public.publications (published_at desc);
create index publications_category_idx on public.publications (category);
create index publications_type_idx on public.publications (publication_type);
create index publications_submitted_idx on public.publications (submitted_at asc)
  where status = 'pending_review';
create index publications_tags_idx on public.publications using gin (tags);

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
  creator_id uuid references public.profiles(id) on delete set null,
  chain text not null default 'solana',
  mint_address text not null unique,
  name text,
  symbol text,
  coingecko_id text,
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

create table public.event_tokens (
  event_id uuid references public.events(id) on delete cascade,
  token_id uuid references public.tokens(id) on delete cascade,
  relationship text not null default 'community-associated',
  primary key (event_id, token_id)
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
  purpose text not null default 'publication_fee'
    check (purpose in ('publication_fee', 'featured_placement', 'sponsored_campaign', 'premium_service')),
  campaign_id uuid,
  service_key text not null default 'publication_fee',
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
    check (status in ('pending', 'submitted', 'confirming', 'verified', 'failed', 'expired', 'under_review')),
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
  purpose text not null default 'publication_fee'
    check (purpose in ('publication_fee', 'featured_placement', 'sponsored_campaign', 'premium_service')),
  campaign_id uuid,
  service_key text not null default 'publication_fee',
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
-- Monetisation: service catalogue, sponsorship campaigns, disputes, audit
-- ---------------------------------------------------------------------------

-- Server-owned catalogue. Prices are decimal strings in JSON so no feature
-- hardcodes an amount and no floating-point money is introduced.
create table public.monetisation_services (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text not null,
  purpose text not null
    check (purpose in ('publication_fee', 'featured_placement', 'sponsored_campaign', 'premium_service')),
  enabled boolean not null default true,
  mandatory boolean not null default false,
  publication_types text[] not null default '{}',
  prices jsonb not null default '[]'::jsonb,
  placement text
    check (placement is null or placement in ('homepage_featured', 'newsroom_featured', 'category_featured', 'trending_promotion')),
  duration_days integer
    check (duration_days is null or (duration_days >= 1 and duration_days <= 90)),
  updated_at timestamptz not null default now()
);

-- Editorial approval and payment remain separate columns/states. An active row
-- only counts while now() is inside [start_at, end_at); expiry is evaluated at
-- read time so a placement cannot outlive its paid window.
create table public.sponsorship_campaigns (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  publication_slug text not null,
  publication_title text not null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  placement text not null
    check (placement in ('homepage_featured', 'newsroom_featured', 'category_featured', 'trending_promotion')),
  service_key text not null,
  status text not null default 'draft'
    check (status in ('draft', 'awaiting_payment', 'payment_confirmed', 'under_review', 'approved', 'active', 'rejected', 'completed', 'cancelled')),
  price_amount numeric not null check (price_amount > 0),
  price_asset text not null check (price_asset in ('SOL', 'USDC')),
  price_base_units numeric not null check (price_base_units > 0),
  duration_days integer not null check (duration_days >= 1 and duration_days <= 90),
  start_at timestamptz,
  end_at timestamptz,
  payment_intent_id uuid,
  payment_id uuid,
  paid_at timestamptz,
  submitted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index sponsorship_open_placement_key
  on public.sponsorship_campaigns (publication_id, placement)
  where status in ('awaiting_payment', 'payment_confirmed', 'under_review', 'approved', 'active');

create index sponsorship_campaigns_creator_idx
  on public.sponsorship_campaigns (creator_id, created_at desc);
create index sponsorship_campaigns_publication_idx
  on public.sponsorship_campaigns (publication_id, created_at desc);
create index sponsorship_campaigns_active_idx
  on public.sponsorship_campaigns (status, start_at, end_at);
create index publication_payment_intents_campaign_idx
  on public.publication_payment_intents (campaign_id);
create index publication_payments_campaign_idx
  on public.publication_payments (campaign_id);

alter table public.publication_payment_intents
  add constraint publication_payment_intents_campaign_fk
  foreign key (campaign_id) references public.sponsorship_campaigns(id) on delete set null;
alter table public.publication_payments
  add constraint publication_payments_campaign_fk
  foreign key (campaign_id) references public.sponsorship_campaigns(id) on delete set null;

-- Disputes track a manual review and an explicitly recorded refund state. A
-- resolved dispute never implies that an on-chain transfer was reversed.
create table public.payment_disputes (
  id uuid primary key default gen_random_uuid(),
  payment_intent_id uuid not null references public.publication_payment_intents(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null
    check (kind in ('duplicate_payment', 'incorrect_amount', 'wrong_network', 'wrong_asset', 'campaign_rejection', 'other')),
  status text not null default 'open'
    check (status in ('open', 'under_review', 'resolved', 'rejected')),
  note text not null,
  resolution text,
  refund_status text not null default 'none'
    check (refund_status in ('none', 'requested', 'approved', 'sent', 'declined')),
  previous_intent_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null
);

create index payment_disputes_creator_idx
  on public.payment_disputes (creator_id, created_at desc);
create index payment_disputes_intent_idx
  on public.payment_disputes (payment_intent_id);

create table public.monetisation_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  entity_type text not null
    check (entity_type in ('payment', 'campaign', 'service', 'dispute')),
  entity_id text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index monetisation_audit_created_idx
  on public.monetisation_audit (created_at desc);
create index monetisation_audit_entity_idx
  on public.monetisation_audit (entity_type, entity_id);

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
-- Revisions, editorial review and view records
-- ---------------------------------------------------------------------------

-- Immutable snapshot captured before a non-draft publication changes.
create table public.publication_revisions (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  note text,
  title text not null,
  dek text,
  body text not null,
  status public.publication_status not null,
  verification public.publication_verification not null,
  created_at timestamptz not null default now()
);

create index publication_revisions_publication_idx
  on public.publication_revisions (publication_id, created_at desc);

-- Append-only editorial decisions. A creator can read their own; editors can
-- read all. Self-review is blocked in the application layer.
create table public.publication_reviews (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  decision text not null
    check (decision in ('approved', 'rejected', 'changes_requested')),
  note text,
  created_at timestamptz not null default now()
);

create index publication_reviews_publication_idx
  on public.publication_reviews (publication_id, created_at asc);
create index publication_reviews_reviewer_idx
  on public.publication_reviews (reviewer_id, created_at desc);

-- One row per publication, salted reader hash and UTC day. The hash is computed
-- server-side from IP + user agent + salt; neither raw value is stored.
create table public.publication_views (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  slug text not null,
  visitor_hash text not null,
  viewed_at timestamptz not null default now(),
  view_date date not null default ((now() at time zone 'utc')::date)
);

create unique index publication_views_daily_key
  on public.publication_views (publication_id, visitor_hash, view_date);
create index publication_views_publication_idx
  on public.publication_views (publication_id, viewed_at desc);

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
alter table public.events enable row level security;
alter table public.event_timeline enable row level security;
alter table public.event_tokens enable row level security;
alter table public.event_assets enable row level security;
alter table public.publications enable row level security;
alter table public.sources enable row level security;
alter table public.assets enable row level security;
alter table public.publication_assets enable row level security;
alter table public.corrections enable row level security;
alter table public.publication_revisions enable row level security;
alter table public.publication_reviews enable row level security;
alter table public.publication_views enable row level security;
alter table public.tokens enable row level security;
alter table public.publication_tokens enable row level security;
alter table public.payments enable row level security;
alter table public.publication_payment_intents enable row level security;
alter table public.publication_payments enable row level security;
alter table public.monetisation_services enable row level security;
alter table public.sponsorship_campaigns enable row level security;
alter table public.payment_disputes enable row level security;
alter table public.monetisation_audit enable row level security;

-- Wallet columns are written only by the server after signature verification.
revoke update (wallet_address, wallet_verified_at) on public.profiles from anon, authenticated;

-- Wallet columns are also owner-only for reads. Profiles stay public; the
-- owner reads their own wallet through the security-definer RPC below.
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

create policy "tokens are readable"
  on public.tokens for select using (true);

create policy "events are readable"
  on public.events for select using (true);

create policy "creators create their own events"
  on public.events for insert to authenticated
  with check (created_by = auth.uid());

create policy "creators update their own events"
  on public.events for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy "event assets are readable"
  on public.event_assets for select using (true);

create policy "creators write assets on their events"
  on public.event_assets for all to authenticated
  using (
    exists (
      select 1 from public.events e
       where e.id = event_assets.event_id and e.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.events e
       where e.id = event_assets.event_id and e.created_by = auth.uid()
    )
  );

create policy "event timeline is readable"
  on public.event_timeline for select using (true);

-- Append-only: creators may add entries, never rewrite them.
create policy "creators append to their event timeline"
  on public.event_timeline for insert to authenticated
  with check (
    exists (
      select 1 from public.events e
       where e.id = event_timeline.event_id and e.created_by = auth.uid()
    )
  );

create policy "event tokens are readable"
  on public.event_tokens for select using (true);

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
-- Monetisation services, campaigns, disputes and the audit log follow the same
-- rule. Public sponsored labels are read through a server projection.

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

-- Editorial review needs cross-creator read and update access. Policies are
-- additive; the creator-own policies above still apply.
create policy "editors read all publications"
  on public.publications for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

create policy "editors update all publications"
  on public.publications for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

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

create policy "revisions follow publication visibility"
  on public.publication_revisions for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_revisions.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
    or exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

create policy "authors and editors append revisions"
  on public.publication_revisions for insert to authenticated
  with check (
    exists (
      select 1 from public.publications p
       where p.id = publication_revisions.publication_id
         and p.creator_id = auth.uid()
    )
    or exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

create policy "reviews follow publication visibility"
  on public.publication_reviews for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_reviews.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
    or exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

create policy "editors append their reviews"
  on public.publication_reviews for insert to authenticated
  with check (
    reviewer_id = auth.uid()
    and exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

create policy "publication views readable by owner"
  on public.publication_views for select to authenticated
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_views.publication_id
         and p.creator_id = auth.uid()
    )
  );

-- Before production: validate all payment signatures server-side. Never trust
-- client-submitted payment status.

-- ---------------------------------------------------------------------------
-- Prompt 8 — AI research and editorial intelligence
-- ---------------------------------------------------------------------------

create table if not exists public.ai_research_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  question text not null,
  topic text,
  asset text,
  depth text not null default 'standard'
    check (depth in ('brief', 'standard', 'deep')),
  status text not null default 'complete'
    check (status in ('complete', 'failed')),
  result jsonb not null default '{}'::jsonb,
  saved boolean not null default false,
  publication_id uuid references public.publications(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_research_sessions_owner_updated
  on public.ai_research_sessions (owner_id, updated_at desc);

create index if not exists ai_research_sessions_saved
  on public.ai_research_sessions (owner_id, saved)
  where saved = true;

create table if not exists public.ai_research_sources (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.ai_research_sessions(id) on delete cascade,
  url text not null,
  publisher text not null,
  title text not null,
  published_at timestamptz,
  fetched_at timestamptz not null,
  excerpt text not null default '',
  word_count integer not null default 0 check (word_count >= 0),
  state text not null default 'provided'
    check (state in ('fetched', 'provided', 'unavailable')),
  error text,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

create index if not exists ai_research_sources_session
  on public.ai_research_sources (session_id, position);

create table if not exists public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null
    check (kind in (
      'research', 'compare', 'summarise', 'claims', 'risk',
      'duplicates', 'editor', 'event_briefing'
    )),
  publication_id uuid references public.publications(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  input_hash text not null,
  result jsonb not null default '{}'::jsonb,
  mode text not null default 'heuristic'
    check (mode in ('ai', 'heuristic', 'digest')),
  provider text not null default 'none',
  model text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists ai_analyses_owner_kind_created
  on public.ai_analyses (owner_id, kind, created_at desc);

create index if not exists ai_analyses_cache_lookup
  on public.ai_analyses (owner_id, kind, input_hash, created_at desc);

create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task text not null
    check (task in (
      'research', 'compare', 'summarise', 'claims', 'risk',
      'duplicates', 'editor', 'event_briefing'
    )),
  provider text not null,
  model text not null default '',
  status text not null
    check (status in ('success', 'error', 'unavailable', 'rate_limited', 'cached')),
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  total_tokens integer check (total_tokens is null or total_tokens >= 0),
  estimated_cost_usd numeric(12, 6) check (estimated_cost_usd is null or estimated_cost_usd >= 0),
  error_code text,
  request_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_user_created
  on public.ai_usage (user_id, created_at desc);

create index if not exists ai_usage_created
  on public.ai_usage (created_at desc);

create table if not exists public.ai_research_publications (
  research_session_id uuid not null references public.ai_research_sessions(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (research_session_id, publication_id)
);

create index if not exists ai_research_publications_publication
  on public.ai_research_publications (publication_id);

drop trigger if exists ai_research_sessions_touch_updated_at on public.ai_research_sessions;
create trigger ai_research_sessions_touch_updated_at
  before update on public.ai_research_sessions
  for each row execute function public.touch_updated_at();

alter table public.ai_research_sessions enable row level security;
alter table public.ai_research_sources enable row level security;
alter table public.ai_analyses enable row level security;
alter table public.ai_usage enable row level security;
alter table public.ai_research_publications enable row level security;

-- No browser policies: AI research is server-owned and owner-filtered. The
-- service role is the only role able to read prompts, drafts or source text.

-- ---------------------------------------------------------------------------
-- Discovery & editorial picks
-- ---------------------------------------------------------------------------

create table if not exists public.editorial_picks (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid references public.publications(id) on delete cascade,
  slug text not null unique,
  note text not null default '' check (char_length(note) <= 280),
  position integer not null default 0 check (position >= 0 and position <= 999),
  active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists editorial_picks_active_position_idx
  on public.editorial_picks (active, position, updated_at desc);

create index if not exists editorial_picks_publication_idx
  on public.editorial_picks (publication_id);

drop trigger if exists editorial_picks_touch_updated_at on public.editorial_picks;
create trigger editorial_picks_touch_updated_at
  before update on public.editorial_picks
  for each row execute function public.touch_updated_at();

alter table public.editorial_picks enable row level security;

-- No browser policies: editorial curation is server-owned and editor-gated.
