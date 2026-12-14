import type { ArticleToken } from '@/lib/publishing/types';

/**
 * The row written to `public.tokens` when a verified mint is attached to a
 * story. Kept pure so the column mapping (including the nullable CoinGecko id
 * added by migration 20261210120000) can be regression-tested without a live
 * database.
 */
export const tokenUpsertPayload = (token: ArticleToken) => ({
  chain: 'solana',
  mint_address: token.mint,
  name: token.name ?? null,
  symbol: token.symbol ?? null,
  coingecko_id: token.coingeckoId ?? null,
  source: 'mospher-verified',
  decimals: token.decimals,
  program: token.program,
  metadata_source: token.metadataSource,
  cluster: token.cluster,
  verified_at: token.verifiedAt,
});
