import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseConfigSummary, supabaseServiceKey, supabaseUrl } from '@/lib/supabase/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Non-secret configuration and schema diagnostics.
 *
 * This endpoint never returns a key, a JWT or a database URL. It exists so a
 * missing credential or an unapplied migration is reported explicitly instead
 * of the application appearing connected while every write silently fails.
 *
 * The table probe uses the server-only secret so an RLS-protected table is
 * still reported as present; only the boolean presence is returned, never rows
 * or counts.
 */

const REQUIRED_TABLES = [
  'profiles',
  'publications',
  'sources',
  'assets',
  'publication_assets',
  'corrections',
  'tokens',
  'publication_tokens',
  'payments',
  'publication_payment_intents',
  'publication_payments',
  'events',
  'event_timeline',
  'event_tokens',
  'event_assets',
  'publication_revisions',
  'publication_reviews',
  'publication_views',
  'monetisation_services',
  'sponsorship_campaigns',
  'payment_disputes',
  'monetisation_audit',
  'ai_research_sessions',
  'ai_research_sources',
  'ai_analyses',
  'ai_usage',
  'ai_research_publications',
  'editorial_picks',
] as const;

export async function GET() {
  const summary = supabaseConfigSummary();
  const missing: string[] = [];
  const present: string[] = [];

  const url = supabaseUrl();
  const key = supabaseServiceKey();

  if (url && key) {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    // Probe in parallel. A head request is deliberately avoided: some PostgREST
    // / supabase-js combinations return no error for a HEAD against a missing
    // relation, which would report a false "schema ready". A bounded row read
    // returns the real PGRST205/42P01 for an absent table.
    const results = await Promise.all(
      REQUIRED_TABLES.map(async (table) => {
        const { error } = await client.from(table).select('*').limit(1);
        return { table, error };
      }),
    );

    for (const { table, error } of results) {
      // 42P01 / PGRST205 mean the relation is absent from the schema. Any
      // other error (for example a permission or network error) is not treated
      // as proof the table is missing.
      const absent =
        error?.code === '42P01' ||
        error?.code === 'PGRST205' ||
        /schema cache/i.test(error?.message ?? '');
      if (absent) missing.push(table);
      else present.push(table);
    }
  }

  const schemaReady = Boolean(url && key) && missing.length === 0;
  const configured = summary.configured && summary.serviceRole;

  return NextResponse.json(
    {
      status: configured && schemaReady ? 'ok' : 'incomplete',
      supabase: summary,
      database: {
        probed: Boolean(url && key),
        schemaReady,
        presentCount: present.length,
        missingTables: missing,
      },
      // Explicit, actionable state rather than a false "connected" signal.
      notes: [
        ...(summary.configured ? [] : ['Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.']),
        ...(summary.serviceRole
          ? []
          : ['Set SUPABASE_SERVICE_ROLE_KEY for server-side reads and writes.']),
        ...(missing.length > 0
          ? ['Apply supabase/migrations in order with `npx supabase db push`. The listed tables are absent.']
          : []),
      ],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
