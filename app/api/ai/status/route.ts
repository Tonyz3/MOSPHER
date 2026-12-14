import { NextResponse } from 'next/server';
import { aiOverviewStatus, currentAiUsage } from '@/lib/ai/repository';
import { errorResponse, noStore } from '@/lib/publishing/http';

export const runtime = 'nodejs';

export async function GET() {
  try {
    return NextResponse.json(
      { status: aiOverviewStatus(), usage: await currentAiUsage() },
      { headers: noStore },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
