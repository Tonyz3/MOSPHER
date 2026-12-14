/**
 * Central Supabase environment resolution.
 *
 * MOSPHER accepts both Supabase key generations:
 *   - Legacy JWT keys (`eyJ...`) supplied as NEXT_PUBLIC_SUPABASE_ANON_KEY and
 *     SUPABASE_SERVICE_ROLE_KEY.
 *   - New API keys (`sb_publishable_...` / `sb_secret_...`) supplied under the
 *     same names, or under the newer NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and
 *     SUPABASE_SECRET_KEY aliases.
 *
 * The documented names win when both are set, so existing deployments keep
 * working. Values are trimmed because a trailing newline in a hosting
 * dashboard is a common cause of "Invalid API key" failures.
 *
 * This module reads only environment variables and performs no I/O, so it is
 * safe to import from the edge middleware. `supabaseServiceKey` must only be
 * called from server-side code; it is never exposed through a NEXT_PUBLIC_
 * variable.
 */

const clean = (value: string | undefined) => (value ?? '').trim();

export const supabaseUrl = (): string => clean(process.env.NEXT_PUBLIC_SUPABASE_URL);

/** Public browser key: publishable or legacy anon JWT. */
export const supabaseAnonKey = (): string =>
  clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
  clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

/** Server-only secret: sb_secret_ key or legacy service-role JWT. */
export const supabaseServiceKey = (): string =>
  clean(process.env.SUPABASE_SERVICE_ROLE_KEY) || clean(process.env.SUPABASE_SECRET_KEY);

/** True when the public URL and a browser key are both present. */
export const isSupabaseConfigured = (): boolean => Boolean(supabaseUrl() && supabaseAnonKey());

/** True when the server-only secret is present alongside the project URL. */
export const hasSupabaseServiceRole = (): boolean =>
  Boolean(supabaseUrl() && supabaseServiceKey());

export type SupabaseKeyKind = 'publishable' | 'secret' | 'jwt' | 'unknown' | 'missing';

/** Identify a key generation without revealing any part of the value. */
export const supabaseKeyKind = (key: string): SupabaseKeyKind => {
  if (!key) return 'missing';
  if (key.startsWith('sb_publishable_')) return 'publishable';
  if (key.startsWith('sb_secret_')) return 'secret';
  if (key.startsWith('eyJ')) return 'jwt';
  return 'unknown';
};

const hostOf = (value: string): string | null => {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
};

/**
 * A safe, non-secret description for diagnostics and logs. Never returns a key
 * or the full URL.
 */
export const supabaseConfigSummary = () => ({
  configured: isSupabaseConfigured(),
  serviceRole: hasSupabaseServiceRole(),
  host: hostOf(supabaseUrl()),
  anonKeyKind: supabaseKeyKind(supabaseAnonKey()),
  serviceKeyKind: supabaseKeyKind(supabaseServiceKey()),
});
