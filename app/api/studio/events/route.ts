import { NextResponse } from 'next/server';
import { createEvent, listMyEvents } from '@/lib/events/repository';
import { validateEventInput } from '@/lib/events/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const events = await listMyEvents();
    return NextResponse.json({ events }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = validateEventInput(await readJson(request));
    const event = await createEvent(input);
    return NextResponse.json({ event }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
