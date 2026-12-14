import { NextResponse } from 'next/server';
import { analyseRisk } from '@/lib/ai/repository';
import { validateArticleInput } from '@/lib/ai/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const input = validateArticleInput(await readJson(request));
    return NextResponse.json(
      { risk: await analyseRisk(input) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
