import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeLocalJson } from '@/lib/local-store-write';
import { trustProxyHeaders } from '@/lib/monetisation/rate-limit';
import { listMyEvents } from '@/lib/events/repository';
import { requireProfile } from '@/lib/publishing/auth';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import { localListArticles } from '@/lib/publishing/local-store';
import {
  supabaseDiscoveryViewTotals,
  supabaseListArticles,
  supabaseListPublicationViews,
  supabaseRecordPublicationView,
  supabaseServiceRoleAvailable,
} from '@/lib/publishing/supabase';
import type {
  Article,
  ArticleViewStats,
  CreatorAnalytics,
  CreatorDailyViews,
} from '@/lib/publishing/types';

/**
 * Privacy-conscious view tracking.
 *
 * Only a salted hash of (IP + user agent + UTC day) is stored. Raw addresses and
 * user agents never reach the database. One row per publication, reader hash and
 * UTC day means "views" are daily reading sessions and "unique readers" are
 * distinct hashes, which is the only distinction the data can honestly support.
 */

const BOT_PATTERN =
  /bot|crawl|spider|slurp|preview|headless|phantomjs|curl|wget|python-requests|go-http-client|axios|node-fetch|undici|facebookexternalhit|slack|discord|telegrambot/i;

type LocalView = {
  publicationId: string;
  slug: string;
  visitorHash: string;
  viewedAt: string;
  viewDate: string;
};

type LocalViews = {
  version: 1;
  views: LocalView[];
};

const dataDirectory = () =>
  process.env.MOSPHER_DATA_DIR
    ? path.resolve(process.env.MOSPHER_DATA_DIR)
    : path.join(process.cwd(), '.data');

const viewsFile = () => path.join(dataDirectory(), 'views.json');

let queue: Promise<unknown> = Promise.resolve();

const readViews = async (): Promise<LocalViews> => {
  try {
    const raw = await readFile(viewsFile(), 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalViews>;
    return {
      version: 1,
      views: Array.isArray(parsed.views)
        ? parsed.views.filter(
            (view): view is LocalView =>
              typeof view?.publicationId === 'string' &&
              typeof view?.visitorHash === 'string' &&
              typeof view?.viewDate === 'string',
          )
        : [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, views: [] };
    if (error instanceof SyntaxError) return { version: 1, views: [] };
    throw error;
  }
};

const writeViews = async (database: LocalViews) => {
  await writeLocalJson(dataDirectory(), viewsFile(), database);
};

const transact = async <T>(work: (database: LocalViews) => T): Promise<T> => {
  const run = async () => {
    const database = await readViews();
    const result = work(database);
    await writeViews(database);
    return result;
  };
  const next = queue.then(run, run);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const localRecordView = async (view: LocalView) =>
  transact((database) => {
    const duplicate = database.views.some(
      (entry) =>
        entry.publicationId === view.publicationId &&
        entry.visitorHash === view.visitorHash &&
        entry.viewDate === view.viewDate,
    );
    if (duplicate) return false;
    database.views.push(view);
    return true;
  });

const clientAddress = (request: Request) => {
  if (!trustProxyHeaders()) return 'unknown';
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown';
  return request.headers.get('x-real-ip') ?? 'unknown';
};

const viewSalt = () => process.env.MOSPHER_VIEW_SALT ?? 'mospher-development-view-salt';

export const recordPublicationView = async (
  article: { id: string; slug: string },
  request: Request,
) => {
  const userAgent = request.headers.get('user-agent') ?? '';
  if (!userAgent || BOT_PATTERN.test(userAgent)) {
    return { counted: false, reason: 'automated' as const };
  }

  const now = new Date();
  const viewDate = now.toISOString().slice(0, 10);
  const visitorHash = createHash('sha256')
    .update(`${viewSalt()}|${clientAddress(request)}|${userAgent}|${viewDate}`)
    .digest('hex');

  const view: LocalView = {
    publicationId: article.id,
    slug: article.slug,
    visitorHash,
    viewedAt: now.toISOString(),
    viewDate,
  };

  if (isSupabaseConfigured()) {
    if (!supabaseServiceRoleAvailable()) {
      return { counted: false, reason: 'unavailable' as const };
    }
    const stored = await supabaseRecordPublicationView({
      publicationId: view.publicationId,
      slug: view.slug,
      visitorHash: view.visitorHash,
      viewedAt: view.viewedAt,
      viewDate: view.viewDate,
    });
    return stored
      ? { counted: true, reason: 'recorded' as const }
      : { counted: false, reason: 'unavailable' as const };
  }

  const stored = await localRecordView(view);
  return stored
    ? { counted: true, reason: 'recorded' as const }
    : { counted: false, reason: 'duplicate' as const };
};

const dayKey = (date: Date) => date.toISOString().slice(0, 10);

const startOfUtcDay = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const buildDaily = (
  views: { viewedAt: string; visitorHash: string }[],
  days = 14,
): CreatorDailyViews[] => {
  const today = startOfUtcDay(new Date());
  const buckets = new Map<string, { views: number; readers: Set<string> }>();
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - index);
    buckets.set(dayKey(date), { views: 0, readers: new Set() });
  }
  for (const view of views) {
    const key = view.viewedAt.slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.views += 1;
    bucket.readers.add(view.visitorHash);
  }
  return [...buckets.entries()].map(([date, bucket]) => ({
    date,
    views: bucket.views,
    uniqueReaders: bucket.readers.size,
  }));
};

const buildFrequency = (articles: Article[], weeks = 8) => {  const today = startOfUtcDay(new Date());
  const start = new Date(today);
  start.setUTCDate(today.getUTCDate() - today.getUTCDay() - (weeks - 1) * 7);
  const buckets = new Map<string, number>();
  for (let index = 0; index < weeks; index += 1) {
    const week = new Date(start);
    week.setUTCDate(start.getUTCDate() + index * 7);
    buckets.set(dayKey(week), 0);
  }
  for (const article of articles) {
    if (article.status !== 'published') continue;
    const published = new Date(article.publishedAt ?? article.createdAt);
    const week = new Date(published);
    week.setUTCDate(published.getUTCDate() - published.getUTCDay());
    const key = dayKey(week);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()].map(([weekStart, count]) => ({ weekStart, count }));
};

export const getCreatorAnalytics = async (): Promise<CreatorAnalytics> => {
  const profile = await requireProfile();
  const articles = isSupabaseConfigured()
    ? await supabaseListArticles(profile.id)
    : await localListArticles(profile.id);
  const published = articles.filter((article) => article.status === 'published');
  const ids = published.map((article) => article.id);

  let views: { publication_id: string; visitor_hash: string; viewed_at: string }[] | null;
  let tracking: 'active' | 'unavailable' = 'active';

  if (isSupabaseConfigured()) {
    views = await supabaseListPublicationViews(ids);
    if (views === null || !supabaseServiceRoleAvailable()) tracking = 'unavailable';
  } else {
    const database = await readViews();
    views = database.views
      .filter((view) => ids.includes(view.publicationId))
      .map((view) => ({
        publication_id: view.publicationId,
        visitor_hash: view.visitorHash,
        viewed_at: view.viewedAt,
      }));
  }

  if (views === null) views = [];
  const byArticle = new Map<string, { views: number; readers: Set<string>; last?: string }>();
  for (const view of views) {
    const bucket = byArticle.get(view.publication_id) ?? { views: 0, readers: new Set<string>() };
    bucket.views += 1;
    bucket.readers.add(view.visitor_hash);
    if (!bucket.last || new Date(view.viewed_at) > new Date(bucket.last)) bucket.last = view.viewed_at;
    byArticle.set(view.publication_id, bucket);
  }

  const articleStats: ArticleViewStats[] = published
    .map((article) => {
      const bucket = byArticle.get(article.id);
      return {
        articleId: article.id,
        slug: article.slug,
        title: article.title,
        status: article.status,
        views: bucket?.views ?? 0,
        uniqueReaders: bucket?.readers.size ?? 0,
        ...(bucket?.last ? { lastViewedAt: bucket.last } : {}),
      };
    })
    .sort((left, right) => right.views - left.views);

  const categories = new Map<string, number>();
  for (const article of published) {
    categories.set(article.category, (categories.get(article.category) ?? 0) + 1);
  }

  const events = await listMyEvents();

  return {
    totalViews: views.length,
    uniqueReaders: new Set(views.map((view) => view.visitor_hash)).size,
    trackedArticles: articleStats.filter((article) => article.views > 0).length,
    daily: buildDaily(
      views.map((view) => ({
        viewedAt: view.viewed_at,
        visitorHash: view.visitor_hash,
      })),
    ),
    articles: articleStats,
    categories: [...categories.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((left, right) => right.count - left.count),
    frequency: buildFrequency(published),
    eventContributions: events.length,
    hasData: views.length > 0,
    tracking,
  };
};

export interface PublicationViewTotal {
  views: number;
  uniqueReaders: number;
  lastViewedAt?: string;
}

type PublicationViewRowShape = {
  publication_id: string;
  visitor_hash: string;
  viewed_at: string;
};

const aggregateViews = (rows: PublicationViewRowShape[]) => {
  const totals = new Map<string, PublicationViewTotal>();
  for (const row of rows) {
    const current = totals.get(row.publication_id) ?? {
      views: 0,
      uniqueReaders: 0,
    };
    current.views += 1;
    if (!current.lastViewedAt || new Date(row.viewed_at) > new Date(current.lastViewedAt)) {
      current.lastViewedAt = row.viewed_at;
    }
    totals.set(row.publication_id, current);
  }
  const readers = new Map<string, Set<string>>();
  for (const row of rows) {
    const bucket = readers.get(row.publication_id) ?? new Set<string>();
    bucket.add(row.visitor_hash);
    readers.set(row.publication_id, bucket);
  }
  for (const [id, bucket] of readers) {
    const total = totals.get(id);
    if (total) total.uniqueReaders = bucket.size;
  }
  return totals;
};

/**
 * Aggregate readership for the public discovery surfaces. Readership is only
 * available when the view store can be read; a missing service role or view
 * table returns `available: false` so the UI can say so instead of pretending
 * every story has zero readers.
 */
export const getPublicationViewTotals = async (
  publicationIds: string[],
): Promise<{ totals: Map<string, PublicationViewTotal>; available: boolean }> => {
  const ids = [...new Set(publicationIds.filter(Boolean))];
  if (ids.length === 0) return { totals: new Map(), available: false };

  if (isSupabaseConfigured()) {
    if (!supabaseServiceRoleAvailable()) {
      return { totals: new Map(), available: false };
    }
    const rows = await supabaseDiscoveryViewTotals(ids);
    if (!rows) return { totals: new Map(), available: false };
    return { totals: aggregateViews(rows), available: true };
  }

  const database = await readViews();
  const rows = database.views
    .filter((view) => ids.includes(view.publicationId))
    .map((view) => ({
      publication_id: view.publicationId,
      visitor_hash: view.visitorHash,
      viewed_at: view.viewedAt,
    }));
  return { totals: aggregateViews(rows), available: true };
};
