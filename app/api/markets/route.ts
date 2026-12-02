import { NextResponse } from 'next/server';
import { COINGECKO_URL, getMarketSnapshot } from '@/lib/markets';

/**
 * Public market snapshot.
 *
 * `mode: "sample"` means CoinGecko could not be reached and the values are
 * illustrative. Clients must surface that distinction instead of presenting
 * sample values as live prices. Aggregates additionally declare whether they
 * cover the whole market (`coingecko`) or only tracked assets (`tracked`).
 */
export async function GET() {
  const snapshot = await getMarketSnapshot();
  const cacheSeconds = snapshot.mode === 'live' ? 30 : 15;

  return NextResponse.json(
    {
      ...snapshot,
      source: snapshot.mode === 'live' ? 'CoinGecko' : 'Fixture',
      attribution: { provider: 'CoinGecko', url: COINGECKO_URL },
      notice:
        snapshot.notice ??
        (snapshot.mode === 'sample'
          ? 'Illustrative data. CoinGecko was unreachable; these values are not live.'
          : undefined),
    },
    {
      headers: {
        'Cache-Control': `public, s-maxage=${cacheSeconds}, stale-while-revalidate=60`,
        'X-Data-Mode': snapshot.mode,
      },
    },
  );
}
