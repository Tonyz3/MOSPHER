import { ASSET_META } from '@/lib/content/assets';
import type { Topic } from '@/lib/content/topics';
import type { PublishingEvent } from '@/lib/events/types';
import type { CreatorPublicProfile } from '@/lib/publishing/types';
import type {
  MarketAsset,
  Story,
  StoryBlock,
  Token,
} from '@/lib/types';
import type {
  SearchDocument,
  SearchHit,
  SearchKind,
  SearchKindFilter,
  SearchRequest,
  SearchResult,
  SearchSuggestion,
  SearchSort,
} from '@/lib/discovery/types';

/**
 * Application-side search over the bounded public corpus.
 *
 * The corpus is built exclusively from published records, editorial fixtures,
 * tracked market instruments and public profiles. Drafts, private notes and
 * unpublished events never enter it. Ranking is deterministic and transparent;
 * no engagement, market price or sponsorship status improves a result's
 * relevance score.
 */

const MAX_QUERY_LENGTH = 120;
const MAX_TOKENS = 8;
const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 30;

const kindOrder: SearchKind[] = ['story', 'event', 'asset', 'creator', 'topic', 'page'];

export const searchKindLabels: Record<SearchKind, string> = {
  story: 'Story',
  event: 'Event',
  asset: 'Asset',
  creator: 'Creator',
  topic: 'Topic',
  page: 'Page',
};

export const normalise = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const blockText = (blocks: StoryBlock[]) =>
  blocks
    .map((block) => {
      if (block.type === 'list') return block.items.join(' ');
      if (block.type === 'quote') return `${block.text} ${block.attribution ?? ''}`;
      if (block.type === 'callout') return `${block.title} ${block.text}`;
      return block.text;
    })
    .join(' ');

const searchable = (...values: (string | undefined | null | string[])[]) =>
  normalise(
    values
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter((value): value is string => Boolean(value && value.trim()))
      .join(' '),
  );

export interface SearchCorpusInput {
  stories: Story[];
  events: PublishingEvent[];
  assets: MarketAsset[];
  tokens: Token[];
  creators: CreatorPublicProfile[];
  topics: Topic[];
  pages?: { label: string; href: string; description: string }[];
}

const assetHref = (symbol: string) => {
  const known = ASSET_META.some((asset) => asset.symbol.toLowerCase() === symbol.toLowerCase());
  return known ? `/markets/${symbol.toLowerCase()}` : '/markets#tokens';
};

export const buildSearchCorpus = (input: SearchCorpusInput): SearchDocument[] => {
  const assetSymbols = new Set(input.assets.map((asset) => asset.symbol.toLowerCase()));
  const storyDocs: SearchDocument[] = input.stories.map((story) => {
    const tags = [
      slugify(story.category),
      ...story.assets.map((symbol) => symbol.toLowerCase()),
      slugify(story.author.handle),
      'story',
    ];
    return {
      id: `story-${story.slug}`,
      kind: 'story',
      title: story.title,
      description: story.dek,
      href: `/news/${story.slug}`,
      meta: `${story.category} · ${story.readMinutes} min read`,
      date: story.publishedAt,
      tags,
      category: story.category,
      assets: story.assets,
      verification: story.verification,
      sponsored: Boolean(story.sponsored),
      source: story.publicationId ? 'Published report' : 'Editorial fixture',
      searchText: searchable(
        story.title,
        story.dek,
        story.category,
        story.author.name,
        story.author.handle,
        story.author.role,
        story.assets,
        blockText(story.blocks),
        story.sources.flatMap((source) => [source.publisher, source.title]),
      ),
    };
  });

  const eventDocs: SearchDocument[] = input.events.map((event) => ({
    id: `event-${event.slug}`,
    kind: 'event',
    title: event.title,
    description: event.description,
    href: `/events/${event.slug}`,
    meta: `${event.category} · ${event.state === 'ongoing' ? 'Developing' : 'Completed'}`,
    date: event.updatedAt,
    tags: [
      slugify(event.category),
      ...event.assets.map((symbol) => symbol.toLowerCase()),
      event.state,
      slugify(event.verification),
      'event',
    ],
    category: event.category,
    assets: event.assets,
    source: event.source === 'fixture' ? 'Editorial fixture' : 'Event record',
    searchText: searchable(
      event.title,
      event.description,
      event.category,
      event.state,
      event.assets,
      event.timeline.flatMap((entry) => [entry.title, entry.note]),
      event.creator.displayName,
      event.creator.username,
    ),
  }));

  const assetDocs: SearchDocument[] = input.assets.map((asset) => ({
    id: `asset-${asset.symbol}`,
    kind: 'asset',
    title: `${asset.name} (${asset.symbol})`,
    description: asset.about,
    href: assetHref(asset.symbol),
    meta: `${asset.chain} · CoinGecko tracked`,
    tags: [asset.symbol.toLowerCase(), slugify(asset.name), asset.chain, 'asset'],
    assets: [asset.symbol],
    source: 'Market instrument',
    searchText: searchable(asset.name, asset.symbol, asset.chain, asset.about),
  }));

  const tokenDocs: SearchDocument[] = input.tokens
    .filter((token) => !assetSymbols.has(token.symbol.toLowerCase()))
    .map((token) => ({
      id: `token-${token.address}`,
      kind: 'asset',
      title: `${token.name} (${token.symbol})`,
      description: token.relatedStory
        ? `Solana token pair on ${token.dex}. MOSPHER coverage: ${token.relatedStory.title}`
        : `Solana token pair on ${token.dex}. No MOSPHER coverage attached yet.`,
      href: '/markets#tokens',
      meta: 'Solana · DexScreener watchlist',
      tags: [token.symbol.toLowerCase(), slugify(token.name), 'solana', 'token', 'asset'],
      assets: [token.symbol],
      source: 'Token watchlist',
      searchText: searchable(
        token.name,
        token.symbol,
        token.address,
        token.dex,
        token.relatedStory?.title,
        token.relatedEvent?.title,
        'solana token dexscreener',
      ),
    }));

  const creatorDocs: SearchDocument[] = input.creators.map((creator) => ({
    id: `creator-${creator.username}`,
    kind: 'creator',
    title: creator.displayName,
    description: creator.bio || 'MOSPHER contributor.',
    href: `/creators/${creator.username}`,
    meta: `${creator.expertise ?? (creator.role === 'editor' ? 'Editor' : 'Contributor')} · ${creator.publishedCount} published`,
    date: creator.latestPublishedAt,
    tags: [
      creator.username.toLowerCase(),
      slugify(creator.displayName),
      ...(creator.expertise ?? '')
        .split(/[,|]/)
        .map((item) => slugify(item))
        .filter(Boolean),
      'creator',
    ],
    source: creator.source === 'fixture' ? 'Editorial fixture' : 'Public profile',
    searchText: searchable(
      creator.displayName,
      creator.username,
      creator.bio,
      creator.expertise,
      creator.location,
      creator.role,
    ),
  }));

  const topicDocs: SearchDocument[] = input.topics.map((topic) => ({
    id: `topic-${topic.slug}`,
    kind: 'topic',
    title: topic.label,
    description: topic.description,
    href: `/topic/${topic.slug}`,
    meta: 'Desk',
    tags: [topic.slug, slugify(topic.label), 'topic', 'category'],
    category: topic.category,
    source: 'Editorial desk',
    searchText: searchable(topic.label, topic.slug, topic.description, topic.category),
  }));

  const pageDocs: SearchDocument[] = (input.pages ?? []).map((page) => ({
    id: `page-${page.href}`,
    kind: 'page',
    title: page.label,
    description: page.description,
    href: page.href,
    meta: 'MOSPHER',
    tags: [slugify(page.label), 'page'],
    source: 'Site page',
    searchText: searchable(page.label, page.description),
  }));

  return [...storyDocs, ...eventDocs, ...assetDocs, ...tokenDocs, ...creatorDocs, ...topicDocs, ...pageDocs];
};

export const tokenizeQuery = (query: string) => {
  const seen = new Set<string>();
  return normalise(query)
    .split(' ')
    .filter((token) => token.length > 0)
    .filter((token) => {
      if (seen.has(token)) return false;
      seen.add(token);
      return true;
    })
    .slice(0, MAX_TOKENS);
};

const scoreDocument = (document: SearchDocument, rawQuery: string) => {
  const query = normalise(rawQuery);
  if (!query) return null;
  const tokens = tokenizeQuery(rawQuery);
  if (tokens.length === 0) return null;

  const title = normalise(document.title);
  const description = normalise(document.description);
  const meta = normalise(document.meta ?? '');
  const tags = document.tags.map((tag) => normalise(tag));
  const matched = new Set<string>();
  let score = 0;

  if (title === query) {
    score += 70;
    matched.add('title');
  } else if (title.startsWith(query)) {
    score += 46;
    matched.add('title');
  } else if (title.includes(query)) {
    score += 32;
    matched.add('title');
  }

  if (description.includes(query)) {
    score += 11;
    matched.add('description');
  }
  if (meta.includes(query)) {
    score += 6;
    matched.add('meta');
  }
  if (tags.includes(query)) {
    score += 12;
    matched.add('tag');
  }

  let matchedAllTokens = true;
  for (const token of tokens) {
    let tokenScore = 0;
    if (title.split(' ').includes(token)) tokenScore += 13;
    else if (title.includes(token)) tokenScore += 8;
    if (description.includes(token)) tokenScore += 3;
    if (meta.includes(token)) tokenScore += 2;
    if (document.searchText.includes(token)) tokenScore += 1;
    if (tokenScore === 0) matchedAllTokens = false;
    score += tokenScore;
  }

  if (matchedAllTokens && tokens.length > 1) score += 9;
  if (tokens.length > 1 && document.searchText.includes(query)) score += 6;

  if (score === 0) return null;
  return { score, matched: [...matched] };
};

const sortHits = (hits: SearchHit[], sort: SearchSort) => {
  const byDate = (left: SearchHit, right: SearchHit) => {
    const leftTime = left.date ? new Date(left.date).getTime() : 0;
    const rightTime = right.date ? new Date(right.date).getTime() : 0;
    return rightTime - leftTime;
  };

  if (sort === 'newest') {
    return hits.sort((left, right) => byDate(left, right) || right.score - left.score);
  }
  return hits.sort(
    (left, right) =>
      right.score - left.score ||
      byDate(left, right) ||
      left.title.localeCompare(right.title),
  );
};

const groupHits = (hits: SearchHit[]) => {
  const counts = new Map<SearchKind, number>();
  for (const hit of hits) counts.set(hit.kind, (counts.get(hit.kind) ?? 0) + 1);
  return kindOrder
    .filter((kind) => (counts.get(kind) ?? 0) > 0)
    .map((kind) => ({ kind, count: counts.get(kind) ?? 0 }));
};

export const suggestFromCorpus = (
  corpus: SearchDocument[],
  query: string,
  limit = 8,
): SearchSuggestion[] =>
  searchCorpus(corpus, { query, page: 1, pageSize: limit }).items.map((item) => ({
    id: item.id,
    kind: item.kind,
    title: item.title,
    href: item.href,
    ...(item.meta ? { meta: item.meta } : {}),
  }));

export const searchCorpus = (
  corpus: SearchDocument[],
  request: SearchRequest,
): SearchResult => {
  const rawQuery = request.query.trim().slice(0, MAX_QUERY_LENGTH);
  const kind: SearchKindFilter = request.kind ?? 'all';
  const sort: SearchSort = request.sort === 'newest' ? 'newest' : 'relevance';
  const topic = request.topic?.trim().toLowerCase() || null;
  const page = Math.max(1, Number.isFinite(request.page) ? Number(request.page) : 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number.isFinite(request.pageSize) ? Number(request.pageSize) : DEFAULT_PAGE_SIZE),
  );

  if (!rawQuery) {
    return {
      query: '',
      kind,
      sort,
      topic,
      page: 1,
      pageSize,
      total: 0,
      totalPages: 0,
      groups: [],
      items: [],
      suggestions: [],
      notice: 'Enter a search term to look across stories, events, assets, creators and desks.',
    };
  }

  const filtered = corpus.filter((document) => {
    if (topic && !document.tags.includes(topic)) return false;
    return true;
  });

  const scoredHits: SearchHit[] = [];
  for (const document of filtered) {
    const scored = scoreDocument(document, rawQuery);
    if (!scored) continue;
    scoredHits.push({ ...document, score: Number(scored.score.toFixed(2)), matched: scored.matched });
  }

  // Group counts describe the whole matching corpus, so the type tabs stay
  // meaningful while a single type is selected.
  const groups = groupHits(scoredHits);
  const hits = kind === 'all' ? scoredHits : scoredHits.filter((hit) => hit.kind === kind);

  sortHits(hits, sort);
  const total = hits.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
  const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = hits.slice(start, start + pageSize);

  return {
    query: rawQuery,
    kind,
    sort,
    topic,
    page: safePage,
    pageSize,
    total,
    totalPages,
    groups,
    items,
    suggestions: items.slice(0, 8).map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      href: item.href,
      ...(item.meta ? { meta: item.meta } : {}),
    })),
    ...(total === 0
      ? {
          notice:
            'No published MOSPHER record matched that search. Try a ticker, a desk, an event or a creator handle.',
        }
      : {}),
  };
};

export const searchQueryIsValid = (query: string) => query.trim().length <= MAX_QUERY_LENGTH;
export { MAX_QUERY_LENGTH, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE };
