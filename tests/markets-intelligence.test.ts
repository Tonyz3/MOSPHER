import assert from 'node:assert/strict';
import test from 'node:test';

import { parseCoinCategories, parseTrendingCoins } from '@/lib/coingecko';
import { buildNarratives, deriveDeskRecap } from '@/lib/markets';
import type { MarketAsset, MarketGlobal } from '@/lib/types';

const asset = (overrides: Partial<MarketAsset> & { symbol: string }): MarketAsset => {
  const defaults = {
    name: overrides.symbol,
    price: 100,
    change24h: 0,
    marketCap: 1_000,
    volume24h: 100,
    sparkline: [1, 2, 3],
    chain: 'multi' as const,
    about: 'test',
  };
  return { ...defaults, ...overrides, id: overrides.id ?? overrides.symbol.toLowerCase() };
};

const global: MarketGlobal = {
  totalMarketCap: 1_000_000,
  totalVolume: 50_000,
  btcDominance: 52,
  ethDominance: 18,
  marketCapChange24h: 1.5,
  source: 'coingecko',
};

test('trending parser keeps valid coins and drops malformed entries', () => {
  const coins = parseTrendingCoins({
    coins: [
      {
        item: {
          id: 'solana',
          name: 'Solana',
          symbol: 'SOL',
          thumb: 'https://example.test/sol.png',
          market_cap_rank: 6,
          data: {
            price: 142.5,
            price_change_percentage_24h: { usd: 4.2 },
          },
        },
      },
      { item: { id: 'no-name', symbol: 'X' } },
      {},
    ],
  });

  assert.equal(coins.length, 1);
  assert.deepEqual(coins[0], {
    id: 'solana',
    name: 'Solana',
    symbol: 'SOL',
    thumb: 'https://example.test/sol.png',
    marketCapRank: 6,
    priceUsd: 142.5,
    change24h: 4.2,
  });
});

test('trending parser accepts a numeric string price and ignores non-numeric values', () => {
  const [coin] = parseTrendingCoins({
    coins: [{ item: { id: 'a', name: 'A', symbol: 'A', data: { price: ' 2.5 ' } } }],
  });
  assert.equal(coin?.priceUsd, 2.5);

  const [bad] = parseTrendingCoins({
    coins: [{ item: { id: 'b', name: 'B', symbol: 'B', data: { price: 'n/a' } } }],
  });
  assert.equal(bad?.priceUsd, null);
});

test('category parser normalises missing figures to null', () => {
  const categories = parseCoinCategories([
    {
      id: 'artificial-intelligence',
      name: 'Artificial Intelligence',
      market_cap: 25_000_000_000,
      market_cap_change_24h: 2.4,
      volume_24h: 1_200_000_000,
      top_3_coins_id: ['a', 'b', 'c'],
    },
    { id: 'depin', name: 'DePIN', market_cap: null },
    { id: 'no-name' },
  ]);

  assert.equal(categories.length, 2);
  assert.deepEqual(categories[0], {
    id: 'artificial-intelligence',
    name: 'Artificial Intelligence',
    marketCap: 25_000_000_000,
    marketCapChange24h: 2.4,
    volume24h: 1_200_000_000,
    topCoinIds: ['a', 'b', 'c'],
  });
  assert.equal(categories[1]?.marketCap, null);
  assert.equal(categories[1]?.marketCapChange24h, null);
});

test('category parser rejects a non-array payload', () => {
  assert.deepEqual(parseCoinCategories(null), []);
  assert.deepEqual(parseCoinCategories({ data: [] }), []);
});

test('narratives keep their slot but mark missing categories unavailable', () => {
  const narratives = buildNarratives([
    {
      id: 'artificial-intelligence',
      name: 'AI',
      marketCap: 100,
      marketCapChange24h: 1,
      volume24h: 10,
      topCoinIds: [],
    },
  ]);

  const ai = narratives.find((entry) => entry.id === 'artificial-intelligence');
  assert.equal(ai?.marketCap, 100);
  assert.equal(ai?.change24h, 1);

  const depin = narratives.find((entry) => entry.id === 'depin');
  assert.ok(depin, 'DePIN remains visible even without a category payload');
  assert.equal(depin?.marketCap, null);
  assert.equal(depin?.change24h, null);
  assert.deepEqual(depin?.topCoinIds, []);
});

test('desk recap is deterministic and describes only the supplied figures', () => {
  const assets = [
    asset({ symbol: 'SOL', change24h: 5.2 }),
    asset({ symbol: 'BTC', change24h: 1.1 }),
    asset({ symbol: 'ETH', change24h: -0.4 }),
  ];
  const recap = deriveDeskRecap({ assets, global, mode: 'live' });

  assert.equal(recap.headline, '2 of 3 tracked assets are advancing.');
  assert.ok(recap.lines.some((line) => line.includes('SOL leads at +5.20%')));
  assert.ok(recap.lines.some((line) => line.includes('ETH lags at -0.40%')));
  assert.ok(recap.lines.some((line) => line.includes('1 asset declining')));
  assert.ok(recap.lines.some((line) => line.includes('not written by AI')));
});

test('desk recap labels sample data and handles an empty board', () => {
  const sample = deriveDeskRecap({
    assets: [asset({ symbol: 'BTC', change24h: 0 })],
    global: { ...global, source: 'tracked', marketCapChange24h: 0 },
    mode: 'sample',
  });
  assert.ok(sample.lines.some((line) => line.includes('labelled sample values')));

  const empty = deriveDeskRecap({ assets: [], global, mode: 'live' });
  assert.equal(empty.headline, 'No market board is available.');
});
