import { NextResponse } from 'next/server';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { markPaymentUnderReview } from '@/lib/monetisation/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Manual review changes the payment's workflow state only. It never writes a
 * fake signature, receipt or on-chain confirmation.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as { note?: unknown };
    const note = typeof payload.note === 'string' ? payload.note : '';
    await markPaymentUnderReview(id, note);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
