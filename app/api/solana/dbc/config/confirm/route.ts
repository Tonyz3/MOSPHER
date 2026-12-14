import { NextResponse } from 'next/server';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { requireAdministrator } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { isPublicKeyString, isSignatureString } from '@/lib/solana/base58';
import { confirmDbcConfigTransaction } from '@/lib/solana/dbc';

export const runtime = 'nodejs';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Independently confirms and verifies a config creation transaction.
 *
 * A signature is not proof on its own: this route checks the signature status,
 * the transaction's account keys and payer, decodes the resulting PoolConfig and
 * compares it with the immutable template before reporting `verified`.
 *
 * `state: 'pending'` is a normal answer while the transaction propagates; the
 * client retries with a bounded timeout and never treats a signature as success.
 */
export async function POST(request: Request) {
  try {
    assertRateLimit(request, 'dbc-config-confirm', 30);
    const profile = await requireAdministrator('DBC configuration');
    const payload = (await readJson(request)) as Record<string, unknown>;
    const signature = text(payload.signature);
    const config = text(payload.config);
    const payer = text(payload.payer);

    if (!isSignatureString(signature) || !isPublicKeyString(config)) {
      throw new PublishingError(
        'VALIDATION',
        'A valid transaction signature and config address are required.',
        422,
      );
    }
    if (payer && !isPublicKeyString(payer)) {
      throw new PublishingError('VALIDATION', 'The payer address is invalid.', 422);
    }
    if (profile.walletAddress && payer && profile.walletAddress !== payer) {
      throw new PublishingError(
        'FORBIDDEN',
        'The connected wallet does not match the payout wallet on your profile.',
        403,
      );
    }

    const result = await confirmDbcConfigTransaction({ signature, config, payer });
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
