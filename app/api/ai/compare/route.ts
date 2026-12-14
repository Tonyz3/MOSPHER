import { NextResponse } from 'next/server';
import { compareSources } from '@/lib/ai/repository';
import { validateCompareInput } from '@/lib/ai/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const input = validateCompareInput(await readJson(request));
    return NextResponse.json(
      { comparison: await compareSources(input) },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
