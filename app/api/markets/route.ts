import { NextResponse } from 'next/server';
import { getMarketSnapshot } from '@/lib/markets';

/**
 * Public market snapshot.
 *
 * `mode: "sample"` means the deployment has no COINGECKO_API_KEY configured and
 * the values are illustrative. Clients must surface that distinction instead of
 * presenting sample values as live prices.
 */
export async function GET() {
  const snapshot = await getMarketSnapshot();
  return NextResponse.json(
    {
      ...snapshot,
      source: 'CoinGecko',
      notice:
        snapshot.mode === 'sample'
          ? 'Illustrative data. Set COINGECKO_API_KEY to enable live prices.'
          : undefined,
    },
    { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' } },
  );
}
