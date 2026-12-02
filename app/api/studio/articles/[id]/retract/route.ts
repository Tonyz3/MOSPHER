import { NextResponse } from 'next/server';
import { retractArticle } from '@/lib/publishing/articles';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { validateRetractionInput } from '@/lib/publishing/validation';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { reason } = validateRetractionInput(await readJson(request));
    const article = await retractArticle(id, reason);
    return NextResponse.json({ article }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
