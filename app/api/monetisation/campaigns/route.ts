import { NextResponse } from 'next/server';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { assertRateLimit } from '@/lib/monetisation/rate-limit';
import { requestSponsorship } from '@/lib/monetisation/campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    assertRateLimit(request, 'campaign-create', 8);
    const result = await requestSponsorship(await readJson(request));
    return NextResponse.json(result, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
