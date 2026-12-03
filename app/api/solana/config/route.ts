import { NextResponse } from 'next/server';
import { publicSolanaConfig } from '@/lib/solana/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public capability surface only. No RPC credentials or keys. */
export async function GET() {
  return NextResponse.json(publicSolanaConfig(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
