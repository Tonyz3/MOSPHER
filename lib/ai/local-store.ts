import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeLocalJson } from '@/lib/local-store-write';
import { PublishingError } from '@/lib/publishing/errors';
import type {
  AiAnalysisRecord,
  AiTask,
  AiUsageRecord,
  ResearchSession,
} from '@/lib/ai/types';

/**
 * Local AI research store.
 *
 * Development fallback only, used when Supabase is not configured. Production
 * writes go through the service-role Supabase adapter and the migration in
 * `supabase/migrations`. Nothing here is written to the browser.
 */

type ResearchPublicationLink = {
  researchSessionId: string;
  publicationId: string;
  createdBy: string;
  createdAt: string;
};

type LocalAiDatabase = {
  version: 1;
  sessions: ResearchSession[];
  analyses: AiAnalysisRecord[];
  usage: AiUsageRecord[];
  links: ResearchPublicationLink[];
};

const emptyDatabase = (): LocalAiDatabase => ({
  version: 1,
  sessions: [],
  analyses: [],
  usage: [],
  links: [],
});

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const dataFile = () => path.join(dataDirectory(), 'ai-research.json');

let queue: Promise<unknown> = Promise.resolve();

const normalise = (value: unknown): LocalAiDatabase => {
  const raw = (value ?? {}) as Partial<LocalAiDatabase>;
  return {
    version: 1,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    analyses: Array.isArray(raw.analyses) ? raw.analyses : [],
    usage: Array.isArray(raw.usage) ? raw.usage : [],
    links: Array.isArray(raw.links) ? raw.links : [],
  };
};

const readDatabase = async (): Promise<LocalAiDatabase> => {
  try {
    return normalise(JSON.parse(await readFile(dataFile(), 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyDatabase();
    if (error instanceof SyntaxError) {
      throw new PublishingError(
        'UPSTREAM',
        'The preview research data could not be read. Reset the preview data or contact support.',
      );
    }
    throw error;
  }
};

const writeDatabase = async (database: LocalAiDatabase) => {
  await writeLocalJson(dataDirectory(), dataFile(), database);
};

const transact = <T>(
  work: (database: LocalAiDatabase) => Promise<{ result: T; commit?: boolean }>,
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

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const localCreateResearchSession = async (
  session: ResearchSession,
): Promise<ResearchSession> =>
  transact(async (database) => {
    database.sessions.push(session);
    return { result: clone(session), commit: true };
  });

export const localListResearchSessions = async (
  userId: string,
  options: { savedOnly?: boolean } = {},
): Promise<ResearchSession[]> =>
  transact(async (database) => ({
    result: clone(
      database.sessions
        .filter((session) => session.ownerId === userId)
        .filter((session) => (options.savedOnly ? session.saved : true))
        .sort(
          (left, right) =>
            new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
        ),
    ),
  }));

export const localGetResearchSession = async (
  userId: string,
  sessionId: string,
): Promise<ResearchSession> =>
  transact(async (database) => {
    const session = database.sessions.find(
      (entry) => entry.id === sessionId && entry.ownerId === userId,
    );
    if (!session) throw new PublishingError('NOT_FOUND', 'That research session was not found.');
    return { result: clone(session) };
  });

export const localUpdateResearchSession = async (
  userId: string,
  sessionId: string,
  patch: Partial<Pick<ResearchSession, 'title' | 'saved' | 'publicationId'>>,
): Promise<ResearchSession> =>
  transact(async (database) => {
    const session = database.sessions.find(
      (entry) => entry.id === sessionId && entry.ownerId === userId,
    );
    if (!session) throw new PublishingError('NOT_FOUND', 'That research session was not found.');
    Object.assign(session, patch, { updatedAt: new Date().toISOString() });
    return { result: clone(session), commit: true };
  });

export const localDeleteResearchSession = async (userId: string, sessionId: string) =>
  transact(async (database) => {
    const index = database.sessions.findIndex(
      (entry) => entry.id === sessionId && entry.ownerId === userId,
    );
    if (index < 0) throw new PublishingError('NOT_FOUND', 'That research session was not found.');
    database.sessions.splice(index, 1);
    database.links = database.links.filter((link) => link.researchSessionId !== sessionId);
    return { result: { deleted: true }, commit: true };
  });

export const localCreateResearchPublicationLink = async (
  link: ResearchPublicationLink,
): Promise<ResearchPublicationLink> =>
  transact(async (database) => {
    database.links.push(link);
    const session = database.sessions.find((entry) => entry.id === link.researchSessionId);
    if (session) {
      session.publicationId = link.publicationId;
      session.updatedAt = link.createdAt;
    }
    return { result: clone(link), commit: true };
  });

export const localListResearchLinks = async (
  sessionId: string,
): Promise<ResearchPublicationLink[]> =>
  transact(async (database) => ({
    result: clone(database.links.filter((link) => link.researchSessionId === sessionId)),
  }));

export const localSaveAnalysis = async (
  record: AiAnalysisRecord,
): Promise<AiAnalysisRecord> =>
  transact(async (database) => {
    database.analyses.push(record);
    if (database.analyses.length > 2_000) {
      database.analyses = database.analyses.slice(-2_000);
    }
    return { result: clone(record), commit: true };
  });

export const localFindCachedAnalysis = async (
  userId: string,
  kind: AiTask,
  inputHash: string,
  since: string,
): Promise<AiAnalysisRecord | null> =>
  transact(async (database) => {
    const record = [...database.analyses]
      .reverse()
      .find(
        (entry) =>
          entry.ownerId === userId &&
          entry.kind === kind &&
          entry.inputHash === inputHash &&
          new Date(entry.createdAt).getTime() >= new Date(since).getTime(),
      );
    return { result: record ? clone(record) : null };
  });

export const localListAnalyses = async (
  userId: string,
  kind: AiTask,
  limit = 20,
): Promise<AiAnalysisRecord[]> =>
  transact(async (database) => ({
    result: clone(
      database.analyses
        .filter((entry) => entry.ownerId === userId && entry.kind === kind)
        .slice(-limit)
        .reverse(),
    ),
  }));

export const localRecordUsage = async (record: AiUsageRecord): Promise<AiUsageRecord> =>
  transact(async (database) => {
    database.usage.push(record);
    if (database.usage.length > 20_000) database.usage = database.usage.slice(-20_000);
    return { result: clone(record), commit: true };
  });

export const localListUsage = async (userId?: string): Promise<AiUsageRecord[]> =>
  transact(async (database) => ({
    result: clone(
      database.usage
        .filter((entry) => (userId ? entry.userId === userId : true))
        .sort(
          (left, right) =>
            new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
        ),
    ),
  }));

export const newAiRecordId = () => randomUUID();
