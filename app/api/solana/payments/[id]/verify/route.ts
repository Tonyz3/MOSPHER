import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { verifyPaymentIntent } from '@/lib/solana/payments';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';

export const runtime = 'nodejs';

/**
 * The ONLY route that can mark an intent paid. It re-reads the transaction
 * from the configured RPC and verifies recipient, amount, asset, payer, memo,
 * signature and confirmation. A signature is a claim; this route decides
 * whether it is true. It serves publication fees and paid campaigns alike,
 * because the intent itself carries the purpose and campaign linkage.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertRateLimit(request, 'payment-verify', 12);
    const { id } = await params;
    const payload = (await readJson(request)) as { signature?: unknown };
    const signature = typeof payload.signature === 'string' ? payload.signature.trim() : '';
    if (!signature) {
      throw new PublishingError('VALIDATION', 'Pass the transaction signature.', 422, {
        signature: 'Signature missing.',
      });
    }
    const payment = await verifyPaymentIntent(id, signature);
    return NextResponse.json({ payment, verified: true }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
