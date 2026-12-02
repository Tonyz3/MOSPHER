const API_ROOT = 'https://api.coingecko.com/api/v3';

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

export class CoinGeckoError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CoinGeckoError';
    this.status = status;
  }
}

/** 30s with a key, 60s on the keyless public endpoint. */
const revalidateWindow = () => (process.env.COINGECKO_API_KEY ? 30 : 60);

/**
 * The demo key raises the rate limit; the public endpoint works without one.
 * Both paths are server-only: the key is a non-public environment variable and
 * is never referenced from a client component or serialised into a payload.
 */
const headers = (): HeadersInit => {
  const key = process.env.COINGECKO_API_KEY;
  return key
    ? { 'x-cg-demo-api-key': key, accept: 'application/json' }
    : { accept: 'application/json' };
};

const TIMEOUT_MS = 8000;

const request = async <T>(path: string, revalidate: number): Promise<T> => {
  const response = await fetch(`${API_ROOT}${path}`, {
    headers: headers(),
    next: { revalidate },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const reason =
      response.status === 429
        ? 'rate limit reached'
        : response.status >= 500
          ? 'upstream error'
          : response.statusText || 'request failed';
    throw new CoinGeckoError(`CoinGecko ${path} failed (${response.status}): ${reason}`, response.status);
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
