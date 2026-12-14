import { NextResponse } from 'next/server';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { filePaymentDispute } from '@/lib/monetisation/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    assertRateLimit(request, 'dispute-create', 5);
    const dispute = await filePaymentDispute(await readJson(request));
    return NextResponse.json({ dispute }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
