import { NextResponse } from 'next/server';
import { aiUsageSummary } from '@/lib/ai/repository';
import { errorResponse, noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function GET() {
  try {
    return NextResponse.json({ usage: await aiUsageSummary() }, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
