import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/publishing/http';
import { getPumpFunStatus, launchPumpFunToken } from '@/lib/solana/pumpfun';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json(getPumpFunStatus(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}

/** Always refuses. There is no unverified path that pretends a launch happened. */
export async function POST() {
  try {
    await launchPumpFunToken();
    return NextResponse.json({ error: 'unreachable' }, { status: 500 });
  } catch (error) {
    return errorResponse(error);
  }
}
