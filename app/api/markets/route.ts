import { NextResponse } from 'next/server';
import { getMarketSnapshot } from '@/lib/markets';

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
  return NextResponse.json(
    {
      ...snapshot,
      source: snapshot.mode === 'live' ? 'CoinGecko' : 'Fixture',
      notice:
        snapshot.mode === 'sample'
          ? 'Illustrative data. CoinGecko was unreachable; these values are not live.'
          : undefined,
    },
    { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } },
  );
}
