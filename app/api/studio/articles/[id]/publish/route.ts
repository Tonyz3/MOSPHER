import { NextResponse } from 'next/server';
import { publishArticle } from '@/lib/publishing/articles';
import { errorResponse, noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const article = await publishArticle(id);
    return NextResponse.json({ article }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
