import { NextResponse } from 'next/server';
import { errorResponse, noStore } from '@/lib/publishing/http';
import { searchSolanaTokens } from '@/lib/solana/search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Token discovery by name, symbol or mint. The response is server-verified:
 * each candidate mint is resolved against the configured cluster before it is
 * marked `verified`. A name or ticker match alone is never identity.
 */
export async function GET(request: Request) {
  try {
    const query = new URL(request.url).searchParams.get('q') ?? '';
    const result = await searchSolanaTokens(query);
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    return errorResponse(error);
  }
}
