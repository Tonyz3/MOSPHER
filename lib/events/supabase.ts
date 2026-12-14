import { createClient } from '@supabase/supabase-js';
import { PublishingError } from '@/lib/publishing/errors';
import { supabasePublicClient, supabaseServerClient } from '@/lib/publishing/supabase';
import { supabaseServiceKey, supabaseUrl } from '@/lib/supabase/env';
import type {
  EventCreator,
  EventInput,
  EventState,
  EventTimelineEntry,
  EventTimelineInput,
  EventTimelineKind,
  EventVerification,
  PublishingEvent,
} from '@/lib/events/types';
import type { ArticleToken } from '@/lib/publishing/types';
import type { StoryCategory } from '@/lib/types';

/**
 * Supabase event adapter.
 *
 * Reads use the public client (RLS exposes events to everyone) or the
 * request-scoped creator client. Token metadata and links are written with the
 * service role, exactly like publication tokens, so a browser session cannot
 * forge on-chain facts. The migration lives in
 * `supabase/migrations/20261203120000_event_intelligence.sql`.
 */

const url = () => supabaseUrl();

const serviceRoleClient = () => {
  const serviceKey = supabaseServiceKey();
  if (!url() || !serviceKey) {
    throw new PublishingError(
      'CONFIGURATION',
      'Event token metadata could not be saved securely. Please try again later.',
    );
  }
  return createClient(url(), serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

/**
 * True when PostgREST cannot see the table at all (migration not applied), as
 * opposed to a permission or transient failure. Public event reads degrade to
 * the fixture record in that case so the homepage and newsroom keep rendering;
 * the real error is still logged so the missing migration is never hidden.
 */
const missingEventTable = (error: { code?: string; message?: string } | null) =>
  error?.code === '42P01' ||
  error?.code === 'PGRST205' ||
  /schema cache/i.test(error?.message ?? '');

const EVENT_SELECT = `
  id, slug, title, description, category, state, verification,
  opened_at, closed_at, created_at, updated_at, created_by, related_slugs,
  creator:profiles!events_created_by_fkey ( id, username, display_name ),
  event_assets ( assets ( symbol ) ),
  event_tokens (
    tokens ( mint_address, name, symbol, decimals, program, metadata_source, cluster, verified_at )
  ),
  event_timeline ( id, at, kind, title, note, publication_slug, created_at )
`;

type EventCreatorRow = {
  id: string;
  username: string;
  display_name: string;
};

type EventTokenRow = {
  mint_address: string;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  program: string | null;
  metadata_source: string | null;
  cluster: string | null;
  verified_at: string | null;
};

type EventTimelineRow = {
  id: string;
  at: string;
  kind: string;
  title: string;
  note: string | null;
  publication_slug: string | null;
  created_at: string;
};

type EventRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  state: string;
  verification: string;
  opened_at: string;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string;
  related_slugs: string[] | null;
  creator: EventCreatorRow | null;
  event_assets: { assets: { symbol: string } | null }[] | null;
  event_tokens: { tokens: EventTokenRow | null }[] | null;
  event_timeline: EventTimelineRow[] | null;
};

const creatorFromRow = (row: EventRow): EventCreator =>
  row.creator
    ? {
        id: row.creator.id,
        displayName: row.creator.display_name,
        username: row.creator.username,
      }
    : {
        id: row.created_by,
        displayName: 'Unknown contributor',
        username: 'unknown',
      };

const stateFromRow = (value: string): EventState =>
  value === 'completed' ? 'completed' : 'ongoing';

const verificationFromRow = (value: string): EventVerification => {
  switch (value) {
    case 'verified':
    case 'disputed':
    case 'corrected':
    case 'under_review':
      return value;
    default:
      return 'unverified';
  }
};

const kindFromRow = (value: string): EventTimelineKind => {
  switch (value) {
    case 'original':
    case 'follow_up':
    case 'correction':
      return value;
    default:
      return 'update';
  }
};

export const rowToEvent = (row: EventRow): PublishingEvent => {
  const assets = (row.event_assets ?? [])
    .map((entry) => entry.assets?.symbol)
    .filter((symbol): symbol is string => Boolean(symbol));

  const tokens: ArticleToken[] = (row.event_tokens ?? [])
    .map((entry) => entry.tokens)
    .filter((token): token is EventTokenRow => Boolean(token?.mint_address))
    .map((token) => ({
      mint: token.mint_address,
      ...(token.symbol ? { symbol: token.symbol } : {}),
      ...(token.name ? { name: token.name } : {}),
      decimals: token.decimals ?? 0,
      program: token.program === 'token-2022' ? 'token-2022' : 'spl-token',
      metadataSource: token.metadata_source === 'metaplex' ? 'metaplex' : 'mint-only',
      cluster:
        token.cluster === 'mainnet-beta'
          ? 'mainnet-beta'
          : token.cluster === 'testnet'
            ? 'testnet'
            : 'devnet',
      verifiedAt: token.verified_at ?? row.created_at,
    }));

  const timeline: EventTimelineEntry[] = [...(row.event_timeline ?? [])]
    .sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime())
    .map((entry) => ({
      id: entry.id,
      at: entry.at,
      kind: kindFromRow(entry.kind),
      title: entry.title,
      note: entry.note ?? '',
      ...(entry.publication_slug ? { publicationSlug: entry.publication_slug } : {}),
      createdAt: entry.created_at,
    }));

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description ?? '',
    category: row.category as StoryCategory,
    state: stateFromRow(row.state),
    verification: verificationFromRow(row.verification),
    openedAt: row.opened_at,
    ...(row.closed_at ? { closedAt: row.closed_at } : {}),
    assets,
    tokens,
    relatedSlugs: row.related_slugs ?? [],
    timeline,
    creator: creatorFromRow(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    source: 'persisted',
  };
};

const eventAssetIds = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  symbols: string[],
) => {
  if (symbols.length === 0) return [];
  const { data, error } = await client
    .from('assets')
    .select('id, symbol')
    .in('symbol', symbols);
  if (error) throw new PublishingError('UPSTREAM', 'Could not resolve linked event assets.');

  const resolved = (data ?? []) as { id: string; symbol: string }[];
  const requested = new Set(symbols);
  const missing = [...requested].filter(
    (symbol) => !resolved.some((asset) => asset.symbol === symbol),
  );
  if (missing.length > 0) {
    throw new PublishingError(
      'CONFIGURATION',
      `These assets are not available to link: ${missing.join(', ')}.`,
    );
  }
  return resolved;
};

const syncEventAssets = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  eventId: string,
  symbols: string[],
) => {
  const { error: deleteError } = await client
    .from('event_assets')
    .delete()
    .eq('event_id', eventId);
  if (deleteError) throw new PublishingError('UPSTREAM', 'Could not replace the event assets.');

  const assets = await eventAssetIds(client, symbols);
  if (assets.length === 0) return;
  const { error } = await client
    .from('event_assets')
    .insert(assets.map((asset) => ({ event_id: eventId, asset_id: asset.id })));
  if (error) throw new PublishingError('UPSTREAM', 'Could not link the event assets.');
};

const insertTimeline = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  eventId: string,
  userId: string,
  entries: EventTimelineInput[],
) => {
  if (entries.length === 0) return;
  const { error } = await client.from('event_timeline').insert(
    entries.map((entry) => ({
      event_id: eventId,
      at: entry.at,
      kind: entry.kind,
      title: entry.title,
      note: entry.note ?? '',
      publication_slug: entry.publicationSlug ?? null,
      created_by: userId,
    })),
  );
  if (error) throw new PublishingError('UPSTREAM', 'Could not save the event timeline.');
};

const selectEvent = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  filter: 'id' | 'slug',
  value: string,
) => {
  const { data, error } = await client
    .from('events')
    .select(EVENT_SELECT)
    .eq(filter, value)
    .maybeSingle<EventRow>();
  if (error) {
    console.error('Supabase event read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the event.');
  }
  return data ? rowToEvent(data) : null;
};

export const supabaseListEvents = async () => {
  const client = supabasePublicClient();
  const { data, error } = await client
    .from('events')
    .select(EVENT_SELECT)
    .order('updated_at', { ascending: false })
    .returns<EventRow[]>();
  if (error) {
    if (missingEventTable(error)) {
      console.error(
        'Supabase event table is not provisioned; serving fixture events only. Apply supabase/migrations/20261203120000_event_intelligence.sql.',
      );
      return [];
    }
    console.error('Supabase event list failed', error.message);
    throw new PublishingError(
      'UPSTREAM',
      'The event record could not be read. Please try again later.',
    );
  }
  return (data ?? []).map(rowToEvent);
};

export const supabaseGetEventBySlug = async (slug: string) => {
  const client = supabasePublicClient();
  const { data, error } = await client
    .from('events')
    .select(EVENT_SELECT)
    .eq('slug', slug)
    .maybeSingle<EventRow>();
  if (error) {
    if (missingEventTable(error)) {
      console.error(
        'Supabase event table is not provisioned; serving fixture events only. Apply supabase/migrations/20261203120000_event_intelligence.sql.',
      );
      return null;
    }
    console.error('Supabase public event read failed', error.message);
    throw new PublishingError(
      'UPSTREAM',
      'That event could not be read. Please try again later.',
    );
  }
  return data ? rowToEvent(data) : null;
};

export const supabaseListEventsForUser = async (userId: string) => {
  const client = await supabaseServerClient();
  const { data, error } = await client
    .from('events')
    .select(EVENT_SELECT)
    .eq('created_by', userId)
    .order('updated_at', { ascending: false })
    .returns<EventRow[]>();
  if (error) {
    console.error('Supabase event list failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not list your events.');
  }
  return (data ?? []).map(rowToEvent);
};

export const supabaseGetEvent = async (userId: string, eventId: string) => {
  const client = await supabaseServerClient();
  const event = await selectEvent(client, 'id', eventId);
  if (!event) throw new PublishingError('NOT_FOUND', 'That event no longer exists.');
  if (event.creator.id !== userId) {
    throw new PublishingError('FORBIDDEN', 'You can only edit events you created.');
  }
  return event;
};

const insertEvent = async (
  client: Awaited<ReturnType<typeof supabaseServerClient>>,
  userId: string,
  input: EventInput,
) => {
  const base = input.title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'event';

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data, error } = await client
      .from('events')
      .insert({
        created_by: userId,
        slug,
        title: input.title,
        description: input.description,
        summary: input.description,
        category: input.category,
        state: input.state,
        verification: input.verification,
        opened_at: input.openedAt,
        closed_at: input.state === 'completed' ? (input.closedAt ?? null) : null,
        related_slugs: input.relatedSlugs,
      })
      .select('id')
      .single<{ id: string }>();

    if (!error && data) return data.id;
    if (error?.code !== '23505') {
      console.error('Supabase event insert failed', error?.message);
      throw new PublishingError('UPSTREAM', 'Could not create the event.');
    }
  }
  throw new PublishingError('CONFLICT', 'Could not allocate a unique slug for that event title.');
};

export const supabaseCreateEvent = async (
  userId: string,
  _creator: EventCreator,
  input: EventInput,
) => {
  const client = await supabaseServerClient();
  if (input.verification === 'corrected' && !input.timeline.some((entry) => entry.kind === 'correction')) {
    throw new PublishingError(
      'VALIDATION',
      'Record a dated correction entry before marking an event corrected.',
      422,
      { verification: 'A correction timeline entry is required for the corrected state.' },
    );
  }
  const id = await insertEvent(client, userId, input);
  try {
    await syncEventAssets(client, id, input.assets);
    await insertTimeline(client, id, userId, input.timeline);
  } catch (error) {
    await client.from('events').delete().eq('id', id);
    throw error;
  }
  return supabaseGetEvent(userId, id);
};

export const supabaseUpdateEvent = async (
  userId: string,
  eventId: string,
  input: EventInput,
) => {
  const client = await supabaseServerClient();
  const current = await supabaseGetEvent(userId, eventId);
  if (
    input.verification === 'corrected' &&
    !current.timeline.some((entry) => entry.kind === 'correction')
  ) {
    throw new PublishingError(
      'VALIDATION',
      'Record a dated correction entry before marking an event corrected.',
      422,
      { verification: 'A correction timeline entry is required for the corrected state.' },
    );
  }

  const { error } = await client
    .from('events')
    .update({
      title: input.title,
      description: input.description,
      summary: input.description,
      category: input.category,
      state: input.state,
      verification: input.verification,
      opened_at: input.openedAt,
      closed_at: input.state === 'completed' ? (input.closedAt ?? null) : null,
      related_slugs: input.relatedSlugs,
      updated_at: new Date().toISOString(),
    })
    .eq('id', eventId)
    .eq('created_by', userId);

  if (error) {
    console.error('Supabase event update failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not save the event.');
  }
  await syncEventAssets(client, eventId, input.assets);
  return supabaseGetEvent(userId, eventId);
};

export const supabaseAppendEventTimeline = async (
  userId: string,
  eventId: string,
  input: EventTimelineInput,
) => {
  const client = await supabaseServerClient();
  await supabaseGetEvent(userId, eventId);
  const now = new Date().toISOString();
  const { error } = await client.from('event_timeline').insert({
    event_id: eventId,
    at: input.at,
    kind: input.kind,
    title: input.title,
    note: input.note ?? '',
    publication_slug: input.publicationSlug ?? null,
    created_by: userId,
  });
  if (error) {
    console.error('Supabase event timeline insert failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not append the timeline entry.');
  }
  const update: Record<string, unknown> = { updated_at: now };
  if (input.kind === 'correction') update.verification = 'corrected';
  const { error: updateError } = await client
    .from('events')
    .update(update)
    .eq('id', eventId)
    .eq('created_by', userId);
  if (updateError) {
    console.error('Supabase event timeline state update failed', updateError.message);
    throw new PublishingError('UPSTREAM', 'Appended the entry but could not update the event.');
  }
  return supabaseGetEvent(userId, eventId);
};

export const supabaseAttachEventToken = async (
  userId: string,
  eventId: string,
  token: ArticleToken,
) => {
  const current = await supabaseGetEvent(userId, eventId);
  if (current.tokens.length >= 8 && !current.tokens.some((entry) => entry.mint === token.mint)) {
    throw new PublishingError(
      'VALIDATION',
      'An event can carry at most eight SPL tokens.',
      422,
      { tokens: 'Remove a token before attaching another.' },
    );
  }
  const service = serviceRoleClient();

  const { data: tokenRow, error: tokenError } = await service
    .from('tokens')
    .upsert(
      {
        chain: 'solana',
        mint_address: token.mint,
        name: token.name ?? null,
        symbol: token.symbol ?? null,
        source: 'mospher-verified',
        decimals: token.decimals,
        program: token.program,
        metadata_source: token.metadataSource,
        cluster: token.cluster,
        verified_at: token.verifiedAt,
      },
      { onConflict: 'mint_address' },
    )
    .select('id')
    .single<{ id: string }>();
  if (tokenError || !tokenRow) {
    console.error('Supabase event token upsert failed', tokenError?.message);
    throw new PublishingError('UPSTREAM', 'Could not store the verified token metadata.');
  }

  const { error: linkError } = await service.from('event_tokens').upsert(
    {
      event_id: eventId,
      token_id: tokenRow.id,
      relationship: 'community-associated',
    },
    { onConflict: 'event_id,token_id' },
  );
  if (linkError) {
    console.error('Supabase event token link failed', linkError.message);
    throw new PublishingError('UPSTREAM', 'Could not link the token to the event.');
  }
  return supabaseGetEvent(userId, eventId);
};

export const supabaseDetachEventToken = async (
  userId: string,
  eventId: string,
  mint: string,
) => {
  await supabaseGetEvent(userId, eventId);
  const service = serviceRoleClient();
  const { data: tokenRow } = await service
    .from('tokens')
    .select('id')
    .eq('mint_address', mint)
    .maybeSingle<{ id: string }>();
  if (tokenRow) {
    const { error } = await service
      .from('event_tokens')
      .delete()
      .eq('event_id', eventId)
      .eq('token_id', tokenRow.id);
    if (error) {
      console.error('Supabase event token delete failed', error.message);
      throw new PublishingError('UPSTREAM', 'Could not remove the token link.');
    }
  }
  return supabaseGetEvent(userId, eventId);
};
