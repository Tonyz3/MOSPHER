import { NextResponse } from 'next/server';
import { errorResponse, noStore } from '@/lib/publishing/http';
import { submitCampaign } from '@/lib/monetisation/campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return NextResponse.json({ campaign: await submitCampaign(id) }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
