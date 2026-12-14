-- MOSPHER Prompt 8 — AI research and editorial intelligence.
--
-- Research sessions, their source trail, analyses, usage records and the
-- research-to-publication relationship. All access is server-owned: the
-- service role is the only role that may read or write these tables, so a
-- browser session cannot read another user's questions, drafts or prompts.
--
-- AI output is advisory. Nothing in this schema changes publication or event
-- verification, and no verification value is written by an AI task.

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

-- ---------------------------------------------------------------------------
-- Row-level security
--
-- Deliberately no browser policies: research prompts, drafts and source text
-- are private. The server uses the service role and filters every query by the
-- authenticated owner id. Future owner-scoped policies must preserve that rule.
-- ---------------------------------------------------------------------------

alter table public.ai_research_sessions enable row level security;
alter table public.ai_research_sources enable row level security;
alter table public.ai_analyses enable row level security;
alter table public.ai_usage enable row level security;
alter table public.ai_research_publications enable row level security;
