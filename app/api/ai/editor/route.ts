import { NextResponse } from 'next/server';
import { editorAssist } from '@/lib/ai/repository';
import { validateEditorInput } from '@/lib/ai/validation';
import { getEvents } from '@/lib/events/public';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const payload = (await readJson(request)) as Record<string, unknown> | null;
    const events = await getEvents();
    const input = validateEditorInput({
      ...(payload && typeof payload === 'object' ? payload : {}),
      events: events
        .slice(0, 50)
        .map((event) => ({ slug: event.slug, title: event.title, state: event.verification })),
    });
    return NextResponse.json(
      { suggestions: await editorAssist(input) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
