import { NextResponse } from 'next/server';
import { checkPaymentReadiness } from '@/lib/solana/readiness';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Read-only Solana readiness. Public by design: it exposes the cluster, the
 * public treasury address and the public USDC mint, never an RPC credential, a
 * secret key or a private key.
 */
export async function GET() {
  try {
    return NextResponse.json(await checkPaymentReadiness(), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Readiness check failed.',
        ready: false,
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
