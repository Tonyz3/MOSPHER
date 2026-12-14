import { NextResponse } from 'next/server';
import { convertResearchToDraft } from '@/lib/ai/repository';
import { asString } from '@/lib/ai/safety';
import { errorResponse, noStore, readJson } from '@/lib/publishing/http';
import { PublishingError } from '@/lib/publishing/errors';

export const runtime = 'nodejs';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const payload = await readJson(request);
    if (!payload || typeof payload !== 'object') {
      throw new PublishingError('VALIDATION', 'Send the draft options as a JSON object.');
    }
    const record = payload as Record<string, unknown>;
    const findingIndexes = Array.isArray(record.findingIndexes)
      ? record.findingIndexes
          .map((value) => Number(value))
          .filter((value) => Number.isInteger(value) && value >= 0)
          .slice(0, 12)
      : [];
    const title = asString(record.title, 160);
    return NextResponse.json(
      {
        article: await convertResearchToDraft(id, {
          ...(findingIndexes.length ? { findingIndexes } : {}),
          ...(title ? { title } : {}),
        }),
      },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
