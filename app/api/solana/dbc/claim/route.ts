import { NextResponse } from 'next/server';
import { requireProfile } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import { buildDbcCreatorClaimTransaction } from '@/lib/solana/dbc';

export const runtime = 'nodejs';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Builds an unsigned creator trading-fee claim.
 *
 * The server re-reads the pool and refuses unless the connected wallet is the
 * current on-chain creator. The creator signs the claim in their own wallet.
 * Partner/platform fees are not claimable here: they require the config's
 * fee_claimer signer, which MOSPHER does not custody.
 */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile();
    const payload = (await readJson(request)) as Record<string, unknown>;
    const pool = text(payload.pool);
    const creator = text(payload.creator);

    if (!isPublicKeyString(pool) || !isPublicKeyString(creator)) {
      throw new PublishingError('VALIDATION', 'A valid pool and creator are required.', 422);
    }
    if (profile.walletAddress && profile.walletAddress !== creator) {
      throw new PublishingError(
        'FORBIDDEN',
        'The connected wallet does not match the payout wallet on your profile. Switch wallets or update the linked wallet first.',
        403,
      );
    }

    const transaction = await buildDbcCreatorClaimTransaction({ pool, creator });
    return NextResponse.json({ transaction, pool }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
