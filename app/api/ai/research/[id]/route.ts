import { NextResponse } from 'next/server';
import {
  deleteResearch,
  getResearch,
  updateResearch,
} from '@/lib/ai/repository';
import { validateResearchUpdate } from '@/lib/ai/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return NextResponse.json({ session: await getResearch(id) }, { headers: noStore });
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
    const patch = validateResearchUpdate(await readJson(request));
    return NextResponse.json(
      { session: await updateResearch(id, patch) },
      { headers: noStore },
    );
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
    return NextResponse.json(await deleteResearch(id), { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
