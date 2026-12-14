import { NextResponse } from 'next/server';
import { reviewArticle } from '@/lib/publishing/articles';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { validateReviewInput } from '@/lib/publishing/validation';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const input = validateReviewInput(await readJson(request));
    const article = await reviewArticle(id, input.decision, input.note);
    return NextResponse.json({ article }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
