import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { resolvePaymentDispute } from '@/lib/monetisation/admin';
import type { RefundStatus } from '@/lib/monetisation/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const refundStates: RefundStatus[] = ['none', 'requested', 'approved', 'sent', 'declined'];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as {
      decision?: unknown;
      resolution?: unknown;
      refundStatus?: unknown;
    };
    const decision = payload.decision;
    if (
      decision !== 'under_review' &&
      decision !== 'resolved' &&
      decision !== 'rejected'
    ) {
      throw new PublishingError('VALIDATION', 'Choose a valid dispute decision.');
    }
    const refundStatus = refundStates.includes(payload.refundStatus as RefundStatus)
      ? (payload.refundStatus as RefundStatus)
      : 'none';
    const resolution = typeof payload.resolution === 'string' ? payload.resolution : '';
    return NextResponse.json(
      { dispute: await resolvePaymentDispute(id, decision, resolution, refundStatus) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
