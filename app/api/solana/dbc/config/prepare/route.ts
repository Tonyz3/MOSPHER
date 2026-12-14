import { NextResponse } from 'next/server';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { requireAdministrator } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString } from '@/lib/solana/base58';
import {
  buildDbcConfigTransaction,
  getDbcConfigCreationStatus,
} from '@/lib/solana/dbc';

export const runtime = 'nodejs';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Prepares an unsigned `createConfig2` transaction for the connected wallet.
 *
 * The browser generates the new config keypair, sends only its public key, and
 * partial-signs the returned transaction. The wallet then signs as payer and
 * submits. The server never sees a private key and cannot create a config alone.
 *
 * Operator-only: restricted to an editor (and the admin allowlist when set).
 */
export async function POST(request: Request) {
  try {
    assertRateLimit(request, 'dbc-config-prepare', 5);
    const profile = await requireAdministrator('DBC configuration');
    const payload = (await readJson(request)) as Record<string, unknown>;
    const payer = text(payload.payer);
    const config = text(payload.config);

    if (!isPublicKeyString(payer) || !isPublicKeyString(config)) {
      throw new PublishingError(
        'VALIDATION',
        'A valid connected wallet and fresh config address are required.',
        422,
      );
    }
    if (profile.walletAddress && profile.walletAddress !== payer) {
      throw new PublishingError(
        'FORBIDDEN',
        'The connected wallet does not match the payout wallet on your profile. Switch wallets or update the linked wallet first.',
        403,
      );
    }

    const result = await buildDbcConfigTransaction({ payer, config });
    return NextResponse.json(
      { ...result, creation: getDbcConfigCreationStatus() },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
