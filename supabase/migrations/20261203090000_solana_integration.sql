-- Solana integration: verified wallet links, SPL token metadata, publication
-- payment intents and server-verified payment receipts.
--
-- Trust boundaries:
--   * profiles.wallet_address is written only by the server after an Ed25519
--     signature over a server-issued challenge has been verified. The write uses
--     the service role and column grants below prevent a browser session from
--     setting the columns directly.
--   * tokens / publication_tokens are written by the server with the service
--     role. Public reads follow publication visibility.
--   * publication_payment_intents and publication_payments have RLS enabled
--     with no policies, so only the service role can read or write them. The
--     verifier is the only code path that moves a payment to 'verified'.

alter table public.profiles
  add column if not exists wallet_address text,
  add column if not exists wallet_verified_at timestamptz;

create unique index if not exists profiles_wallet_address_key
  on public.profiles (wallet_address)
  where wallet_address is not null;

-- Wallet state is derived from a signature check, not user input. Strip direct
-- column writes from browser roles; the server uses SUPABASE_SERVICE_ROLE_KEY.
revoke update (wallet_address, wallet_verified_at) on public.profiles from anon, authenticated;

alter table public.tokens
  add column if not exists decimals integer,
  add column if not exists program text,
  add column if not exists metadata_source text,
  add column if not exists cluster text,
  add column if not exists verified_at timestamptz;

alter table public.tokens enable row level security;
alter table public.publication_tokens enable row level security;
alter table public.payments enable row level security;

drop policy if exists "tokens are readable" on public.tokens;
create policy "tokens are readable"
  on public.tokens for select using (true);

drop policy if exists "publication tokens follow visibility" on public.publication_tokens;
create policy "publication tokens follow visibility"
  on public.publication_tokens for select
  using (
    exists (
      select 1 from public.publications p
       where p.id = publication_tokens.publication_id
         and (p.status = 'published' or p.creator_id = auth.uid())
    )
  );

-- No insert/update/delete policies exist for tokens or publication_tokens.
-- The service role bypasses RLS; browser roles cannot forge token metadata.

create table if not exists public.publication_payment_intents (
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

create index if not exists publication_payment_intents_publication_idx
  on public.publication_payment_intents (publication_id);
create index if not exists publication_payment_intents_creator_idx
  on public.publication_payment_intents (creator_id);

create table if not exists public.publication_payments (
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

create index if not exists publication_payments_publication_idx
  on public.publication_payments (publication_id);

alter table public.publication_payment_intents enable row level security;
alter table public.publication_payments enable row level security;

-- Intentionally no policies on the two payment tables. Only the server-side
-- verifier (service role) may create intents or record a verified receipt. A
-- creator cannot insert a "verified" row by calling Supabase from the browser.
