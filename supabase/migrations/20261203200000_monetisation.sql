-- MOSPHER Prompt 7 — monetisation, paid placements and sponsored campaigns.
--
-- This extends the existing publication payment intent/receipt model rather
-- than creating a parallel payment ledger. A single signature can therefore
-- never settle two services, and every receipt retains its purpose and
-- campaign linkage.
--
-- Server-only writes: the service role is the only role that may create or
-- mutate payments, campaigns, disputes, services or the audit log. Browser
-- roles receive no policies on these tables.

create table if not exists public.monetisation_services (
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

create table if not exists public.sponsorship_campaigns (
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

-- Only one open campaign per publication and placement. Completed, rejected
-- and cancelled campaigns do not block a fresh purchase.
create unique index if not exists sponsorship_open_placement_key
  on public.sponsorship_campaigns (publication_id, placement)
  where status in ('awaiting_payment', 'payment_confirmed', 'under_review', 'approved', 'active');

create index if not exists sponsorship_campaigns_creator_idx
  on public.sponsorship_campaigns (creator_id, created_at desc);
create index if not exists sponsorship_campaigns_publication_idx
  on public.sponsorship_campaigns (publication_id, created_at desc);
create index if not exists sponsorship_campaigns_active_idx
  on public.sponsorship_campaigns (status, start_at, end_at);

alter table public.publication_payment_intents
  add column if not exists purpose text not null default 'publication_fee',
  add column if not exists campaign_id uuid references public.sponsorship_campaigns(id) on delete set null,
  add column if not exists service_key text not null default 'publication_fee';

alter table public.publication_payment_intents
  drop constraint if exists publication_payment_intents_status_check;
alter table public.publication_payment_intents
  add constraint publication_payment_intents_status_check
  check (status in ('pending', 'submitted', 'confirming', 'verified', 'failed', 'expired', 'under_review'));

alter table public.publication_payment_intents
  drop constraint if exists publication_payment_intents_purpose_check;
alter table public.publication_payment_intents
  add constraint publication_payment_intents_purpose_check
  check (purpose in ('publication_fee', 'featured_placement', 'sponsored_campaign', 'premium_service'));

alter table public.publication_payments
  add column if not exists purpose text not null default 'publication_fee',
  add column if not exists campaign_id uuid references public.sponsorship_campaigns(id) on delete set null,
  add column if not exists service_key text not null default 'publication_fee';

alter table public.publication_payments
  drop constraint if exists publication_payments_purpose_check;
alter table public.publication_payments
  add constraint publication_payments_purpose_check
  check (purpose in ('publication_fee', 'featured_placement', 'sponsored_campaign', 'premium_service'));

create index if not exists publication_payment_intents_campaign_idx
  on public.publication_payment_intents (campaign_id);
create index if not exists publication_payments_campaign_idx
  on public.publication_payments (campaign_id);

create table if not exists public.payment_disputes (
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

create index if not exists payment_disputes_creator_idx
  on public.payment_disputes (creator_id, created_at desc);
create index if not exists payment_disputes_intent_idx
  on public.payment_disputes (payment_intent_id);

create table if not exists public.monetisation_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  entity_type text not null
    check (entity_type in ('payment', 'campaign', 'service', 'dispute')),
  entity_id text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create index if not exists monetisation_audit_created_idx
  on public.monetisation_audit (created_at desc);
create index if not exists monetisation_audit_entity_idx
  on public.monetisation_audit (entity_type, entity_id);

alter table public.monetisation_services enable row level security;
alter table public.sponsorship_campaigns enable row level security;
alter table public.payment_disputes enable row level security;
alter table public.monetisation_audit enable row level security;

-- Deliberately no browser policies. Public reads (active sponsored labels) go
-- through the server repository, which returns only the public projection.
-- Browser roles cannot insert a campaign, approve one, edit a price, resolve a
-- dispute or append an audit entry.
