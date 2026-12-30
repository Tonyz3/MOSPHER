#!/usr/bin/env node
/**
 * Read-only-first Supabase schema and RLS verification.
 *
 * Never prints a key. Requires the three standard server-side variables:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * It checks every table created by the seven migrations, the editorial-picks
 * column contract, anonymous access, and (when a profile exists) a full
 * insert -> update -> delete round-trip of one isolated probe row.
 *
 * Indexes, triggers and the exact policy list cannot be inspected through the
 * REST API; run supabase/checks/*.sql in the SQL editor for those.
 */

import { createClient } from '@supabase/supabase-js';

const TABLES = [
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
  'event_assets',
  'event_tokens',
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
];

const EDITORIAL_COLUMNS =
  'id, publication_id, slug, note, position, active, created_by, created_at, updated_at';

const TOKEN_COLUMNS =
  'id, creator_id, mint_address, coingecko_id, decimals, program, metadata_source, cluster, verified_at';

const PUBLIC_PROFILE_COLUMNS =
  'id, username, display_name, bio, avatar_url, role, created_at, expertise, location, website_url, twitter_url, telegram_url, other_url, verification, verified_at, featured, updated_at';

const firstSet = (...names) =>
  names.map((name) => process.env[name]?.trim()).find(Boolean) ?? '';

const url = firstSet('NEXT_PUBLIC_SUPABASE_URL');
const anonKey = firstSet('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
const serviceKey = firstSet('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');

const missing = [
  ...(url ? [] : ['NEXT_PUBLIC_SUPABASE_URL']),
  ...(anonKey ? [] : ['NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)']),
  ...(serviceKey ? [] : ['SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)']),
];
if (missing.length) {
  console.error(`Supabase verification blocked. Missing: ${missing.join(', ')}`);
  console.error('Set them in the shell or in .env.local. The npm script loads .env.local automatically.');
  console.error('Never commit the service-role key and never expose it to the browser.');
  process.exit(2);
}

/**
 * A HEAD request can return no error for a missing relation on some PostgREST /
 * supabase-js combinations, so every existence check below uses a bounded row
 * read. A missing table is always a failure, never a "refused" pass.
 */
const isMissingTable = (error) =>
  Boolean(
    error &&
      (error.code === '42P01' ||
        error.code === 'PGRST205' ||
        /schema cache/i.test(error.message ?? '')),
  );

const service = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const anon = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const results = [];
const add = (status, label, detail = '') => {
  results.push({ status, label, detail });
  const mark = status === 'pass' ? 'PASS' : status === 'skip' ? 'SKIP' : 'FAIL';
  console.log(`${mark}  ${label}${detail ? ` — ${detail}` : ''}`);
};
const record = (ok, label, detail = '') => add(ok ? 'pass' : 'fail', label, detail);
const skip = (label, detail = '') => add('skip', label, detail);

console.log(`Supabase host: ${new URL(url).host}`);
console.log('Checking the migrated table set...\n');

for (const table of TABLES) {
  const { error } = await service.from(table).select('*').limit(1);
  record(!error, `table ${table}`, error ? error.message : 'readable with service role');
}

const columns = await service.from('editorial_picks').select(EDITORIAL_COLUMNS).limit(1);
record(
  !columns.error,
  'editorial_picks column contract',
  columns.error ? columns.error.message : EDITORIAL_COLUMNS,
);

// Token attachment and DBC launch registration write creator and CoinGecko
// attribution; the complete contract is checked before routes depend on it.
const tokenColumns = await service.from('tokens').select(TOKEN_COLUMNS).limit(1);
record(
  !tokenColumns.error,
  'tokens creator and metadata column contract',
  tokenColumns.error ? tokenColumns.error.message : TOKEN_COLUMNS,
);

// Migration 20261214090000 keeps profiles public but hides the wallet columns.
const publicProfiles = await anon.from('profiles').select(PUBLIC_PROFILE_COLUMNS).limit(1);
record(
  !publicProfiles.error,
  'profiles public column contract',
  publicProfiles.error ? publicProfiles.error.message : PUBLIC_PROFILE_COLUMNS,
);

const anonWallet = await anon.from('profiles').select('wallet_address').limit(1);
record(
  Boolean(anonWallet.error),
  'profiles wallet hidden from anon',
  anonWallet.error ? `refused: ${anonWallet.error.message}` : 'wallet_address was readable',
);

const anonOwnWallet = await anon.rpc('own_wallet');
record(
  Boolean(anonOwnWallet.error),
  'own_wallet RPC denied to anon',
  anonOwnWallet.error ? `refused: ${anonOwnWallet.error.message}` : 'RPC answered anonymously',
);

// Anonymous browser key: no policy may grant reads or writes. A permission
// error is also a refusal, so either outcome proves RLS/grants are closed.
const anonRead = await anon.from('editorial_picks').select('id').limit(5);
if (isMissingTable(anonRead.error)) {
  record(false, 'RLS: anon cannot read editorial_picks', 'table is missing');
} else {
  record(
    Boolean(anonRead.error) || (anonRead.data ?? []).length === 0,
    'RLS: anon cannot read editorial_picks',
    anonRead.error ? `refused: ${anonRead.error.message}` : `${anonRead.data?.length ?? 0} rows visible`,
  );
}

const { data: profile } = await service
  .from('profiles')
  .select('id')
  .limit(1)
  .maybeSingle();

if (!profile?.id) {
  skip('RLS write probe', 'no profile row exists to satisfy created_by');
} else {
  const probeSlug = `__mospher_schema_probe_${Date.now()}__`;
  const anonInsert = await anon.from('editorial_picks').insert({
    slug: probeSlug,
    note: 'anonymous probe must be refused',
    position: 0,
    active: true,
    created_by: profile.id,
  });
  record(Boolean(anonInsert.error), 'RLS: anon cannot insert editorial_picks', anonInsert.error?.message ?? 'insert unexpectedly succeeded');

  let created = null;
  try {
    const inserted = await service
      .from('editorial_picks')
      .insert({
        slug: probeSlug,
        note: 'service-role probe',
        position: 999,
        active: true,
        created_by: profile.id,
      })
      .select('*')
      .single();
    if (inserted.error || !inserted.data) {
      record(false, 'service-role insert', inserted.error?.message ?? 'no row returned');
    } else {
      created = inserted.data;
      record(true, 'service-role insert', `id ${created.id}`);

      await new Promise((resolve) => setTimeout(resolve, 1100));
      const updated = await service
        .from('editorial_picks')
        .update({ note: 'service-role probe updated' })
        .eq('id', created.id)
        .select('*')
        .single();
      record(
        !updated.error &&
          updated.data?.note === 'service-role probe updated' &&
          new Date(updated.data.updated_at).getTime() >
            new Date(created.updated_at).getTime(),
        'updated_at trigger',
        updated.error?.message ?? `${created.updated_at} -> ${updated.data?.updated_at}`,
      );

      const anonAfterInsert = await anon
        .from('editorial_picks')
        .select('id')
        .eq('slug', probeSlug);
      if (isMissingTable(anonAfterInsert.error)) {
        record(false, 'RLS: anon still cannot read the probe row', 'table is missing');
      } else {
        record(
          Boolean(anonAfterInsert.error) || (anonAfterInsert.data ?? []).length === 0,
          'RLS: anon still cannot read the probe row',
          anonAfterInsert.error
            ? `refused: ${anonAfterInsert.error.message}`
            : `${anonAfterInsert.data?.length ?? 0} rows visible`,
        );
      }
    }
  } finally {
    const cleanup = await service.from('editorial_picks').delete().eq('slug', probeSlug);
    record(!cleanup.error, 'probe cleanup', cleanup.error?.message ?? 'deleted');
  }
}

const privateRead = await anon
  .from('ai_research_sessions')
  .select('id')
  .limit(5);
if (isMissingTable(privateRead.error)) {
  record(false, 'RLS: anon cannot read private AI research', 'table is missing');
} else {
  record(
    Boolean(privateRead.error) || (privateRead.data ?? []).length === 0,
    'RLS: anon cannot read private AI research',
    privateRead.error
      ? `refused: ${privateRead.error.message}`
      : `${privateRead.data?.length ?? 0} rows visible`,
  );
}

const passed = results.filter((entry) => entry.status === 'pass').length;
const failed = results.filter((entry) => entry.status === 'fail');
const skipped = results.filter((entry) => entry.status === 'skip');
console.log(
  `\n${passed} passed, ${skipped.length} skipped, ${failed.length} failed (${results.length} checks).`,
);
if (skipped.length) {
  console.log('Skipped checks remain unverified; they are not counted as passed.');
}
if (failed.length) {
  console.error(`\n${failed.length} check(s) failed. No keys were printed.`);
  process.exit(1);
}
if (skipped.length) {
  console.log('Supabase schema and basic RLS checks passed, with skipped checks noted above.');
} else {
  console.log('Supabase schema and basic RLS checks passed.');
}
