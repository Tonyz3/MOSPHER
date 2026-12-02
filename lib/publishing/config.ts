export const isSupabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/**
 * Supabase is the production backend. When its public URL and anon key are not
 * present, the studio falls back to a file-backed local store so the complete
 * workflow can still be exercised. The UI always states which backend is live.
 */
export const publishingBackend = (): 'supabase' | 'local' =>
  isSupabaseConfigured() ? 'supabase' : 'local';

export const LOCAL_SESSION_COOKIE = 'mospher_session';
export const SESSION_DAYS = 7;

export const backendLabel = (backend: 'supabase' | 'local') =>
  backend === 'supabase' ? 'Supabase' : 'Local development store';
