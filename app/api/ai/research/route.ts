import { NextResponse } from 'next/server';
import { listResearch, runResearch } from '@/lib/ai/repository';
import { validateResearchInput } from '@/lib/ai/validation';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET() {
  try {
    const sessions = await listResearch();
    return NextResponse.json(
      {
        sessions: sessions.map((session) => ({
          id: session.id,
          title: session.title,
          question: session.question,
          topic: session.topic,
          asset: session.asset,
          depth: session.depth,
          status: session.status,
          saved: session.saved,
          publicationId: session.publicationId,
          mode: session.result.mode,
          provider: session.result.provider,
          findings: session.result.findings.length,
          sources: session.result.sources.length,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt,
        })),
      },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = validateResearchInput(await readJson(request));
    const session = await runResearch(input);
    return NextResponse.json({ session }, { status: 201, headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
