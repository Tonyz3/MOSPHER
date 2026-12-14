import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import { listPartnerDbcPools } from '@/lib/solana/dbc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Read-only partner dashboard data for the configured MOSPHER PoolConfig.
 *
 * Only the on-chain `fee_claimer` address may read this view; every figure is
 * read from the DBC program. A wallet that is not the fee claimer gets 403, and
 * the claim itself is still checked by the program when it is signed.
 */
export async function GET(request: Request) {
  try {
    const feeClaimer = new URL(request.url).searchParams.get('feeClaimer') ?? '';
    if (!isPublicKeyString(feeClaimer)) {
      throw new PublishingError(
        'VALIDATION',
        'Connect the on-chain fee-claimer wallet to read partner fees.',
        422,
      );
    }
    const pools = await listPartnerDbcPools(feeClaimer);
    return NextResponse.json(
      { feeClaimer, pools, fetchedAt: new Date().toISOString() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
