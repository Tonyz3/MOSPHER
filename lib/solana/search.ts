import { PublishingError } from '@/lib/publishing/errors';
import { searchCoinGeckoSolana } from '@/lib/coingecko';
import { searchDexScreenerSolana } from '@/lib/dexscreener';
import { isPublicKeyString } from '@/lib/solana/base58';
import { solanaCluster } from '@/lib/solana/config';
import { discoverTokenMarkets } from '@/lib/solana/dex';
import { resolveMint } from '@/lib/solana/mint';
import {
  mergeTokenSources,
  type TokenSearchDraft,
} from '@/lib/solana/token-merge';
import type { TokenMintInfo, TokenSearchCandidate, TokenSearchResult } from '@/lib/solana/types';

/**
 * Token discovery by name, symbol or mint.
 *
 * The mint is the only identity MOSPHER accepts. DexScreener supplies name and
 * symbol leads for Solana pairs; CoinGecko supplies a coin id only when its
 * platform map points at the same Solana mint. Every candidate is then resolved
 * against the configured cluster, so an unverified ticker cannot be attached.
 */

const MAX_QUERY = 64;
const MAX_CANDIDATES = 8;
const MAX_RESOLVE = 6;

const normalise = (value: string) => value.trim();

const resolvedCandidate = (
  mint: string,
  draft: TokenSearchDraft | undefined,
  token: TokenMintInfo | null,
  error?: unknown,
): TokenSearchCandidate => {
  if (token) {
    return {
      mint,
      ...(token.name ? { name: token.name } : {}),
      ...(token.symbol ? { symbol: token.symbol } : {}),
      ...(draft?.coingeckoId ? { coingeckoId: draft.coingeckoId } : {}),
      ...(draft?.iconUrl ? { iconUrl: draft.iconUrl } : {}),
      decimals: token.decimals,
      program: token.program,
      metadataSource: token.metadataSource,
      cluster: token.cluster,
      verified: true,
      sources: [...(draft?.sources ?? [])],
    };
  }

  return {
    mint,
    ...(draft?.name ? { name: draft.name } : {}),
    ...(draft?.symbol ? { symbol: draft.symbol } : {}),
    ...(draft?.coingeckoId ? { coingeckoId: draft.coingeckoId } : {}),
    ...(draft?.iconUrl ? { iconUrl: draft.iconUrl } : {}),
    cluster: solanaCluster(),
    verified: false,
    sources: [...(draft?.sources ?? [])],
    note: `Could not resolve this mint on ${solanaCluster()}${
      error instanceof Error ? `: ${error.message}` : '.'
    }`,
  };
};

export const searchSolanaTokens = async (rawQuery: string): Promise<TokenSearchResult> => {
  const query = normalise(rawQuery);
  if (!query) {
    throw new PublishingError('VALIDATION', 'Enter a token name, symbol or mint address.', 422, {
      query: 'A search term is required.',
    });
  }
  if (query.length > MAX_QUERY) {
    throw new PublishingError('VALIDATION', 'Search terms must be 64 characters or fewer.', 422, {
      query: 'Shorten the search term.',
    });
  }

  const cluster = solanaCluster();

  // A mint is unambiguous: resolve it directly and include its markets.
  if (isPublicKeyString(query)) {
    const token = await resolveMint(query);
    const markets = await discoverTokenMarkets(token.mint).catch(() => undefined);
    return {
      query,
      cluster,
      candidates: [
        {
          ...resolvedCandidate(token.mint, undefined, token),
          sources: ['mint'],
          ...(markets ? { markets } : {}),
        },
      ],
      searchedAt: new Date().toISOString(),
    };
  }

  const [dexResult, coinResult] = await Promise.allSettled([
    searchDexScreenerSolana(query, MAX_CANDIDATES),
    searchCoinGeckoSolana(query, 5),
  ]);

  const ranked = mergeTokenSources(
    dexResult.status === 'fulfilled' ? dexResult.value : [],
    coinResult.status === 'fulfilled' ? coinResult.value : [],
  );

  if (ranked.length === 0) {
    const reasons: string[] = [];
    if (dexResult.status === 'rejected') reasons.push('DexScreener search failed');
    if (coinResult.status === 'rejected') reasons.push('CoinGecko search failed');
    return {
      query,
      cluster,
      candidates: [],
      notice:
        reasons.length > 0
          ? `${reasons.join(' and ')}. Paste the mint address to verify a token directly.`
          : 'No Solana token matched that name or symbol. Paste the mint address to verify it directly.',
      searchedAt: new Date().toISOString(),
    };
  }

  const limited = ranked.slice(0, MAX_CANDIDATES);
  const toResolve = limited.slice(0, MAX_RESOLVE);
  const settled = await Promise.allSettled(toResolve.map((draft) => resolveMint(draft.mint)));

  const candidates: TokenSearchCandidate[] = toResolve.map((draft, index) => {
    const result = settled[index];
    return resolvedCandidate(
      draft.mint,
      draft,
      result.status === 'fulfilled' ? result.value : null,
      result.status === 'rejected' ? result.reason : undefined,
    );
  });

  for (const draft of limited.slice(MAX_RESOLVE)) {
    candidates.push(resolvedCandidate(draft.mint, draft, null));
  }

  const noticeParts: string[] = [];
  if (dexResult.status === 'rejected') noticeParts.push('DexScreener search failed');
  if (coinResult.status === 'rejected') noticeParts.push('CoinGecko search failed');

  return {
    query,
    cluster,
    candidates: candidates.sort((a, b) => Number(b.verified) - Number(a.verified)),
    ...(noticeParts.length > 0 ? { notice: noticeParts.join('. ') + '.' } : {}),
    searchedAt: new Date().toISOString(),
  };
};
