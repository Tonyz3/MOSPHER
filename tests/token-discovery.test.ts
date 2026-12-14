import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeTokenSources } from '@/lib/solana/token-merge';

const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('token search merging', () => {
  it('merges the same mint from DexScreener and CoinGecko into one candidate', () => {
    const merged = mergeTokenSources(
      [
        {
          mint: JUP,
          name: 'Jupiter',
          symbol: 'JUP',
          liquidityUsd: 1_000,
        },
      ],
      [
        {
          id: 'jupiter-exchange-solana',
          name: 'Jupiter',
          symbol: 'JUP',
          mint: JUP,
          marketCapRank: 80,
        },
      ],
    );

    assert.equal(merged.length, 1);
    assert.equal(merged[0]?.mint, JUP);
    assert.equal(merged[0]?.coingeckoId, 'jupiter-exchange-solana');
    assert.deepEqual(new Set(merged[0]?.sources), new Set(['dexscreener', 'coingecko']));
  });

  it('keeps the deepest DexScreener pair for a duplicated mint', () => {
    const merged = mergeTokenSources(
      [
        { mint: BONK, symbol: 'BONK', liquidityUsd: 500 },
        { mint: BONK, symbol: 'BONK', liquidityUsd: 9_000 },
      ],
      [],
    );
    assert.equal(merged.length, 1);
    assert.equal(merged[0]?.liquidityUsd, 9_000);
  });

  it('never lets a ticker match attach a CoinGecko id to a different mint', () => {
    const merged = mergeTokenSources(
      [{ mint: BONK, symbol: 'JUP', liquidityUsd: 10 }],
      [
        {
          id: 'jupiter-exchange-solana',
          name: 'Jupiter',
          symbol: 'JUP',
          mint: JUP,
          marketCapRank: 80,
        },
      ],
    );
    const bonk = merged.find((entry) => entry.mint === BONK);
    const jup = merged.find((entry) => entry.mint === JUP);
    assert.equal(bonk?.coingeckoId, undefined);
    assert.equal(jup?.coingeckoId, 'jupiter-exchange-solana');
  });

  it('ranks CoinGecko-indexed coins ahead of unranked leads, then by liquidity', () => {
    const merged = mergeTokenSources(
      [
        { mint: BONK, symbol: 'BONK', liquidityUsd: 50_000 },
        { mint: JUP, symbol: 'JUP', liquidityUsd: 100 },
      ],
      [
        {
          id: 'jupiter-exchange-solana',
          name: 'Jupiter',
          symbol: 'JUP',
          mint: JUP,
          marketCapRank: 5,
        },
      ],
    );
    assert.equal(merged[0]?.mint, JUP);
    assert.equal(merged[1]?.mint, BONK);
  });

  it('returns an empty list when both sources are empty', () => {
    assert.deepEqual(mergeTokenSources([], []), []);
  });
});
