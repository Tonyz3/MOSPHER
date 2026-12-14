import { NextResponse } from 'next/server';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { cancelCampaign } from '@/lib/monetisation/campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as { reason?: unknown };
    const reason = typeof payload.reason === 'string' ? payload.reason : '';
    return NextResponse.json(
      { campaign: await cancelCampaign(id, reason) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
