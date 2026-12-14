import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env';

/**
 * Refreshes the Supabase auth cookies on every non-asset request. When
 * Supabase is not configured, local file-backed sessions need no middleware.
 */
const assetPath = /^\/markets\/([^/]+)\/?$/;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Central origin check for state-changing API requests. Route handlers repeat
 * the check in `readJson`, but DELETE handlers do not read a body, so this is
 * the barrier that covers them too.
 */
const crossSiteMutation = (request: NextRequest) => {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return false;
  if (!request.nextUrl.pathname.startsWith('/api/')) return false;
  if (request.headers.get('sec-fetch-site') === 'cross-site') return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== (request.headers.get('host') ?? request.nextUrl.host);
  } catch {
    return true;
  }
};

export async function middleware(request: NextRequest) {
  if (crossSiteMutation(request)) {
    return NextResponse.json(
      { error: 'Cross-site requests are not accepted.', code: 'FORBIDDEN' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  // Canonical asset URLs are lowercase. Redirect any uppercase ticker before
  // rendering so the same asset never appears at two indexable URLs. This also
  // makes the behaviour identical on case-sensitive and case-insensitive hosts.
  const asset = assetPath.exec(request.nextUrl.pathname);
  if (asset) {
    const symbol = asset[1];
    const lower = symbol.toLowerCase();
    if (symbol !== lower) {
      const url = request.nextUrl.clone();
      url.pathname = `/markets/${lower}`;
      return NextResponse.redirect(url, 308);
    }
  }

  if (!isSupabaseConfigured()) return NextResponse.next();

  let response = NextResponse.next({ request });

  try {
    const supabase = createServerClient(supabaseUrl(), supabaseAnonKey(), {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    });
    await supabase.auth.getUser();
  } catch (error) {
    // Auth refresh is best-effort: a transient Supabase or network failure must
    // not turn every public page into a 500. Protected routes re-check the
    // session on the server before exposing private data.
    console.error(
      'Supabase auth refresh skipped:',
      error instanceof Error ? error.message : 'unknown error',
    );
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)',
  ],
};
