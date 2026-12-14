import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeLocalJson } from '@/lib/local-store-write';
import { PublishingError } from '@/lib/publishing/errors';
import type { EditorialPick } from '@/lib/discovery/types';

/**
 * Local editorial-pick store.
 *
 * A human curation record only. Picks never change verification, never publish
 * anything and never feed the algorithmic trending score. The file store is a
 * single-process development fallback used when Supabase is not configured.
 */

type LocalDatabase = {
  version: 1;
  picks: EditorialPick[];
};

const emptyDatabase = (): LocalDatabase => ({ version: 1, picks: [] });

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const dataFile = () => path.join(dataDirectory(), 'discovery.json');

let queue: Promise<unknown> = Promise.resolve();

const normalisePick = (value: unknown): EditorialPick | null => {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<EditorialPick>;
  if (typeof candidate.slug !== 'string' || !candidate.slug.trim()) return null;
  const now = new Date().toISOString();
  return {
    id: typeof candidate.id === 'string' && candidate.id ? candidate.id : randomUUID(),
    ...(typeof candidate.publicationId === 'string' && candidate.publicationId
      ? { publicationId: candidate.publicationId }
      : {}),
    slug: candidate.slug.trim().slice(0, 180),
    note: typeof candidate.note === 'string' ? candidate.note.trim().slice(0, 280) : '',
    position:
      typeof candidate.position === 'number' && Number.isFinite(candidate.position)
        ? Math.max(0, Math.min(999, Math.round(candidate.position)))
        : 0,
    active: candidate.active !== false,
    createdBy: typeof candidate.createdBy === 'string' ? candidate.createdBy : 'unknown',
    createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : now,
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : now,
  };
};

const normalise = (value: unknown): LocalDatabase => {
  if (!value || typeof value !== 'object') return emptyDatabase();
  const candidate = value as Partial<LocalDatabase>;
  return {
    version: 1,
    picks: Array.isArray(candidate.picks)
      ? candidate.picks.map(normalisePick).filter((pick): pick is EditorialPick => Boolean(pick))
      : [],
  };
};

const readDatabase = async (): Promise<LocalDatabase> => {
  try {
    return normalise(JSON.parse(await readFile(dataFile(), 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyDatabase();
    if (error instanceof SyntaxError) {
      throw new PublishingError(
        'UPSTREAM',
        'The preview discovery data could not be read. Reset the preview data or contact support.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalDatabase) => {
  await writeLocalJson(dataDirectory(), dataFile(), database);
};

const transact = async <T>(work: (database: LocalDatabase) => T): Promise<T> => {
  const run = async () => {
    const database = await readDatabase();
    const result = work(database);
    await writeDatabase(database);
    return result;
  };
  const next = queue.then(run, run);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

export const localListEditorialPicks = async (): Promise<EditorialPick[]> => {
  const database = await readDatabase();
  return [...database.picks].sort(
    (left, right) =>
      left.position - right.position ||
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );
};

export const localUpsertEditorialPick = async (pick: EditorialPick): Promise<EditorialPick> => {
  const normalised = normalisePick(pick);
  if (!normalised) {
    throw new PublishingError('VALIDATION', 'A pick needs a published story slug.');
  }
  return transact((database) => {
    const existing = database.picks.find((entry) => entry.slug === normalised.slug);
    if (existing) {
      existing.note = normalised.note;
      existing.position = normalised.position;
      existing.active = true;
      existing.updatedAt = normalised.updatedAt;
      if (normalised.publicationId) existing.publicationId = normalised.publicationId;
      return existing;
    }
    database.picks.push(normalised);
    return normalised;
  });
};

export const localRemoveEditorialPick = async (id: string): Promise<boolean> =>
  transact((database) => {
    const index = database.picks.findIndex((pick) => pick.id === id);
    if (index < 0) return false;
    database.picks.splice(index, 1);
    return true;
  });

export const localClearEditorialPicks = async () =>
  transact((database) => {
    database.picks = [];
    return true;
  });
