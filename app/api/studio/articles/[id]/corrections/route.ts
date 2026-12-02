import { NextResponse } from 'next/server';
import { addCorrection } from '@/lib/publishing/articles';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { validateCorrectionInput } from '@/lib/publishing/validation';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const input = validateCorrectionInput(await readJson(request));
    const article = await addCorrection(id, input);
    return NextResponse.json({ article }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
