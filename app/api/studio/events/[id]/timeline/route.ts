import { NextResponse } from 'next/server';
import { appendEventTimeline } from '@/lib/events/repository';
import { validateTimelineInput } from '@/lib/events/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const input = validateTimelineInput(await readJson(request));
    const event = await appendEventTimeline(id, input);
    return NextResponse.json({ event }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
