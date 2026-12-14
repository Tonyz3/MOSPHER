import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveCoinGeckoApiConfig } from '@/lib/coingecko';

test('CoinGecko uses the keyless public endpoint without a key', () => {
  const config = resolveCoinGeckoApiConfig({});

  assert.equal(config.tier, 'public');
  assert.equal(config.baseUrl, 'https://api.coingecko.com/api/v3');
  assert.equal(config.headers['x-cg-demo-api-key'], undefined);
  assert.equal(config.headers['x-cg-pro-api-key'], undefined);
  assert.equal(config.headers.accept, 'application/json');
});

test('CoinGecko uses the demo host and header by default', () => {
  const config = resolveCoinGeckoApiConfig({ COINGECKO_API_KEY: 'demo-key' });

  assert.equal(config.tier, 'demo');
  assert.equal(config.baseUrl, 'https://api.coingecko.com/api/v3');
  assert.equal(config.headers['x-cg-demo-api-key'], 'demo-key');
  assert.equal(config.headers['x-cg-pro-api-key'], undefined);
});

test('CoinGecko uses the paid host and pro header for pro, paid and analyst tiers', () => {
  for (const tier of ['pro', 'paid', 'analyst', ' PRO ']) {
    const config = resolveCoinGeckoApiConfig({
      COINGECKO_API_KEY: 'pro-key',
      COINGECKO_API_TIER: tier,
    });

    assert.equal(config.tier, 'pro', `tier value: ${tier}`);
    assert.equal(config.baseUrl, 'https://pro-api.coingecko.com/api/v3');
    assert.equal(config.headers['x-cg-pro-api-key'], 'pro-key');
    assert.equal(config.headers['x-cg-demo-api-key'], undefined);
  }
});

test('CoinGecko trims keys and ignores a pro tier without a key', () => {
  const trimmed = resolveCoinGeckoApiConfig({
    COINGECKO_API_KEY: '  pro-key  ',
    COINGECKO_API_TIER: 'pro',
  });
  assert.equal(trimmed.headers['x-cg-pro-api-key'], 'pro-key');

  const keyless = resolveCoinGeckoApiConfig({ COINGECKO_API_TIER: 'pro' });
  assert.equal(keyless.tier, 'public');
  assert.equal(keyless.baseUrl, 'https://api.coingecko.com/api/v3');
  assert.equal(keyless.headers['x-cg-pro-api-key'], undefined);
});
