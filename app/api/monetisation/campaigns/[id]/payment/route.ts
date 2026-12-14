import { NextResponse } from 'next/server';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { startCampaignPayment } from '@/lib/monetisation/campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertRateLimit(request, 'campaign-payment', 8);
    const { id } = await params;
    const payload = (await readJson(request)) as { asset?: unknown };
    const intent = await startCampaignPayment(id, payload.asset);
    return NextResponse.json({ intent }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
