import { NextResponse } from 'next/server';
import { errorResponse } from '@/lib/publishing/http';
import { discoverTokenMarkets } from '@/lib/solana/dex';
import { resolveMint } from '@/lib/solana/mint';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Resolve a mint against the configured cluster and discover its public DEX
 * markets. The mint facts come from the chain; the client cannot supply a name,
 * symbol or decimals.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ mint: string }> },
) {
  try {
    const { mint } = await params;
    const token = await resolveMint(decodeURIComponent(mint));
    const markets = await discoverTokenMarkets(token.mint);
    return NextResponse.json(
      { token, markets },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
