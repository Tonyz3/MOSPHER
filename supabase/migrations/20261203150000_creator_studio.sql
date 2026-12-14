-- Creator Studio
--
-- Extends the existing publishing model rather than introducing a second one:
--   * public creator profile fields (expertise, location, social links, an
--     admin-controlled verification flag that is never set automatically)
--   * publication metadata (type, tags, featured image, SEO, author notes)
--   * submission and editorial review state, with an append-only decision log
--   * immutable revision snapshots for non-draft edits
--   * privacy-conscious daily view records (salted reader hash, no IP or UA)
--
-- Apply after 20261202090000_publishing_system.sql and
-- 20261203120000_event_intelligence.sql.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

-- `removed` is retained for existing rows. New lifecycle states are additive.
alter type public.publication_status add value if not exists 'rejected';
alter type public.publication_status add value if not exists 'archived';

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists expertise text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists website_url text;
alter table public.profiles add column if not exists twitter_url text;
alter table public.profiles add column if not exists telegram_url text;
alter table public.profiles add column if not exists other_url text;
alter table public.profiles add column if not exists verification text not null default 'unverified';
alter table public.profiles add column if not exists verified_at timestamptz;
alter table public.profiles add column if not exists featured boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_verification_check'
  ) then
    alter table public.profiles
      add constraint profiles_verification_check
      check (verification in ('unverified', 'verified'));
  end if;
end $$;

-- Usernames are stored lower-case by validation and the auth trigger, but the
-- case-insensitive index makes that a database guarantee rather than a hope.
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

create index if not exists profiles_featured_idx
  on public.profiles (featured, created_at desc);

-- ---------------------------------------------------------------------------
-- Publications
-- ---------------------------------------------------------------------------

alter table public.publications add column if not exists publication_type text not null default 'news_report';
alter table public.publications add column if not exists tags text[] not null default '{}';
alter table public.publications add column if not exists featured_image_url text;
alter table public.publications add column if not exists seo_title text;
alter table public.publications add column if not exists seo_description text;
alter table public.publications add column if not exists author_notes text;
alter table public.publications add column if not exists submitted_at timestamptz;
alter table public.publications add column if not exists reviewed_at timestamptz;
alter table public.publications add column if not exists reviewed_by uuid references public.profiles(id) on delete set null;
alter table public.publications add column if not exists review_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'publications_type_check'
  ) then
    alter table public.publications
      add constraint publications_type_check
      check (publication_type in (
        'breaking_news', 'news_report', 'analysis', 'opinion', 'research', 'historical_report'
      ));
  end if;
end $$;

create index if not exists publications_type_idx
  on public.publications (publication_type);
create index if not exists publications_submitted_idx
  on public.publications (submitted_at asc)
  where status = 'pending_review';
create index if not exists publications_tags_idx
  on public.publications using gin (tags);

-- ---------------------------------------------------------------------------
-- Revisions
-- ---------------------------------------------------------------------------

create table if not exists public.publication_revisions (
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

create index if not exists publication_revisions_publication_idx
  on public.publication_revisions (publication_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Editorial decisions
-- ---------------------------------------------------------------------------

create table if not exists public.publication_reviews (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  reviewer_id uuid references public.profiles(id) on delete set null,
  decision text not null,
  note text,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'publication_reviews_decision_check'
  ) then
    alter table public.publication_reviews
      add constraint publication_reviews_decision_check
      check (decision in ('approved', 'rejected', 'changes_requested'));
  end if;
end $$;

create index if not exists publication_reviews_publication_idx
  on public.publication_reviews (publication_id, created_at asc);
create index if not exists publication_reviews_reviewer_idx
  on public.publication_reviews (reviewer_id, created_at desc);

-- ---------------------------------------------------------------------------
-- View records
-- ---------------------------------------------------------------------------
--
-- One row per publication, salted reader hash and UTC day. The hash is computed
-- server-side from IP + user agent + salt; neither raw value is stored. This
-- makes "views" daily reading sessions and "unique readers" distinct hashes.

create table if not exists public.publication_views (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  slug text not null,
  visitor_hash text not null,
  viewed_at timestamptz not null default now(),
  view_date date not null default ((now() at time zone 'utc')::date)
);

create unique index if not exists publication_views_daily_key
  on public.publication_views (publication_id, visitor_hash, view_date);
create index if not exists publication_views_publication_idx
  on public.publication_views (publication_id, viewed_at desc);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.publication_revisions enable row level security;
alter table public.publication_reviews enable row level security;
alter table public.publication_views enable row level security;

-- Editors can read and update every publication so the review queue works.
-- The existing creator-own policies remain in place; policies are additive.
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

-- Decisions are append-only and can only be written by the editor who made
-- them. Self-review is additionally blocked in the application layer.
create policy "editors append their reviews"
  on public.publication_reviews for insert to authenticated
  with check (
    reviewer_id = auth.uid()
    and exists (
      select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'editor'
    )
  );

-- View records are readable only by the publication's owner. There is no insert
-- policy: the server writes them with the service role after hashing.
create policy "publication views readable by owner"
  on public.publication_views for select to authenticated
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_views.publication_id
         and p.creator_id = auth.uid()
    )
  );
