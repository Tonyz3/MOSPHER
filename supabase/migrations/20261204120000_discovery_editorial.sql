-- ---------------------------------------------------------------------------
-- Prompt 9 — Discovery & editorial picks
--
-- Editorial picks are a human curation layer on top of the public discovery
-- board. They are deliberately separate from verification, publication status
-- and the algorithmic trending score. A pick can only reference an existing
-- publication; the API layer additionally rejects sponsored or unpublished
-- stories before a row ever reaches this table.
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

-- The public board reads active picks in position order; the editor list reads
-- all picks in the same order.
create index if not exists editorial_picks_active_position_idx
  on public.editorial_picks (active, position, updated_at desc);

create index if not exists editorial_picks_publication_idx
  on public.editorial_picks (publication_id);

drop trigger if exists editorial_picks_touch_updated_at on public.editorial_picks;
create trigger editorial_picks_touch_updated_at
  before update on public.editorial_picks
  for each row execute function public.touch_updated_at();

alter table public.editorial_picks enable row level security;

-- Deliberately no browser policies. Reads and writes go through the server
-- repository, which requires an editor profile. The service role is the only
-- role able to insert, update or delete a pick, so a creator cannot label
-- their own work as an editorial choice.
