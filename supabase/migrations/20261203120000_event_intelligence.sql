-- Event Intelligence System
--
-- Events are editorial records. This migration upgrades the legacy four-state
-- `events` table into the persisted event model used by lib/events:
--   * lifecycle state (ongoing / completed)
--   * five-state editorial verification (independent of market activity)
--   * an append-only timeline with original, follow-up, correction and update
--     entries
--   * linked publication slugs and associated SPL tokens
--
-- Reads are public. Writes are restricted to the creator who opened the event.
-- Token links are written with the service role only.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_type where typname = 'event_state') then
    create type public.event_state as enum ('ongoing', 'completed');
  end if;

  if not exists (select 1 from pg_type where typname = 'event_verification') then
    create type public.event_verification as enum (
      'unverified', 'under_review', 'verified', 'disputed', 'corrected'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'event_timeline_kind') then
    create type public.event_timeline_kind as enum (
      'original', 'follow_up', 'correction', 'update'
    );
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text,
  status public.event_status not null default 'developing',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events add column if not exists slug text;
alter table public.events add column if not exists description text;
alter table public.events add column if not exists category text not null default 'Markets';
alter table public.events add column if not exists state public.event_state not null default 'ongoing';
alter table public.events add column if not exists verification public.event_verification not null default 'unverified';
alter table public.events add column if not exists opened_at timestamptz not null default now();
alter table public.events add column if not exists closed_at timestamptz;
alter table public.events add column if not exists related_slugs text[] not null default '{}';

-- Pin the foreign-key name used by the PostgREST embed
-- (`profiles!events_created_by_fkey`). A legacy table may already have the
-- column without a constraint, or with a different generated name.
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'events_created_by_fkey'
       and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint events_created_by_fkey
      foreign key (created_by) references public.profiles(id) on delete set null;
  end if;
end $$;

-- Backfill the legacy rows from the old status column. The id suffix keeps the
-- generated slug unique without a second pass.
update public.events
   set description = coalesce(nullif(description, ''), summary, '')
 where description is null or description = '';

update public.events
   set slug = coalesce(
         nullif(
           trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')),
           ''
         ),
         'event'
       ) || '-' || left(id::text, 8)
 where slug is null or slug = '';

update public.events
   set state = case
         when status = 'resolved' then 'completed'::public.event_state
         else 'ongoing'::public.event_state
       end,
       verification = case status
         when 'confirmed' then 'verified'::public.event_verification
         when 'resolved' then 'verified'::public.event_verification
         when 'disputed' then 'disputed'::public.event_verification
         else 'under_review'::public.event_verification
       end
 where verification = 'unverified'::public.event_verification;

alter table public.events alter column slug set not null;

create unique index if not exists events_slug_key on public.events (slug);
create index if not exists events_updated_idx on public.events (updated_at desc);
create index if not exists events_creator_idx on public.events (created_by);
create index if not exists events_state_idx on public.events (state);

-- ---------------------------------------------------------------------------
-- Timeline
-- ---------------------------------------------------------------------------

create table if not exists public.event_timeline (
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

create index if not exists event_timeline_event_idx
  on public.event_timeline (event_id, at desc);

-- ---------------------------------------------------------------------------
-- Token and asset links
-- ---------------------------------------------------------------------------

create table if not exists public.event_assets (
  event_id uuid references public.events(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete cascade,
  primary key (event_id, asset_id)
);

create table if not exists public.event_tokens (
  event_id uuid references public.events(id) on delete cascade,
  token_id uuid references public.tokens(id) on delete cascade,
  relationship text not null default 'community-associated',
  primary key (event_id, token_id)
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.events enable row level security;
alter table public.event_timeline enable row level security;
alter table public.event_tokens enable row level security;
alter table public.event_assets enable row level security;

drop policy if exists "events are readable" on public.events;
create policy "events are readable"
  on public.events for select
  using (true);

drop policy if exists "creators create their own events" on public.events;
create policy "creators create their own events"
  on public.events for insert
  to authenticated
  with check (created_by = auth.uid());

drop policy if exists "creators update their own events" on public.events;
create policy "creators update their own events"
  on public.events for update
  to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "event assets are readable" on public.event_assets;
create policy "event assets are readable"
  on public.event_assets for select
  using (true);

drop policy if exists "creators write assets on their events" on public.event_assets;
create policy "creators write assets on their events"
  on public.event_assets for all
  to authenticated
  using (
    exists (
      select 1 from public.events e
       where e.id = event_assets.event_id
         and e.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.events e
       where e.id = event_assets.event_id
         and e.created_by = auth.uid()
    )
  );

drop policy if exists "event timeline is readable" on public.event_timeline;
create policy "event timeline is readable"
  on public.event_timeline for select
  using (true);

-- The timeline is append-only: creators can insert, never rewrite history.
drop policy if exists "creators append to their event timeline" on public.event_timeline;
create policy "creators append to their event timeline"
  on public.event_timeline for insert
  to authenticated
  with check (
    exists (
      select 1 from public.events e
       where e.id = event_timeline.event_id
         and e.created_by = auth.uid()
    )
  );

drop policy if exists "event tokens are readable" on public.event_tokens;
create policy "event tokens are readable"
  on public.event_tokens for select
  using (true);

-- event_tokens intentionally has no browser write policy. Token metadata and
-- links are written by the server with the service role after the mint has been
-- resolved on-chain.
