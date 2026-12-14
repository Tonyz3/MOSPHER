/**
 * Pure merge step for token discovery.
 *
 * Kept separate from the resolver so it can be unit-tested without a Solana RPC
 * or network access. The mint is the identity: two sources for one mint become
 * one candidate, and a CoinGecko id is attached only to the mint CoinGecko
 * mapped it to.
 */

export type DexLead = {
  mint: string;
  name?: string;
  symbol?: string;
  iconUrl?: string;
  liquidityUsd: number | null;
};

export type CoinGeckoLead = {
  id: string;
  name: string;
  symbol: string;
  mint: string;
  marketCapRank: number | null;
};

export type TokenSearchDraft = {
  mint: string;
  name?: string;
  symbol?: string;
  coingeckoId?: string;
  iconUrl?: string;
  sources: Array<'dexscreener' | 'coingecko'>;
  rank: number;
  liquidityUsd: number | null;
};

type MutableDraft = Omit<TokenSearchDraft, 'sources'> & {
  sources: Set<'dexscreener' | 'coingecko'>;
};

const fromDex = (candidate: DexLead, drafts: Map<string, MutableDraft>) => {
  const existing = drafts.get(candidate.mint);
  if (existing) {
    existing.sources.add('dexscreener');
    if (!existing.name && candidate.name) existing.name = candidate.name;
    if (!existing.symbol && candidate.symbol) existing.symbol = candidate.symbol;
    if (!existing.iconUrl && candidate.iconUrl) existing.iconUrl = candidate.iconUrl;
    if ((candidate.liquidityUsd ?? 0) > (existing.liquidityUsd ?? 0)) {
      existing.liquidityUsd = candidate.liquidityUsd;
    }
    return;
  }
  drafts.set(candidate.mint, {
    mint: candidate.mint,
    ...(candidate.name ? { name: candidate.name } : {}),
    ...(candidate.symbol ? { symbol: candidate.symbol } : {}),
    ...(candidate.iconUrl ? { iconUrl: candidate.iconUrl } : {}),
    sources: new Set(['dexscreener']),
    rank: Number.MAX_SAFE_INTEGER,
    liquidityUsd: candidate.liquidityUsd,
  });
};

const fromCoinGecko = (match: CoinGeckoLead, drafts: Map<string, MutableDraft>) => {
  const existing = drafts.get(match.mint);
  if (existing) {
    existing.sources.add('coingecko');
    existing.coingeckoId = match.id;
    existing.name = existing.name ?? match.name;
    existing.symbol = existing.symbol ?? match.symbol;
    existing.rank = match.marketCapRank ?? existing.rank;
    return;
  }
  drafts.set(match.mint, {
    mint: match.mint,
    name: match.name,
    symbol: match.symbol,
    coingeckoId: match.id,
    sources: new Set(['coingecko']),
    rank: match.marketCapRank ?? Number.MAX_SAFE_INTEGER,
    liquidityUsd: null,
  });
};

/**
 * Merges DexScreener leads and CoinGecko matches by mint. A ticker match alone
 * never merges two different mints, so a CoinGecko id cannot leak onto an
 * unrelated token that happens to share a symbol.
 */
export const mergeTokenSources = (
  dex: DexLead[],
  coingecko: CoinGeckoLead[],
): TokenSearchDraft[] => {
  const drafts = new Map<string, MutableDraft>();
  for (const candidate of dex) fromDex(candidate, drafts);
  for (const match of coingecko) fromCoinGecko(match, drafts);

  return [...drafts.values()]
    .map((draft) => ({ ...draft, sources: [...draft.sources] }))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0);
    });
};
