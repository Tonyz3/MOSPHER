-- ---------------------------------------------------------------------------
-- Token discovery: store the CoinGecko coin id alongside the on-chain mint.
--
-- A ticker is not an identity. The id is written only after CoinGecko confirms
-- that its `platforms.solana` value equals the attached mint, so this column is
-- nullable and never inferred. Existing rows stay valid.
-- ---------------------------------------------------------------------------

alter table public.tokens
  add column if not exists coingecko_id text;

create index if not exists tokens_coingecko_id_idx
  on public.tokens (coingecko_id)
  where coingecko_id is not null;
