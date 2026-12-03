import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { verifyPublicationPayment } from '@/lib/solana/payments';

export const runtime = 'nodejs';

/**
 * The ONLY route that can mark a publication paid. It re-reads the transaction
 * from the configured RPC and verifies recipient, amount, payer, memo and
 * confirmation. A signature is a claim; this route decides whether it is true.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as { signature?: unknown };
    const signature = typeof payload.signature === 'string' ? payload.signature.trim() : '';
    if (!signature) {
      throw new PublishingError('VALIDATION', 'Pass the transaction signature.', 422, {
        signature: 'Signature missing.',
      });
    }
    const payment = await verifyPublicationPayment(id, signature);
    return NextResponse.json({ payment, verified: true }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
