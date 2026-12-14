import { NextResponse } from 'next/server';
import { errorResponse, noStore } from '@/lib/publishing/http';
import { getCheckoutTransaction } from '@/lib/solana/payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Rehydrate the unsigned payment transaction for the authorised owner.
 * The price, recipient, asset and memo come from the stored intent, never from
 * the query string. This route cannot mark anything paid.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const intent = await getCheckoutTransaction(id);
    return NextResponse.json({ intent }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
