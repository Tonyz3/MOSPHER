const API_ROOT = 'https://api.coingecko.com/api/v3';

export type MarketCoin = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  market_cap: number;
  total_volume: number;
  sparkline_in_7d?: { price: number[] };
};

export type GlobalMarketResponse = {
  data: {
    total_market_cap: Record<string, number>;
    total_volume: Record<string, number>;
    market_cap_percentage: Record<string, number>;
    market_cap_change_percentage_24h_usd?: number;
  };
};

/** 30s with a key, 60s on the keyless public endpoint. */
const revalidateWindow = () => (process.env.COINGECKO_API_KEY ? 30 : 60);

/**
 * The demo key raises the rate limit; the public endpoint works without one.
 * Both paths are server-only — the key never reaches the client bundle.
 */
const headers = (): HeadersInit => {
  const key = process.env.COINGECKO_API_KEY;
  return key
    ? { 'x-cg-demo-api-key': key, accept: 'application/json' }
    : { accept: 'application/json' };
};

const TIMEOUT_MS = 8000;

export async function getMarketData(): Promise<MarketCoin[]> {
  const ids = [
    'bitcoin',
    'ethereum',
    'solana',
    'binancecoin',
    'dogecoin',
    'jupiter-exchange-solana',
    'pyth-network',
    'chainlink',
  ];
  const response = await fetch(
    `${API_ROOT}/coins/markets?vs_currency=usd&ids=${ids.join(',')}&price_change_percentage=24h&sparkline=true`,
    {
      headers: headers(),
      next: { revalidate: revalidateWindow() },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (!response.ok) throw new Error(`CoinGecko markets request failed: ${response.status}`);
  return response.json();
}

/** Global aggregates. Cached for a minute because they move slower than prices. */
export async function getGlobalMarketData(): Promise<GlobalMarketResponse> {
  const response = await fetch(`${API_ROOT}/global`, {
    headers: headers(),
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`CoinGecko global request failed: ${response.status}`);
  return response.json();
}
