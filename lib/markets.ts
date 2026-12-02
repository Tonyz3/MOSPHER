import { cache } from 'react';
import { CoinGeckoError, TRACKED_COIN_IDS, getGlobalMarketData, getMarketData } from '@/lib/coingecko';
import { ASSET_META } from '@/lib/content/assets';
import type { MarketAsset, MarketGlobal, MarketSnapshot } from '@/lib/types';

export const COINGECKO_URL = 'https://www.coingecko.com';
export const coingeckoAssetUrl = (id: string) => `${COINGECKO_URL}/en/coins/${id}`;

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

/**
 * A transparent aggregate over the assets we actually track. It is never
 * labelled "global" in the UI; `source: "tracked"` keeps that distinction.
 */
export const deriveGlobal = (assets: MarketAsset[]): MarketGlobal => {
  const totalMarketCap = assets.reduce((sum, asset) => sum + asset.marketCap, 0);
  const totalVolume = assets.reduce((sum, asset) => sum + asset.volume24h, 0);
  const btc = assets.find((asset) => asset.symbol === 'BTC')?.marketCap ?? 0;
  const eth = assets.find((asset) => asset.symbol === 'ETH')?.marketCap ?? 0;
  const weightedChange =
    totalMarketCap > 0
      ? assets.reduce((sum, asset) => sum + asset.change24h * asset.marketCap, 0) / totalMarketCap
      : 0;

  return {
    totalMarketCap,
    totalVolume,
    btcDominance: totalMarketCap > 0 ? (btc / totalMarketCap) * 100 : 0,
    ethDominance: totalMarketCap > 0 ? (eth / totalMarketCap) * 100 : 0,
    marketCapChange24h: weightedChange,
    source: 'tracked',
  };
};

const fallbackNotice = (error: unknown) => {
  if (error instanceof CoinGeckoError && error.status === 429) {
    return 'CoinGecko is rate-limiting this server, so the board is showing labelled sample values. It retries automatically.';
  }
  if (error instanceof CoinGeckoError && error.status >= 500) {
    return 'CoinGecko returned an upstream error, so the board is showing labelled sample values. It retries automatically.';
  }
  return 'CoinGecko could not be reached, so the board is showing labelled sample values. It retries automatically.';
};

/**
 * One snapshot per render pass. React `cache` dedupes the layout ticker and the
 * page body so a request never fetches the same CoinGecko data twice.
 */
export const getMarketSnapshot = cache(async (): Promise<MarketSnapshot> => {
  const fallbackAssets = sampleAssets();
  const fallback: MarketSnapshot = {
    assets: fallbackAssets,
    mode: 'sample',
    updatedAt: new Date().toISOString(),
    global: deriveGlobal(fallbackAssets),
  };

  try {
    const [live, globalResponse] = await Promise.all([
      getMarketData(),
      getGlobalMarketData().catch(() => null),
    ]);

    const usable = Array.isArray(live)
      ? live.filter(
          (coin) =>
            Number.isFinite(coin.current_price) &&
            Number.isFinite(coin.market_cap) &&
            Number.isFinite(coin.total_volume),
        )
      : [];

    // A partial board would mix live and sample prices under one "live" badge.
    // Fall back as a whole instead, and say why.
    if (usable.length < TRACKED_COIN_IDS.length) {
      return {
        ...fallback,
        notice:
          usable.length === 0
            ? fallbackNotice(new CoinGeckoError('empty board', 502))
            : 'CoinGecko returned a partial board, so all values are shown as a labelled sample rather than mixing live and sample prices.',
      };
    }

    const assets = ASSET_META.map((meta) => {
      const coin = usable.find((entry) => entry.id === meta.id)!;
      const price = coin.current_price;
      const change = coin.price_change_percentage_24h ?? 0;
      return {
        id: meta.id,
        symbol: meta.symbol,
        name: meta.name,
        price,
        change24h: change,
        marketCap: coin.market_cap,
        volume24h: coin.total_volume,
        sparkline:
          coin.sparkline_in_7d?.price?.filter((_, index) => index % 5 === 0).slice(-36) ??
          buildSparkline(meta.symbol, price, change),
        chain: meta.chain,
        contract: meta.contract,
        about: meta.about,
        rank: coin.market_cap_rank ?? undefined,
        image: coin.image ?? undefined,
        circulatingSupply: coin.circulating_supply ?? undefined,
        high24h: coin.high_24h ?? undefined,
        low24h: coin.low_24h ?? undefined,
        ath: coin.ath ?? undefined,
        athChange: coin.ath_change_percentage ?? undefined,
        lastUpdated: coin.last_updated ?? undefined,
      } satisfies MarketAsset;
    });

    const global: MarketGlobal = globalResponse
      ? {
          totalMarketCap: globalResponse.data.total_market_cap.usd,
          totalVolume: globalResponse.data.total_volume.usd,
          btcDominance: globalResponse.data.market_cap_percentage.btc,
          ethDominance: globalResponse.data.market_cap_percentage.eth,
          marketCapChange24h: globalResponse.data.market_cap_change_percentage_24h_usd ?? 0,
          activeCryptocurrencies: globalResponse.data.active_cryptocurrencies,
          markets: globalResponse.data.markets,
          updatedAt: globalResponse.data.updated_at
            ? new Date(globalResponse.data.updated_at * 1000).toISOString()
            : undefined,
          source: 'coingecko',
        }
      : deriveGlobal(assets);

    return { assets, mode: 'live', updatedAt: new Date().toISOString(), global };
  } catch (error) {
    return { ...fallback, notice: fallbackNotice(error) };
  }
});

export const findAsset = async (symbol: string) => {
  const snapshot = await getMarketSnapshot();
  return {
    snapshot,
    asset: snapshot.assets.find((entry) => entry.symbol.toLowerCase() === symbol.toLowerCase()),
  };
};

/** Seven-day move implied by the current series. Labelled as context, not a price target. */
export const seriesChange = (series: number[]): number => {
  if (series.length < 2 || series[0] === 0) return 0;
  return ((series[series.length - 1] - series[0]) / series[0]) * 100;
};
