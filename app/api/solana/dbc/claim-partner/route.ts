import { NextResponse } from 'next/server';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { requireProfile } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import { buildDbcPartnerClaimTransaction } from '@/lib/solana/dbc';

export const runtime = 'nodejs';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Builds an unsigned MOSPHER partner trading-fee claim.
 *
 * The server re-reads the PoolConfig and the pool, refuses unless the connected
 * wallet equals the on-chain `fee_claimer`, and returns an unsigned
 * `claimPartnerTradingFeeToReceiver` transaction. The receiver is fixed to that
 * wallet; arbitrary receivers are rejected. The wallet signs and sends.
 *
 * The on-chain program remains the final authority for the signer check.
 */
export async function POST(request: Request) {
  try {
    assertRateLimit(request, 'dbc-partner-claim', 10);
    const profile = await requireProfile();
    const payload = (await readJson(request)) as Record<string, unknown>;
    const pool = text(payload.pool);
    const feeClaimer = text(payload.feeClaimer);

    if (!isPublicKeyString(pool) || !isPublicKeyString(feeClaimer)) {
      throw new PublishingError(
        'VALIDATION',
        'A valid pool and fee-claimer wallet are required.',
        422,
      );
    }
    if (profile.walletAddress && profile.walletAddress !== feeClaimer) {
      throw new PublishingError(
        'FORBIDDEN',
        'The connected wallet does not match the payout wallet on your profile. Switch wallets or update the linked wallet first.',
        403,
      );
    }

    const result = await buildDbcPartnerClaimTransaction({ pool, feeClaimer });
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
