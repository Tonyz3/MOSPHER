import { NextResponse } from 'next/server';
import { deleteArticle, getMyArticle, updateArticle } from '@/lib/publishing/articles';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { validateArticleInput } from '@/lib/publishing/validation';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const article = await getMyArticle(id);
    return NextResponse.json({ article }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const input = validateArticleInput(await readJson(request));
    const article = await updateArticle(id, input);
    return NextResponse.json({ article }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const result = await deleteArticle(id);
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
