import { NextResponse } from 'next/server';
import { getMyEvent, updateEvent } from '@/lib/events/repository';
import { validateEventInput } from '@/lib/events/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const event = await getMyEvent(id);
    return NextResponse.json({ event }, { headers: noStore });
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
    const input = validateEventInput(await readJson(request));
    const event = await updateEvent(id, input);
    return NextResponse.json({ event }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
