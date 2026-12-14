import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/publishing/http';
import { listCreatorDbcPools } from '@/lib/solana/dbc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Read-only creator dashboard data, straight from the DBC program.
 *
 * A wallet address is public information. Every pool returned here was really
 * created by that wallet on the configured cluster; fees are the program's
 * unclaimed/claimed figures, not a MOSPHER ledger.
 */
export async function GET(request: Request) {
  try {
    const creator = new URL(request.url).searchParams.get('creator') ?? '';
    const pools = await listCreatorDbcPools(creator);
    return NextResponse.json(
      { creator, pools, fetchedAt: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
