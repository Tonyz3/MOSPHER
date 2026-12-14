import { NextResponse } from 'next/server';
import { summariseDraft } from '@/lib/ai/repository';
import { validateArticleInput } from '@/lib/ai/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const input = validateArticleInput(await readJson(request));
    return NextResponse.json(
      { summary: await summariseDraft(input) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
