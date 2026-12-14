import { NextResponse } from 'next/server';
import { checkDuplicates } from '@/lib/ai/repository';
import { validateDuplicateInput } from '@/lib/ai/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const input = validateDuplicateInput(await readJson(request));
    return NextResponse.json(
      { duplicates: await checkDuplicates(input) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
