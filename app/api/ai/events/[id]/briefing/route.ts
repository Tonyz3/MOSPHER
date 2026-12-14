import { NextResponse } from 'next/server';
import { eventBriefing } from '@/lib/ai/repository';
import { errorResponse, noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return NextResponse.json(
      { briefing: await eventBriefing(id) },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
