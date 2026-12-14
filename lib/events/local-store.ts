import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeLocalJson } from '@/lib/local-store-write';
import { PublishingError } from '@/lib/publishing/errors';
import { slugify } from '@/lib/publishing/validation';
import type {
  EventCreator,
  EventInput,
  EventTimelineEntry,
  EventTimelineInput,
  PublishingEvent,
} from '@/lib/events/types';
import type { ArticleToken } from '@/lib/publishing/types';

/**
 * Local development fallback for events.
 *
 * Events live beside the publishing store in `<MOSPHER_DATA_DIR>/events.json`
 * (default `.data/events.json`). This keeps the event timeline append-only and
 * independent of the article document while still surviving a restart. It is
 * not a production database; Supabase is used automatically once configured.
 */

type LocalEvent = Omit<PublishingEvent, 'source'>;

type LocalEventDatabase = {
  version: 1;
  events: LocalEvent[];
};

const emptyDatabase = (): LocalEventDatabase => ({ version: 1, events: [] });

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const dataFile = () => path.join(dataDirectory(), 'events.json');

let queue: Promise<unknown> = Promise.resolve();

const normalise = (value: unknown): LocalEventDatabase => {
  if (!value || typeof value !== 'object') return emptyDatabase();
  const candidate = value as Partial<LocalEventDatabase>;
  return {
    version: 1,
    events: Array.isArray(candidate.events) ? candidate.events : [],
  };
};

const readDatabase = async (): Promise<LocalEventDatabase> => {
  try {
    const raw = await readFile(dataFile(), 'utf8');
    return normalise(JSON.parse(raw));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyDatabase();
    if (error instanceof SyntaxError) {
      throw new PublishingError(
        'UPSTREAM',
        'The preview event data could not be read. Reset the preview data or contact support.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalEventDatabase) => {
  await writeLocalJson(dataDirectory(), dataFile(), database);
};

const transact = <T>(
  work: (database: LocalEventDatabase) => Promise<{ result: T; commit?: boolean }>,
): Promise<T> => {
  const run = async () => {
    const database = await readDatabase();
    const { result, commit } = await work(database);
    if (commit) await writeDatabase(database);
    return result;
  };
  const next = queue.then(run, run);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const uniqueSlug = (database: LocalEventDatabase, title: string, exceptId?: string) => {
  const base = slugify(title) || 'event';
  let candidate = base;
  let suffix = 2;
  while (
    database.events.some((event) => event.slug === candidate && event.id !== exceptId)
  ) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
};

const byUpdatedDesc = (left: LocalEvent, right: LocalEvent) =>
  new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();

const sortTimeline = (entries: EventTimelineEntry[]) =>
  [...entries].sort((left, right) => new Date(right.at).getTime() - new Date(left.at).getTime());

const buildTimeline = (entries: EventTimelineInput[], now: string): EventTimelineEntry[] =>
  sortTimeline(
    entries.map((entry) => ({
      id: randomUUID(),
      at: entry.at,
      kind: entry.kind,
      title: entry.title,
      note: entry.note ?? '',
      ...(entry.publicationSlug ? { publicationSlug: entry.publicationSlug } : {}),
      createdAt: now,
    })),
  );

const findOwned = (
  database: LocalEventDatabase,
  eventId: string,
  userId: string,
): LocalEvent => {
  const event = database.events.find((entry) => entry.id === eventId);
  if (!event) throw new PublishingError('NOT_FOUND', 'That event no longer exists.');
  if (event.creator.id !== userId) {
    throw new PublishingError('FORBIDDEN', 'You can only edit events you created.');
  }
  return event;
};

const assertCorrectionRecorded = (event: LocalEvent, input: EventInput) => {
  if (input.verification !== 'corrected') return;
  const hasCorrection = event.timeline.some((entry) => entry.kind === 'correction');
  if (!hasCorrection) {
    throw new PublishingError(
      'VALIDATION',
      'Record a dated correction entry before marking an event corrected.',
      422,
      { verification: 'A correction timeline entry is required for the corrected state.' },
    );
  }
};

export const localListEvents = async () =>
  transact(async (database) => {
    const events = [...database.events].sort(byUpdatedDesc);
    return { result: events };
  });

export const localGetEventBySlug = async (slug: string) =>
  transact(async (database) => {
    const event = database.events.find((entry) => entry.slug === slug);
    return { result: event ?? null };
  });

export const localListEventsForUser = async (userId: string) =>
  transact(async (database) => {
    const events = database.events
      .filter((event) => event.creator.id === userId)
      .sort(byUpdatedDesc);
    return { result: events };
  });

export const localGetEvent = async (userId: string, eventId: string) =>
  transact(async (database) => {
    const event = findOwned(database, eventId, userId);
    return { result: event };
  });

export const localCreateEvent = async (
  userId: string,
  creator: EventCreator,
  input: EventInput,
) =>
  transact(async (database) => {
    const now = new Date().toISOString();
    const timeline = buildTimeline(input.timeline, now);
    if (input.verification === 'corrected' && !timeline.some((entry) => entry.kind === 'correction')) {
      throw new PublishingError(
        'VALIDATION',
        'Record a dated correction entry before marking an event corrected.',
        422,
        { verification: 'A correction timeline entry is required for the corrected state.' },
      );
    }

    const event: LocalEvent = {
      id: randomUUID(),
      slug: uniqueSlug(database, input.title),
      title: input.title,
      description: input.description,
      category: input.category,
      state: input.state,
      verification: input.verification,
      openedAt: input.openedAt,
      ...(input.state === 'completed' && input.closedAt ? { closedAt: input.closedAt } : {}),
      assets: input.assets,
      tokens: [],
      relatedSlugs: input.relatedSlugs,
      timeline,
      creator: { id: userId, displayName: creator.displayName, username: creator.username },
      createdAt: now,
      updatedAt: now,
    };
    database.events.push(event);
    return { result: event, commit: true };
  });

export const localUpdateEvent = async (
  userId: string,
  eventId: string,
  input: EventInput,
) =>
  transact(async (database) => {
    const event = findOwned(database, eventId, userId);
    assertCorrectionRecorded(event, input);

    event.title = input.title;
    event.description = input.description;
    event.category = input.category;
    event.state = input.state;
    event.verification = input.verification;
    event.openedAt = input.openedAt;
    event.assets = input.assets;
    event.relatedSlugs = input.relatedSlugs;
    if (input.state === 'completed' && input.closedAt) {
      event.closedAt = input.closedAt;
    } else {
      delete event.closedAt;
    }
    event.updatedAt = new Date().toISOString();
    return { result: event, commit: true };
  });

export const localAppendEventTimeline = async (
  userId: string,
  eventId: string,
  input: EventTimelineInput,
) =>
  transact(async (database) => {
    const event = findOwned(database, eventId, userId);
    const now = new Date().toISOString();
    const entry: EventTimelineEntry = {
      id: randomUUID(),
      at: input.at,
      kind: input.kind,
      title: input.title,
      note: input.note ?? '',
      ...(input.publicationSlug ? { publicationSlug: input.publicationSlug } : {}),
      createdAt: now,
    };
    event.timeline = sortTimeline([...event.timeline, entry]);
    if (input.kind === 'correction') event.verification = 'corrected';
    event.updatedAt = now;
    return { result: event, commit: true };
  });

export const localAttachEventToken = async (
  userId: string,
  eventId: string,
  token: ArticleToken,
) =>
  transact(async (database) => {
    const event = findOwned(database, eventId, userId);
    event.tokens = event.tokens ?? [];
    if (event.tokens.length >= 8 && !event.tokens.some((entry) => entry.mint === token.mint)) {
      throw new PublishingError(
        'VALIDATION',
        'An event can carry at most eight SPL tokens.',
        422,
        { tokens: 'Remove a token before attaching another.' },
      );
    }
    if (!event.tokens.some((entry) => entry.mint === token.mint)) {
      event.tokens.push(token);
      event.updatedAt = new Date().toISOString();
    }
    return { result: event, commit: true };
  });

export const localDetachEventToken = async (
  userId: string,
  eventId: string,
  mint: string,
) =>
  transact(async (database) => {
    const event = findOwned(database, eventId, userId);
    const before = event.tokens?.length ?? 0;
    event.tokens = (event.tokens ?? []).filter((entry) => entry.mint !== mint);
    if (event.tokens.length !== before) event.updatedAt = new Date().toISOString();
    return { result: event, commit: event.tokens.length !== before };
  });
