import {
  getGlobalMarketData,
  getMarketData,
  resolveCoinGeckoApiConfig,
} from '@/lib/coingecko';

/**
 * Live CoinGecko connectivity check.
 *
 * Reuses the application's single resolver and endpoint functions, so this
 * verifies the same host, header and payload paths the UI uses. It prints the
 * endpoint tier and host but never the key, headers or response bodies.
 *
 * Exit codes: 0 pass, 1 failed, 2 blocked (no key configured).
 */

const fail = (label: string, error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`FAIL ${label}: ${message}`);
};

const main = async () => {
  const config = resolveCoinGeckoApiConfig();
  const host = new URL(config.baseUrl).host;

  console.log(`CoinGecko endpoint: ${config.tier} (${host})`);

  if (!process.env.COINGECKO_API_KEY?.trim()) {
    console.error('Blocked: COINGECKO_API_KEY is not set.');
    console.error('Add it to .env.local (server-side only) and rerun: npm run coingecko:verify');
    process.exitCode = 2;
    return;
  }

  if (config.tier !== 'pro') {
    console.warn('Note: COINGECKO_API_TIER is not "pro", so the demo endpoint is being tested.');
    console.warn('For an Analyst/Pro key set COINGECKO_API_TIER=pro in .env.local.');
  }

  try {
    const ping = await fetch(`${config.baseUrl}/ping`, {
      headers: config.headers,
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await ping.json().catch(() => null)) as
      | { gecko_says?: string; status?: { error_message?: string } }
      | null;

    if (!ping.ok) {
      fail(
        'ping',
        new Error(
          `HTTP ${ping.status}${body?.status?.error_message ? `: ${body.status.error_message}` : ''}`,
        ),
      );
      process.exitCode = 1;
      return;
    }

    console.log(`PASS ping: ${body?.gecko_says ?? 'ok'}`);

    const coins = await getMarketData();
    const symbols = coins.slice(0, 4).map((coin) => coin.symbol.toUpperCase()).join(', ');
    console.log(`PASS /coins/markets: ${coins.length} tracked assets (${symbols})`);

    const global = await getGlobalMarketData();
    console.log(
      `PASS /global: ${global.data.active_cryptocurrencies ?? 'n/a'} active cryptocurrencies`,
    );

    console.log('CoinGecko connection and existing market-data endpoints passed. No key was printed.');
  } catch (error) {
    fail('request', error);
    console.error('CoinGecko verification failed. No key was printed.');
    process.exitCode = 1;
  }
};

await main();
