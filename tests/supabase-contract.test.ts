import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { rowToEvent } from '@/lib/events/supabase';

const migrationPath = path.join(
  process.cwd(),
  'supabase',
  'migrations',
  '20261203120000_event_intelligence.sql',
);
const schemaPath = path.join(process.cwd(), 'supabase', 'schema.sql');
const publishingPath = path.join(
  process.cwd(),
  'supabase',
  'migrations',
  '20261202090000_publishing_system.sql',
);
const solanaPath = path.join(
  process.cwd(),
  'supabase',
  'migrations',
  '20261203090000_solana_integration.sql',
);
const creatorStudioPath = path.join(
  process.cwd(),
  'supabase',
  'migrations',
  '20261203150000_creator_studio.sql',
);

test('Supabase event rows map to the public event shape', () => {
  const event = rowToEvent({
    id: 'event-1',
    slug: 'validator-economics',
    title: 'Validator economics after the upgrade',
    description: 'A dated record of the upgrade.',
    category: 'Solana',
    state: 'completed',
    verification: 'corrected',
    opened_at: '2026-12-01T09:00:00.000Z',
    closed_at: '2026-12-03T09:00:00.000Z',
    created_at: '2026-12-01T09:00:00.000Z',
    updated_at: '2026-12-03T12:00:00.000Z',
    created_by: 'user-1',
    related_slugs: ['validator-story'],
    creator: { id: 'user-1', username: 'desk', display_name: 'The desk' },
    event_assets: [{ assets: { symbol: 'SOL' } }, { assets: null }],
    event_tokens: [
      {
        tokens: {
          mint_address: 'mint-1',
          name: 'Token',
          symbol: 'TKN',
          decimals: 6,
          program: 'token-2022',
          metadata_source: 'metaplex',
          cluster: 'mainnet-beta',
          verified_at: '2026-12-02T09:00:00.000Z',
        },
      },
      { tokens: null },
    ],
    event_timeline: [
      {
        id: 'entry-1',
        at: '2026-12-01T09:00:00.000Z',
        kind: 'original',
        title: 'Event opened',
        note: null,
        publication_slug: null,
        created_at: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 'entry-2',
        at: '2026-12-03T12:00:00.000Z',
        kind: 'correction',
        title: 'Opening time corrected',
        note: 'The event opened at 10:00 UTC.',
        publication_slug: 'validator-story',
        created_at: '2026-12-03T12:00:00.000Z',
      },
    ],
  });

  assert.equal(event.state, 'completed');
  assert.equal(event.verification, 'corrected');
  assert.equal(event.closedAt, '2026-12-03T09:00:00.000Z');
  assert.deepEqual(event.assets, ['SOL']);
  assert.equal(event.tokens.length, 1);
  assert.equal(event.tokens[0]?.mint, 'mint-1');
  assert.equal(event.tokens[0]?.program, 'token-2022');
  assert.equal(event.tokens[0]?.cluster, 'mainnet-beta');
  assert.equal(event.timeline.length, 2);
  // The adapter presents the newest dated entry first.
  assert.equal(event.timeline[0]?.id, 'entry-2');
  assert.equal(event.timeline[0]?.publicationSlug, 'validator-story');
  assert.deepEqual(event.relatedSlugs, ['validator-story']);
  assert.equal(event.creator.displayName, 'The desk');
  assert.equal(event.source, 'persisted');
});

test('Supabase event rows fall back safely when optional relations are absent', () => {
  const event = rowToEvent({
    id: 'event-2',
    slug: 'orphaned-event',
    title: 'An event whose creator profile was removed',
    description: 'Still readable.',
    category: 'Markets',
    state: 'paused',
    verification: 'invented',
    opened_at: '2026-12-01T09:00:00.000Z',
    closed_at: null,
    created_at: '2026-12-01T09:00:00.000Z',
    updated_at: '2026-12-01T09:00:00.000Z',
    created_by: 'deleted-user',
    related_slugs: null,
    creator: null,
    event_assets: null,
    event_tokens: null,
    event_timeline: null,
  });

  assert.equal(event.state, 'ongoing');
  assert.equal(event.verification, 'unverified');
  assert.deepEqual(event.assets, []);
  assert.deepEqual(event.tokens, []);
  assert.deepEqual(event.relatedSlugs, []);
  assert.deepEqual(event.timeline, []);
  assert.equal(event.creator.id, 'deleted-user');
  assert.equal(event.creator.displayName, 'Unknown contributor');
  assert.equal(event.closedAt, undefined);
});

test('event migration and consolidated schema enforce public reads and creator-only writes', async () => {
  const [migration, schema] = await Promise.all([
    readFile(migrationPath, 'utf8'),
    readFile(schemaPath, 'utf8'),
  ]);

  for (const source of [migration, schema]) {
    assert.match(source, /create table (if not exists )?public\.events/);
    assert.match(source, /create table (if not exists )?public\.event_timeline/);
    assert.match(source, /create table (if not exists )?public\.event_assets/);
    assert.match(source, /create table (if not exists )?public\.event_tokens/);
    assert.match(source, /related_slugs text\[\] not null default '\{\}'/);
    assert.match(source, /alter table public\.events enable row level security/);
    assert.match(source, /alter table public\.event_timeline enable row level security/);
    assert.match(source, /alter table public\.event_assets enable row level security/);
    assert.match(source, /alter table public\.event_tokens enable row level security/);
    assert.match(source, /create policy "events are readable"/);
    assert.match(source, /create policy "creators create their own events"/);
    assert.match(source, /create policy "creators update their own events"/);
    assert.match(source, /create policy "creators append to their event timeline"/);
    assert.match(source, /on public\.event_timeline for insert/);
    assert.match(source, /on public\.event_tokens for select/);
    assert.match(source, /created_by = auth\.uid\(\)/);
  }

  assert.match(migration, /create unique index if not exists events_slug_key/);
  assert.match(migration, /event_id uuid not null references public\.events\(id\) on delete cascade/);
  assert.match(migration, /event_id uuid references public\.events\(id\) on delete cascade/);
  assert.match(migration, /asset_id uuid references public\.assets\(id\) on delete cascade/);
  assert.match(migration, /token_id uuid references public\.tokens\(id\) on delete cascade/);

  // The adapter's `profiles!events_created_by_fkey` embed depends on this name.
  assert.match(migration, /constraint events_created_by_fkey/);
  assert.match(schema, /constraint events_created_by_fkey/);

  const adapter = await readFile(
    path.join(process.cwd(), 'lib', 'events', 'supabase.ts'),
    'utf8',
  );
  assert.match(adapter, /profiles!events_created_by_fkey/);

  // The timeline is append-only and event token links are service-role only.
  assert.doesNotMatch(migration, /on public\.event_timeline for update/);
  assert.doesNotMatch(migration, /on public\.event_timeline for delete/);
  assert.doesNotMatch(migration, /on public\.event_tokens for insert/);
  assert.doesNotMatch(migration, /on public\.event_tokens for update/);
  assert.doesNotMatch(migration, /on public\.event_tokens for delete/);
  assert.doesNotMatch(migration, /on public\.event_tokens for all/);
});

test('publishing and Solana migrations provide the event and payment contracts', async () => {
  const [publishing, solana] = await Promise.all([
    readFile(publishingPath, 'utf8'),
    readFile(solanaPath, 'utf8'),
  ]);

  assert.match(publishing, /create type public\.event_status as enum/);
  assert.match(publishing, /event_slug text/);
  assert.match(publishing, /create unique index if not exists assets_symbol_key/);

  assert.match(solana, /reference text not null unique/);
  assert.match(solana, /signature text unique/);
  assert.match(solana, /intent_id uuid not null unique/);
  assert.match(solana, /signature text not null unique/);
  assert.match(solana, /alter table public\.publication_payment_intents enable row level security/);
  assert.match(solana, /alter table public\.publication_payments enable row level security/);
  // Service-role-only payment tables must not expose browser policies.
  assert.doesNotMatch(solana, /create policy .* on public\.publication_payment_intents/);
  assert.doesNotMatch(solana, /create policy .* on public\.publication_payments/);
});

test('creator studio migration and schema add review, revision and view contracts', async () => {
  const [migration, schema] = await Promise.all([
    readFile(creatorStudioPath, 'utf8'),
    readFile(schemaPath, 'utf8'),
  ]);

  for (const source of [migration, schema]) {
    assert.match(source, /publication_revisions/);
    assert.match(source, /publication_reviews/);
    assert.match(source, /publication_views/);
    assert.match(source, /publication_type text not null default 'news_report'/);
    assert.match(source, /tags text\[\] not null default '\{\}'/);
    assert.match(source, /submitted_at timestamptz/);
    assert.match(source, /reviewed_by uuid/);
    assert.match(source, /alter table public\.publication_revisions enable row level security/);
    assert.match(source, /alter table public\.publication_reviews enable row level security/);
    assert.match(source, /alter table public\.publication_views enable row level security/);
    assert.match(source, /publication_views_daily_key/);
    assert.match(source, /publication_id, visitor_hash, view_date/);
    // View rows are written only by the service role: no browser insert policy.
    assert.doesNotMatch(source, /on public\.publication_views for insert/);
    // Decisions are append-only: no update or delete policy.
    assert.doesNotMatch(source, /on public\.publication_reviews for update/);
    assert.doesNotMatch(source, /on public\.publication_reviews for delete/);
  }

  assert.match(migration, /alter type public\.publication_status add value if not exists 'rejected'/);
  assert.match(migration, /alter type public\.publication_status add value if not exists 'archived'/);
  assert.match(migration, /profiles_username_lower_key/);
  assert.match(migration, /on public\.profiles \(lower\(username\)\)/);
  assert.match(migration, /publications_submitted_idx/);
  assert.match(migration, /using gin \(tags\)/);
  assert.match(schema, /'draft', 'pending_review', 'published', 'rejected', 'archived', 'removed'/);

  // Self-review is enforced in both adapters, not left to the UI.
  const [localStore, supabase] = await Promise.all([
    readFile(path.join(process.cwd(), 'lib', 'publishing', 'local-store.ts'), 'utf8'),
    readFile(path.join(process.cwd(), 'lib', 'publishing', 'supabase.ts'), 'utf8'),
  ]);
  assert.match(localStore, /cannot review their own publication/i);
  assert.match(supabase, /own publication/i);
});
