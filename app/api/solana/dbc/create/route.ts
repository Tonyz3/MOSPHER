import { NextResponse } from 'next/server';
import { requireProfile } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import { buildDbcCreatePoolTransaction } from '@/lib/solana/dbc';

export const runtime = 'nodejs';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Builds an unsigned DBC launch transaction.
 *
 * The browser generates the new mint keypair, sends its public key here, adds
 * its signature to the returned transaction, and then asks the connected wallet
 * to sign and send. MOSPHER never sees either private key and cannot create a
 * token without the creator's explicit signature.
 */
export async function POST(request: Request) {
  try {
    const profile = await requireProfile();
    const payload = (await readJson(request)) as Record<string, unknown>;
    const creator = text(payload.creator);
    const baseMint = text(payload.baseMint);

    if (!isPublicKeyString(creator) || !isPublicKeyString(baseMint)) {
      throw new PublishingError('VALIDATION', 'A valid creator and base mint are required.', 422);
    }
    if (profile.walletAddress && profile.walletAddress !== creator) {
      throw new PublishingError(
        'FORBIDDEN',
        'The connected wallet does not match the payout wallet on your profile. Switch wallets or update the linked wallet first.',
        403,
      );
    }

    const build = await buildDbcCreatePoolTransaction({
      baseMint,
      creator,
      name: text(payload.name),
      symbol: text(payload.symbol),
      uri: text(payload.uri),
    });

    return NextResponse.json(
      {
        transaction: build.transaction,
        /** Shown before approval so the user can compare it with the wallet prompt. */
        inspection: build.inspection,
        baseMint,
        /** The browser must add the new mint keypair's signature before sending. */
        requiredSigners: ['creator wallet', 'new base mint keypair'],
      },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
