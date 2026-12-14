import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { reviewCampaign, suspendCampaign } from '@/lib/monetisation/campaigns';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Editorial decisions are separate from payment. Approval requires a verified
 * receipt, but a verified receipt never approves a campaign by itself.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = (await readJson(request)) as { action?: unknown; note?: unknown };
    const note = typeof payload.note === 'string' ? payload.note : '';
    if (payload.action === 'approve' || payload.action === 'reject') {
      return NextResponse.json(
        {
          campaign: await reviewCampaign(
            id,
            payload.action === 'approve' ? 'approved' : 'rejected',
            note,
          ),
        },
        { headers: noStore },
      );
    }
    if (payload.action === 'suspend') {
      return NextResponse.json(
        { campaign: await suspendCampaign(id, note) },
        { headers: noStore },
      );
    }
    throw new PublishingError(
      'VALIDATION',
      'Choose approve, reject or suspend for this campaign.',
    );
  } catch (error) {
    return errorResponse(error);
  }
}
