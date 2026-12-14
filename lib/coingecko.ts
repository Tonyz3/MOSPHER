const PUBLIC_API_ROOT = 'https://api.coingecko.com/api/v3';
const PRO_API_ROOT = 'https://pro-api.coingecko.com/api/v3';

export type CoinGeckoApiTier = 'public' | 'demo' | 'pro';

export type CoinGeckoApiConfig = {
  tier: CoinGeckoApiTier;
  baseUrl: string;
  headers: Record<string, string>;
};

/**
 * Resolve the single CoinGecko configuration from the environment.
 *
 * `COINGECKO_API_KEY` is the only key variable. `COINGECKO_API_TIER` selects the
 * host and header that match the key: `pro` (also `paid` or `analyst`) uses the
 * paid `pro-api` host with `x-cg-pro-api-key`; `demo` (default) uses the free
 * host with `x-cg-demo-api-key`. With no key the keyless public endpoint is
 * used. One resolver keeps the paid and demo paths from drifting apart.
 */
export const resolveCoinGeckoApiConfig = (
  env: Record<string, string | undefined> = process.env,
): CoinGeckoApiConfig => {
  const key = env.COINGECKO_API_KEY?.trim();
  const tier = (env.COINGECKO_API_TIER ?? '').trim().toLowerCase();
  const paid = tier === 'pro' || tier === 'paid' || tier === 'analyst';

  if (key && paid) {
    return {
      tier: 'pro',
      baseUrl: PRO_API_ROOT,
      headers: { 'x-cg-pro-api-key': key, accept: 'application/json' },
    };
  }

  if (key) {
    return {
      tier: 'demo',
      baseUrl: PUBLIC_API_ROOT,
      headers: { 'x-cg-demo-api-key': key, accept: 'application/json' },
    };
  }

  return {
    tier: 'public',
    baseUrl: PUBLIC_API_ROOT,
    headers: { accept: 'application/json' },
  };
};

/** Tracked coins, in the order the desk wants them surfaced. */
export const TRACKED_COIN_IDS = [
  'bitcoin',
  'ethereum',
  'solana',
  'binancecoin',
  'dogecoin',
  'jupiter-exchange-solana',
  'pyth-network',
  'chainlink',
] as const;

/**
 * Fields we actually consume. CoinGecko returns more; keeping this narrow makes
 * it obvious which values the UI depends on and which fallbacks are honest.
 */
export type MarketCoin = {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  market_cap: number;
  market_cap_rank?: number | null;
  total_volume: number;
  circulating_supply?: number | null;
  high_24h?: number | null;
  low_24h?: number | null;
  ath?: number | null;
  ath_change_percentage?: number | null;
  last_updated?: string;
  sparkline_in_7d?: { price: number[] };
};

export type GlobalMarketResponse = {
  data: {
    active_cryptocurrencies?: number;
    markets?: number;
    total_market_cap: Record<string, number>;
    total_volume: Record<string, number>;
    market_cap_percentage: Record<string, number>;
    market_cap_change_percentage_24h_usd?: number;
    updated_at?: number;
  };
};

/** A trending coin from CoinGecko /search/trending. Editorial ordering only. */
export type TrendingCoin = {
  id: string;
  name: string;
  symbol: string;
  thumb?: string;
  marketCapRank?: number | null;
  priceUsd?: number | null;
  change24h?: number | null;
};

/** A coin category (narrative) from CoinGecko /coins/categories. */
export type CoinCategory = {
  id: string;
  name: string;
  marketCap: number | null;
  marketCapChange24h: number | null;
  volume24h: number | null;
  topCoinIds: string[];
};

type RawTrendingResponse = {
  coins?: Array<{
    item?: {
      id?: string;
      name?: string;
      symbol?: string;
      thumb?: string;
      market_cap_rank?: number | null;
      data?: {
        price?: number | string | null;
        price_change_percentage_24h?: { usd?: number | null } | null;
      } | null;
    };
  }>;
};

type RawCategory = {
  id?: string;
  name?: string;
  market_cap?: number | null;
  market_cap_change_24h?: number | null;
  volume_24h?: number | null;
  top_3_coins_id?: string[];
};

const asNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * Pure parsers. CoinGecko's payloads are wide and occasionally change shape, so
 * the UI only consumes the narrow, validated shape below. Unknown or malformed
 * entries are dropped rather than rendered as blanks.
 */
export const parseTrendingCoins = (payload: RawTrendingResponse): TrendingCoin[] => {
  const coins = Array.isArray(payload.coins) ? payload.coins : [];
  return coins.flatMap((entry) => {
    const item = entry?.item;
    if (!item?.id || !item?.name || !item?.symbol) return [];
    const rawPrice = item.data?.price;
    const price =
      typeof rawPrice === 'number'
        ? rawPrice
        : typeof rawPrice === 'string' && rawPrice.trim() !== ''
          ? Number(rawPrice)
          : null;
    return [
      {
        id: item.id,
        name: item.name,
        symbol: item.symbol,
        ...(item.thumb ? { thumb: item.thumb } : {}),
        marketCapRank: item.market_cap_rank ?? null,
        priceUsd: Number.isFinite(price) ? price : null,
        change24h: asNumber(item.data?.price_change_percentage_24h?.usd),
      },
    ];
  });
};

export const parseCoinCategories = (payload: unknown): CoinCategory[] => {
  if (!Array.isArray(payload)) return [];
  return (payload as RawCategory[]).flatMap((entry) => {
    if (!entry?.id || !entry?.name) return [];
    return [
      {
        id: entry.id,
        name: entry.name,
        marketCap: asNumber(entry.market_cap),
        marketCapChange24h: asNumber(entry.market_cap_change_24h),
        volume24h: asNumber(entry.volume_24h),
        topCoinIds: Array.isArray(entry.top_3_coins_id)
          ? entry.top_3_coins_id.filter((id): id is string => typeof id === 'string')
          : [],
      },
    ];
  });
};


export class CoinGeckoError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CoinGeckoError';
    this.status = status;
  }
}

/** 30s with a key, 60s on the keyless public endpoint. */
const revalidateWindow = () => (resolveCoinGeckoApiConfig().tier === 'public' ? 60 : 30);

/**
 * Every path is server-only: the key is a non-public environment variable and is
 * never referenced from a client component or serialised into a payload.
 */
const TIMEOUT_MS = 8000;

const request = async <T>(path: string, revalidate: number): Promise<T> => {
  const config = resolveCoinGeckoApiConfig();
  const response = await fetch(`${config.baseUrl}${path}`, {
    headers: config.headers,
    next: { revalidate },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const reason =
      response.status === 429
        ? 'rate limit reached'
        : response.status === 401 || response.status === 403
          ? 'check that COINGECKO_API_TIER matches the key'
          : response.status >= 500
            ? 'upstream error'
            : response.statusText || 'request failed';
    throw new CoinGeckoError(
      `CoinGecko ${config.tier} ${path} failed (${response.status}): ${reason}`,
      response.status,
    );
  }

  return (await response.json()) as T;
};

export async function getMarketData(): Promise<MarketCoin[]> {
  return request<MarketCoin[]>(
    `/coins/markets?vs_currency=usd&ids=${TRACKED_COIN_IDS.join(',')}&price_change_percentage=24h&sparkline=true`,
    revalidateWindow(),
  );
}

/**
 * Market-wide aggregates. Cached on the same window as prices so the panel
 * never pairs a fresh price with an hour-old capitalisation figure.
 */
export async function getGlobalMarketData(): Promise<GlobalMarketResponse> {
  return request<GlobalMarketResponse>('/global', revalidateWindow());
}

/**
 * Trending coins, used only as an attention cue. The list is editorial
 * ordering from CoinGecko, not a MOSPHER recommendation.
 */
export async function getTrendingCoins(): Promise<TrendingCoin[]> {
  const payload = await request<RawTrendingResponse>('/search/trending', revalidateWindow());
  return parseTrendingCoins(payload);
}

/**
 * Category aggregates, used to give the narrative board real figures. Fetched
 * once and filtered server-side to the narratives MOSPHER tracks.
 */
export async function getCoinCategories(): Promise<CoinCategory[]> {
  const payload = await request<RawCategory[]>(
    '/coins/categories?order=market_cap_desc',
    revalidateWindow(),
  );
  return parseCoinCategories(payload);
}

/**
 * A short price history for an asset. CoinGecko returns `[timestamp, price]`
 * pairs; only the prices are surfaced to the chart.
 */
export async function getMarketChart(id: string, days: 7 | 30 | 90 = 7): Promise<number[]> {
  const payload = await request<{ prices?: Array<[number, number]> }>(
    `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${days}`,
    revalidateWindow(),
  );
  if (!Array.isArray(payload.prices)) return [];
  return payload.prices
    .map((point) => (Array.isArray(point) ? Number(point[1]) : Number.NaN))
    .filter((value) => Number.isFinite(value));
}

/** A Solana token that CoinGecko knows by coin id and contract address. */
export type CoinGeckoSolanaMatch = {
  id: string;
  name: string;
  symbol: string;
  mint: string;
  marketCapRank: number | null;
};

type RawCoinSearchResponse = {
  coins?: Array<{
    id?: unknown;
    name?: unknown;
    symbol?: unknown;
    market_cap_rank?: unknown;
  }>;
};

type CoinDetailResponse = {
  id?: unknown;
  name?: unknown;
  symbol?: unknown;
  platforms?: Record<string, unknown>;
};

const coinDetailPath = (id: string) =>
  `/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`;

const solanaMintOf = (detail: CoinDetailResponse): string | null => {
  const mint = detail.platforms?.solana;
  return typeof mint === 'string' && mint.trim() ? mint.trim() : null;
};

/**
 * Searches CoinGecko for coins that resolve to a Solana mint.
 *
 * The search endpoint returns names and tickers but not contract addresses, so
 * each shortlisted coin is resolved to its platform map. A ticker match alone
 * is never accepted: only `platforms.solana` produces a mint.
 */
export async function searchCoinGeckoSolana(
  query: string,
  limit = 5,
): Promise<CoinGeckoSolanaMatch[]> {
  const payload = await request<RawCoinSearchResponse>(
    `/search?query=${encodeURIComponent(query)}`,
    revalidateWindow(),
  );
  const coins = (payload.coins ?? [])
    .filter(
      (coin): coin is { id: string; name: string; symbol: string; market_cap_rank?: number } =>
        typeof coin.id === 'string' &&
        typeof coin.name === 'string' &&
        typeof coin.symbol === 'string',
    )
    .slice(0, Math.max(1, Math.min(limit, 8)));

  const settled = await Promise.allSettled(
    coins.map(async (coin) => {
      const detail = await request<CoinDetailResponse>(coinDetailPath(coin.id), revalidateWindow());
      const mint = solanaMintOf(detail);
      if (!mint) return null;
      return {
        id: coin.id,
        name: typeof detail.name === 'string' ? detail.name : coin.name,
        symbol: typeof detail.symbol === 'string' ? detail.symbol : coin.symbol,
        mint,
        marketCapRank:
          typeof coin.market_cap_rank === 'number' ? coin.market_cap_rank : null,
      } satisfies CoinGeckoSolanaMatch;
    }),
  );

  return settled.flatMap((entry) =>
    entry.status === 'fulfilled' && entry.value ? [entry.value] : [],
  );
}

/**
 * Confirms that a CoinGecko id actually maps to the supplied Solana mint.
 * A client-supplied id is only persisted after this check passes.
 */
export async function coinGeckoIdMatchesMint(id: string, mint: string): Promise<boolean> {
  try {
    const detail = await request<CoinDetailResponse>(coinDetailPath(id), revalidateWindow());
    const resolved = solanaMintOf(detail);
    return Boolean(resolved && resolved.toLowerCase() === mint.trim().toLowerCase());
  } catch {
    return false;
  }
}
