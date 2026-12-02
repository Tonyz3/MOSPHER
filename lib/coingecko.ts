const API_ROOT = 'https://api.coingecko.com/api/v3';

export type MarketCoin = {
  id: string; symbol: string; name: string; image: string;
  current_price: number; price_change_percentage_24h: number | null;
  market_cap: number; total_volume: number; sparkline_in_7d?: { price: number[] };
};

export async function getMarketData(): Promise<MarketCoin[]> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error('Missing COINGECKO_API_KEY');
  const ids = ['bitcoin', 'ethereum', 'solana', 'dogecoin', 'jupiter-exchange-solana', 'pyth-network'];
  const response = await fetch(
    `${API_ROOT}/coins/markets?vs_currency=usd&ids=${ids.join(',')}&price_change_percentage=24h&sparkline=true`,
    { headers: { 'x-cg-demo-api-key': key }, next: { revalidate: 30 } },
  );
  if (!response.ok) throw new Error(`CoinGecko request failed: ${response.status}`);
  return response.json();
}
