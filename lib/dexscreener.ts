import { eventBySlug } from '@/lib/content/events';
import { stories } from '@/lib/content/stories';
import type { Token, TokenSnapshot } from '@/lib/types';

const API_ROOT = 'https://api.dexscreener.com';

/**
 * A desk-curated watchlist, not an algorithmic "trending" feed. DexScreener's
 * public token-profile endpoints surface newly promoted micro-caps; putting
 * those on a financial publication's homepage would be neither useful nor
 * responsible. These are established Solana tokens with real pairs, and every
 * metric is attributed to DexScreener at render time.
 */
const WATCHLIST = [
  {
    symbol: 'JUP',
    name: 'Jupiter',
    address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  },
  {
    symbol: 'PYTH',
    name: 'Pyth Network',
    address: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    address: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  },
  {
    symbol: 'JTO',
    name: 'Jito',
    address: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  },
  {
    symbol: 'WIF',
    name: 'dogwifhat',
    address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  },
] as const;

type DexPair = {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  priceUsd?: string | null;
  marketCap?: number | null;
  fdv?: number | null;
  volume?: Record<string, number>;
  priceChange?: Record<string, number>;
  liquidity?: { usd?: number | null };
};

const fixture = (): Token[] => [
  {
    address: WATCHLIST[0].address,
    symbol: 'JUP',
    name: 'Jupiter',
    chain: 'solana',
    priceUsd: 0.2354,
    marketCap: 781_669_209,
    fdv: 1_648_405_854,
    volume24h: 771_850,
    liquidityUsd: 490_145,
    change24h: -5.34,
    dex: 'orca',
    pairUrl: 'https://dexscreener.com/solana',
  },
  {
    address: WATCHLIST[1].address,
    symbol: 'PYTH',
    name: 'Pyth Network',
    chain: 'solana',
    priceUsd: 0.04884,
    marketCap: 384_688_655,
    fdv: 488_495_562,
    volume24h: 249_223,
    liquidityUsd: 285_889,
    change24h: -1.35,
    dex: 'raydium',
    pairUrl: 'https://dexscreener.com/solana',
  },
  {
    address: WATCHLIST[2].address,
    symbol: 'RAY',
    name: 'Raydium',
    chain: 'solana',
    priceUsd: 1.34,
    marketCap: 363_930_103,
    fdv: 748_178_530,
    volume24h: 214_498,
    liquidityUsd: 3_564_804,
    change24h: -1.93,
    dex: 'raydium',
    pairUrl: 'https://dexscreener.com/solana',
  },
  {
    address: WATCHLIST[3].address,
    symbol: 'JTO',
    name: 'Jito',
    chain: 'solana',
    priceUsd: 0.2299,
    marketCap: 122_394_161,
    fdv: 229_930_007,
    volume24h: 37_158,
    liquidityUsd: 158_368,
    change24h: -4.64,
    dex: 'orca',
    pairUrl: 'https://dexscreener.com/solana',
  },
  {
    address: WATCHLIST[4].address,
    symbol: 'BONK',
    name: 'Bonk',
    chain: 'solana',
    priceUsd: 0.00000215,
    marketCap: 189_240_966,
    fdv: 191_108_406,
    volume24h: 2_137_704,
    liquidityUsd: 220_046,
    change24h: -1.83,
    dex: 'orca',
    pairUrl: 'https://dexscreener.com/solana',
  },
  {
    address: WATCHLIST[5].address,
    symbol: 'WIF',
    name: 'dogwifhat',
    chain: 'solana',
    priceUsd: 0.1389,
    marketCap: 138_827_693,
    fdv: 138_827_693,
    volume24h: 58_562,
    liquidityUsd: 100_981,
    change24h: -1.35,
    dex: 'orca',
    pairUrl: 'https://dexscreener.com/solana',
  },
];

const attachCoverage = (token: Token): Token => {
  const story = stories.find((candidate) => candidate.assets.includes(token.symbol));
  if (!story) return token;
  const event = eventBySlug(story.eventSlug ?? '');
  return {
    ...token,
    relatedStory: { slug: story.slug, title: story.title },
    relatedEvent: event ? { slug: event.slug, title: event.title } : undefined,
  };
};

const fixtureSnapshot = (): TokenSnapshot => ({
  tokens: fixture().map(attachCoverage),
  mode: 'sample',
  source: 'fixture',
  updatedAt: new Date().toISOString(),
  notice: 'DexScreener was unreachable. Values below are illustrative and labelled as such.',
});

/**
 * Fetches pairs for the curated Solana watchlist. The `/tokens/v1` endpoint
 * accepts up to 30 addresses and returns every pair for each token; we select
 * the deepest pair so the price and liquidity read is the most representative.
 */
export const getTokenSnapshot = async (): Promise<TokenSnapshot> => {
  try {
    const addresses = WATCHLIST.map((token) => token.address).join(',');
    const response = await fetch(`${API_ROOT}/tokens/v1/solana/${addresses}`, {
      headers: { accept: 'application/json' },
      next: { revalidate: 60 },
    });
    if (!response.ok) throw new Error(`DexScreener request failed: ${response.status}`);

    const pairs = (await response.json()) as DexPair[];
    if (!Array.isArray(pairs) || pairs.length === 0) throw new Error('No DexScreener pairs returned');

    const tokens = WATCHLIST.flatMap((entry) => {
      const candidates = pairs.filter(
        (pair) => pair.baseToken?.address?.toLowerCase() === entry.address.toLowerCase(),
      );
      if (candidates.length === 0) return [];

      const pair = candidates.reduce((best, current) =>
        (current.liquidity?.usd ?? 0) > (best.liquidity?.usd ?? 0) ? current : best,
      );

      const priceUsd = Number(pair.priceUsd);
      if (!Number.isFinite(priceUsd)) return [];

      return [
        attachCoverage({
          address: entry.address,
          symbol: entry.symbol,
          name: entry.name,
          chain: pair.chainId ?? 'solana',
          priceUsd,
          marketCap: pair.marketCap ?? null,
          fdv: pair.fdv ?? null,
          volume24h: pair.volume?.h24 ?? 0,
          liquidityUsd: pair.liquidity?.usd ?? 0,
          change24h: pair.priceChange?.h24 ?? 0,
          dex: pair.dexId ?? 'solana',
          pairUrl: pair.url ?? 'https://dexscreener.com/solana',
        } satisfies Token),
      ];
    });

    if (tokens.length < 2) throw new Error('Too few DexScreener tokens mapped');

    return {
      tokens,
      mode: 'live',
      source: 'DexScreener',
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return fixtureSnapshot();
  }
};
