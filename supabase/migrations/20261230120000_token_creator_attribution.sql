-- Preserve launch creator identity independently from publication author/owner.
alter table public.tokens
  add column if not exists creator_id uuid references public.profiles(id) on delete set null;

create index if not exists tokens_creator_id_idx on public.tokens (creator_id);
