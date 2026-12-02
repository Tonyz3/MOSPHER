import { NextResponse } from 'next/server';
import { createArticle, listMyArticles } from '@/lib/publishing/articles';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { validateArticleInput } from '@/lib/publishing/validation';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const articles = await listMyArticles();
    return NextResponse.json({ articles }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = validateArticleInput(await readJson(request));
    const article = await createArticle(input);
    return NextResponse.json({ article }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
