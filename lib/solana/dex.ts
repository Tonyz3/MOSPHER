import { solanaCluster } from '@/lib/solana/config';
import type { DexMarket, TokenMarketSnapshot } from '@/lib/solana/types';

/**
 * DEX market discovery via DexScreener's public pair index.
 *
 * DexScreener indexes mainnet pairs only. On devnet a token can be perfectly
 * valid and still have no discoverable market, so the snapshot says that
 * explicitly instead of implying the token has no liquidity anywhere.
 */

const API_ROOT = 'https://api.dexscreener.com';
const TIMEOUT_MS = 5_000;

const DEX_LABELS: Record<string, string> = {
  raydium: 'Raydium',
  orca: 'Orca',
  meteora: 'Meteora',
  lifinity: 'Lifinity',
  phoenix: 'Phoenix',
  openbook: 'OpenBook',
  jupiter: 'Jupiter',
  pumpswap: 'PumpSwap',
  fluxbeam: 'FluxBeam',
  saber: 'Saber',
  aldrin: 'Aldrin',
  cropper: 'Cropper',
};

/** DEXes MOSPHER recognises as Solana venues for display purposes. */
const SUPPORTED_DEXES = new Set(Object.keys(DEX_LABELS));

type DexPair = {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  quoteToken?: { address?: string; name?: string; symbol?: string };
  priceUsd?: string | null;
  volume?: Record<string, number>;
  priceChange?: Record<string, number>;
  liquidity?: { usd?: number | null };
  info?: { imageUrl?: string };
};

const numberOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

export const discoverTokenMarkets = async (
  mint: string,
  limit = 4,
): Promise<TokenMarketSnapshot> => {
  const cluster = solanaCluster();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${API_ROOT}/tokens/v1/solana/${mint}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
      next: { revalidate: 60 },
    });
    if (!response.ok) {
      throw new Error(`DexScreener returned HTTP ${response.status}`);
    }

    const pairs = (await response.json()) as DexPair[];
    if (!Array.isArray(pairs)) throw new Error('DexScreener returned an unexpected payload.');

    const markets: DexMarket[] = pairs
      .filter(
        (pair) =>
          pair.chainId === 'solana' &&
          pair.baseToken?.address?.toLowerCase() === mint.toLowerCase(),
      )
      .map((pair) => {
        const dex = (pair.dexId ?? 'unknown').toLowerCase();
        return {
          dex,
          dexLabel: DEX_LABELS[dex] ?? pair.dexId ?? 'Unknown venue',
          supported: SUPPORTED_DEXES.has(dex),
          pairAddress: pair.pairAddress ?? '',
          url: pair.url ?? 'https://dexscreener.com/solana',
          ...(pair.baseToken?.symbol ? { baseSymbol: pair.baseToken.symbol } : {}),
          ...(pair.quoteToken?.symbol ? { quoteSymbol: pair.quoteToken.symbol } : {}),
          ...(pair.info?.imageUrl ? { iconUrl: pair.info.imageUrl } : {}),
          priceUsd: numberOrNull(pair.priceUsd),
          liquidityUsd: numberOrNull(pair.liquidity?.usd),
          volume24h: numberOrNull(pair.volume?.h24),
          change24h: numberOrNull(pair.priceChange?.h24),
        } satisfies DexMarket;
      })
      .sort((left, right) => (right.liquidityUsd ?? 0) - (left.liquidityUsd ?? 0))
      .slice(0, limit);

    return {
      mint,
      markets,
      source: 'DexScreener',
      fetchedAt: new Date().toISOString(),
      ...(cluster !== 'mainnet-beta'
        ? {
            note: `DEX discovery is mainnet-only. The app is on ${cluster}, so an empty or partial market list does not describe this token's liquidity.`,
          }
        : markets.length === 0
          ? { note: 'DexScreener returned no indexed mainnet pair for this mint.' }
          : {}),
    };
  } catch (error) {
    return {
      mint,
      markets: [],
      source: 'unavailable',
      fetchedAt: new Date().toISOString(),
      error:
        (error as Error).name === 'AbortError'
          ? 'DEX discovery timed out. No market data was shown.'
          : 'DEX discovery is unavailable right now. No market data was shown.',
    };
  } finally {
    clearTimeout(timer);
  }
};
