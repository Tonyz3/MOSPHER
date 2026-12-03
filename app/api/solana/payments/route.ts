import { NextResponse } from 'next/server';
import { PublishingError } from '@/lib/publishing/errors';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import {
  createPublicationPayment,
  getPublicationFeeStatus,
} from '@/lib/solana/payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const articleId = new URL(request.url).searchParams.get('articleId')?.trim();
    if (!articleId) {
      throw new PublishingError('VALIDATION', 'Pass the draft articleId.', 422, {
        articleId: 'Article id is required.',
      });
    }
    return NextResponse.json(await getPublicationFeeStatus(articleId), {
      headers: noStore,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await readJson(request)) as { articleId?: unknown; asset?: unknown };
    const articleId = typeof payload.articleId === 'string' ? payload.articleId.trim() : '';
    if (!articleId) {
      throw new PublishingError('VALIDATION', 'Pass the draft articleId.', 422, {
        articleId: 'Article id is required.',
      });
    }
    const intent = await createPublicationPayment(articleId, payload.asset);
    return NextResponse.json({ intent }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
