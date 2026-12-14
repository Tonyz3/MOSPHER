import { NextResponse } from 'next/server';
import { searchPublic } from '@/lib/discovery/data';
import { callerKey, takeToken } from '@/lib/discovery/rate-limit';
import { parseSearchRequest } from '@/lib/discovery/request';
import { MAX_QUERY_LENGTH } from '@/lib/discovery/search';

export const runtime = 'nodejs';

/**
 * Public search API.
 *
 * The corpus is built server-side from published records only, so a draft can
 * never leak through a query. Inputs are length-limited and stripped of control
 * characters, result pages are bounded, and the endpoint is read-only.
 */
export async function GET(request: Request) {
  const rate = takeToken(callerKey(request), 90, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many search requests. Try again in a moment.', code: 'RATE_LIMITED' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))),
        },
      },
    );
  }

  const url = new URL(request.url);
  const parsed = parseSearchRequest(url.searchParams);
  if (parsed.error) {
    return NextResponse.json(
      { error: parsed.error, code: 'VALIDATION' },
      { status: 422, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const started = Date.now();
  const result = await searchPublic(parsed.request);

  return NextResponse.json(
    {
      ...result,
      meta: {
        tookMs: Date.now() - started,
        maxQueryLength: MAX_QUERY_LENGTH,
      },
    },
    {
      headers: {
        // Query strings are public by design (shareable search URLs). Cache them
        // briefly at the edge but never store them on the client as private data.
        'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=45',
        'X-Search-Results': String(result.total),
        'X-RateLimit-Remaining': String(rate.remaining),
      },
    },
  );
}
