import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/publishing/http';
import { getDbcStatus } from '@/lib/solana/dbc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Honest DBC capability record. `available` is only true when a real devnet
 * PoolConfig exists and passes MOSPHER's policy. `createEnabled` additionally
 * needs an explicit operator switch, and `verified` needs a recorded end-to-end
 * test. Nothing here is inferred from environment variables alone.
 */
export async function GET() {
  try {
    const status = await getDbcStatus();
    return NextResponse.json(status, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
