import { getMarketData } from '@/lib/coingecko';
import { ASSET_META } from '@/lib/content/assets';
import type { MarketAsset, MarketSnapshot } from '@/lib/types';

/** Deterministic PRNG so sample charts stay stable between server and client renders. */
const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const buildSparkline = (symbol: string, endPrice: number, drift = 0, points = 36) => {
  const seed = [...symbol].reduce((acc, char) => acc * 31 + char.charCodeAt(0), 7);
  const random = mulberry32(seed);
  const series: number[] = [];
  let value = 100;
  for (let index = 0; index < points; index += 1) {
    value += (random() - 0.47) * 2.4 + drift / points;
    series.push(value);
  }
  const scale = endPrice / series[series.length - 1];
  return series.map((point) => Number((point * scale).toFixed(6)));
};

export const sampleAssets = (): MarketAsset[] =>
  ASSET_META.map((meta) => ({
    id: meta.id,
    symbol: meta.symbol,
    name: meta.name,
    price: meta.samplePrice,
    change24h: meta.sampleChange,
    marketCap: meta.sampleCap,
    volume24h: meta.sampleVolume,
    sparkline: buildSparkline(meta.symbol, meta.samplePrice, meta.sampleChange),
    chain: meta.chain,
    contract: meta.contract,
    about: meta.about,
  }));

export const getMarketSnapshot = async (): Promise<MarketSnapshot> => {
  const fallback: MarketSnapshot = {
    assets: sampleAssets(),
    mode: 'sample',
    updatedAt: new Date().toISOString(),
  };

  if (!process.env.COINGECKO_API_KEY) return fallback;

  try {
    const live = await getMarketData();
    if (!Array.isArray(live) || live.length === 0) return fallback;

    const assets = ASSET_META.map((meta) => {
      const coin = live.find((entry) => entry.id === meta.id);
      if (!coin) return fallback.assets.find((asset) => asset.id === meta.id)!;
      const price = coin.current_price;
      return {
        id: meta.id,
        symbol: meta.symbol,
        name: meta.name,
        price,
        change24h: coin.price_change_percentage_24h ?? 0,
        marketCap: coin.market_cap,
        volume24h: coin.total_volume,
        sparkline:
          coin.sparkline_in_7d?.price?.filter((_, index) => index % 5 === 0).slice(-36) ??
          buildSparkline(meta.symbol, price, coin.price_change_percentage_24h ?? 0),
        chain: meta.chain,
        contract: meta.contract,
        about: meta.about,
      } satisfies MarketAsset;
    });

    return { assets, mode: 'live', updatedAt: new Date().toISOString() };
  } catch {
    return fallback;
  }
};

export const findAsset = async (symbol: string) => {
  const snapshot = await getMarketSnapshot();
  return {
    snapshot,
    asset: snapshot.assets.find((entry) => entry.symbol.toLowerCase() === symbol.toLowerCase()),
  };
};
