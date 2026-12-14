import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PublishingError } from '@/lib/publishing/errors';
import type { EventSummary, PublishingEvent } from '@/lib/events/types';
import type { CreatorPublicProfile } from '@/lib/publishing/types';
import type { MarketAsset, Story, Token } from '@/lib/types';
import type { Topic } from '@/lib/content/topics';
import {
  buildSearchCorpus,
  searchCorpus,
  suggestFromCorpus,
  tokenizeQuery,
} from '@/lib/discovery/search';
import {
  rankAssets,
  rankCreators,
  rankEvents,
  rankStories,
  rankTokens,
  readRankingWeights,
} from '@/lib/discovery/ranking';
import { buildSearchLocations, parseSearchRequest } from '@/lib/discovery/request';
import { saveEditorialPick } from '@/lib/discovery/editorial';
import {
  localClearEditorialPicks,
  localListEditorialPicks,
  localRemoveEditorialPick,
  localUpsertEditorialPick,
} from '@/lib/discovery/editorial-store';

process.env.MOSPHER_DATA_DIR = path.join(tmpdir(), `mospher-discovery-${process.pid}`);

const makeStory = (overrides: Partial<Story> & Pick<Story, 'slug' | 'title'>): Story => ({
  dek: 'A report about validator economics and network upgrades on Solana.',
  category: 'Solana',
  verification: 'verified',
  publishedAt: '2026-12-01T09:00:00.000Z',
  readMinutes: 4,
  author: { name: 'Ada Wosu', handle: 'adanwosu', role: 'Contributor', initials: 'AW' },
  assets: ['SOL'],
  blocks: [{ type: 'p', text: 'Validator economics changed after the network upgrade.' }],
  sources: [{ publisher: 'Validator Guild', title: 'Upgrade notes', url: 'https://example.com/upgrade' }],
  ...overrides,
});

const stories: Story[] = [
  makeStory({
    slug: 'validator-economics-after-upgrade',
    title: 'Validator economics after the network upgrade',
    category: 'Solana',
    publishedAt: '2026-12-03T09:00:00.000Z',
  }),
  makeStory({
    slug: 'bitcoin-range-macro',
    title: 'Bitcoin holds the range as traders wait on macro data',
    category: 'Bitcoin',
    assets: ['BTC'],
    author: { name: 'Kai Dv', handle: 'kaidv', role: 'Editor', initials: 'KD' },
    publishedAt: '2026-12-02T09:00:00.000Z',
  }),
];

const events: PublishingEvent[] = [
  {
    id: 'event-1',
    slug: 'solana-upgrade',
    title: 'Solana validator upgrade',
    description: 'A developing record of validator costs after the network upgrade.',
    category: 'Solana',
    state: 'ongoing',
    verification: 'verified',
    openedAt: '2026-12-01T09:00:00.000Z',
    assets: ['SOL'],
    tokens: [],
    relatedSlugs: ['validator-economics-after-upgrade'],
    timeline: [
      {
        id: 'entry-1',
        at: '2026-12-01T09:00:00.000Z',
        kind: 'original',
        title: 'Upgrade activated',
        note: 'Validators begin reporting costs.',
        createdAt: '2026-12-01T09:00:00.000Z',
      },
    ],
    creator: { id: 'c1', displayName: 'Ada Wosu', username: 'adanwosu' },
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-03T09:00:00.000Z',
    source: 'fixture',
  },
];

const assets: MarketAsset[] = [
  {
    id: 'solana',
    symbol: 'SOL',
    name: 'Solana',
    price: 182.4,
    change24h: 3.2,
    marketCap: 86_000_000_000,
    volume24h: 4_100_000_000,
    sparkline: [1, 2, 3],
    chain: 'solana',
    about: 'Solana is a high-throughput settlement network.',
  },
  {
    id: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    price: 94_280,
    change24h: -1.1,
    marketCap: 1_860_000_000_000,
    volume24h: 38_000_000_000,
    sparkline: [3, 2, 1],
    chain: 'bitcoin',
    about: 'Bitcoin is the baseline settlement asset.',
  },
];

const tokens: Token[] = [
  {
    address: 'BonkMint1111111111111111111111111111111111',
    symbol: 'BONK',
    name: 'Bonk',
    chain: 'solana',
    priceUsd: 0.000021,
    marketCap: 1_500_000_000,
    fdv: 1_600_000_000,
    volume24h: 120_000_000,
    liquidityUsd: 18_000_000,
    change24h: 4.1,
    dex: 'raydium',
    pairUrl: 'https://dexscreener.com/solana',
    relatedStory: { slug: 'validator-economics-after-upgrade', title: 'Validator economics after the network upgrade' },
  },
];

const creators: CreatorPublicProfile[] = [
  {
    id: 'creator-1',
    username: 'adanwosu',
    displayName: 'Ada Wosu',
    bio: 'Reports on Solana validator economics and network upgrades.',
    expertise: 'Solana, validators',
    role: 'creator',
    verification: 'verified',
    featured: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    publishedCount: 12,
    sourceCount: 34,
    latestPublishedAt: '2026-12-03T09:00:00.000Z',
    source: 'persisted',
  },
  {
    id: 'creator-2',
    username: 'kaidv',
    displayName: 'Kai Dv',
    bio: 'Markets editor covering Bitcoin and macro.',
    expertise: 'Bitcoin, Markets',
    role: 'editor',
    verification: 'unverified',
    featured: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    publishedCount: 7,
    sourceCount: 12,
    latestPublishedAt: '2026-12-02T09:00:00.000Z',
    source: 'fixture',
  },
];

const topics: Topic[] = [
  {
    slug: 'solana',
    label: 'Solana',
    category: 'Solana',
    description: 'Validator economics, consumer rails and applications on Solana.',
  },
  {
    slug: 'bitcoin',
    label: 'Bitcoin',
    category: 'Bitcoin',
    description: 'The settlement layer and its market structure.',
  },
];

const corpus = buildSearchCorpus({
  stories,
  events,
  assets,
  tokens,
  creators,
  topics,
  pages: [{ label: 'Discovery centre', href: '/discover', description: 'Trending with the method shown.' }],
});

const now = new Date('2026-12-04T09:00:00.000Z');

const makeSummary = (overrides: Partial<EventSummary> & Pick<EventSummary, 'slug' | 'title'>): EventSummary => ({
  description: 'A developing record.',
  category: 'Solana',
  state: 'ongoing',
  verification: 'verified',
  openedAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-03T09:00:00.000Z',
  assets: ['SOL'],
  timelineCount: 3,
  relatedCount: 2,
  sourceCount: 4,
  tokenCount: 0,
  source: 'fixture',
  ...overrides,
});

test('global search returns categorised results across the public corpus', () => {
  const result = searchCorpus(corpus, { query: 'solana' });
  assert.ok(result.total > 1);
  assert.ok(result.groups.some((group) => group.kind === 'story'));
  assert.ok(result.groups.some((group) => group.kind === 'event'));
  assert.ok(result.groups.some((group) => group.kind === 'asset'));
});

test('article search finds published reporting by title and body', () => {
  const byTitle = searchCorpus(corpus, { query: 'validator economics', kind: 'story' });
  assert.equal(byTitle.items[0]?.href, '/news/validator-economics-after-upgrade');
  const byBody = searchCorpus(corpus, { query: 'network upgrade', kind: 'story' });
  assert.ok(byBody.total >= 1);
});

test('event search returns the event record, not market data', () => {
  const result = searchCorpus(corpus, { query: 'validator upgrade', kind: 'event' });
  assert.equal(result.total, 1);
  assert.equal(result.items[0]?.href, '/events/solana-upgrade');
  assert.equal(result.items[0]?.verification, undefined);
});

test('asset and Solana token search resolve to real instrument pages', () => {
  const asset = searchCorpus(corpus, { query: 'BONK', kind: 'asset' });
  assert.equal(asset.items[0]?.source, 'Token watchlist');
  assert.equal(asset.items[0]?.href, '/markets#tokens');
  const sol = searchCorpus(corpus, { query: 'SOL', kind: 'asset' });
  assert.ok(sol.items.some((item) => item.href === '/markets/sol'));
});

test('creator search finds the public profile by handle and expertise', () => {
  const result = searchCorpus(corpus, { query: 'adanwosu', kind: 'creator' });
  assert.equal(result.items[0]?.href, '/creators/adanwosu');
  assert.equal(result.items[0]?.kind, 'creator');
});

test('autocomplete suggestions are bounded and carry kind plus href', () => {
  const suggestions = suggestFromCorpus(corpus, 'sol', 3);
  assert.ok(suggestions.length <= 3);
  for (const suggestion of suggestions) {
    assert.ok(suggestion.href.startsWith('/'));
    assert.ok(['story', 'event', 'asset', 'creator', 'topic', 'page'].includes(suggestion.kind));
  }
});

test('kind and topic filters narrow the same corpus without losing the full group counts', () => {
  const all = searchCorpus(corpus, { query: 'upgrade' });
  const storiesOnly = searchCorpus(corpus, { query: 'upgrade', kind: 'story' });
  assert.ok(all.total >= storiesOnly.total);
  assert.ok(storiesOnly.items.every((item) => item.kind === 'story'));
  const topicFiltered = searchCorpus(corpus, { query: 'solana', topic: 'solana' });
  assert.ok(topicFiltered.items.every((item) => item.tags.includes('solana')));
  assert.ok(topicFiltered.total > 0);
});

test('topic navigation from a desk label resolves to tagged records', () => {
  const result = searchCorpus(corpus, { query: 'bitcoin', topic: 'bitcoin' });
  assert.ok(result.total > 0);
  assert.ok(result.items.some((item) => item.href === '/news/bitcoin-range-macro'));
});

test('newest sorting and progressive pagination are deterministic', () => {
  const newest = searchCorpus(corpus, { query: 'economics', sort: 'newest', pageSize: 5 });
  assert.equal(newest.items[0]?.href, '/news/validator-economics-after-upgrade');

  const firstPage = searchCorpus(corpus, { query: 'solana', page: 1, pageSize: 1 });
  const secondPage = searchCorpus(corpus, { query: 'solana', page: 2, pageSize: 1 });
  assert.equal(firstPage.totalPages, secondPage.totalPages);
  assert.notEqual(firstPage.items[0]?.id, secondPage.items[0]?.id);
});

test('empty search states return a notice rather than fabricated results', () => {
  const blank = searchCorpus(corpus, { query: '' });
  assert.equal(blank.total, 0);
  assert.ok(blank.notice);
  const missing = searchCorpus(corpus, { query: 'qqqqxyznotfound' });
  assert.equal(missing.total, 0);
  assert.ok(missing.notice);
});

test('request parsing strips control characters, rejects overlong queries and clamps limits', () => {
  const parsed = parseSearchRequest(
    new URLSearchParams({ q: '\u0000  solana \n', type: 'not-a-kind', limit: '999', page: '-4' }),
  );
  assert.equal(parsed.error, null);
  assert.equal(parsed.request.query, 'solana');
  assert.equal(parsed.request.kind, 'all');
  assert.equal(parsed.request.pageSize, 30);
  assert.equal(parsed.request.page, 1);

  const tooLong = parseSearchRequest(new URLSearchParams({ q: 'x'.repeat(121) }));
  assert.ok(tooLong.error);

  assert.deepEqual(tokenizeQuery('SOL sol SOL $solana'), ['sol', 'solana']);
});

test('progressive loading requests the next page but shares page one', () => {
  const first = buildSearchLocations({
    query: ' solana ',
    kind: 'all',
    sort: 'relevance',
    topic: '',
    page: 1,
    append: false,
  });
  assert.equal(first.request, '/api/search?q=solana');
  assert.equal(first.shareable, '/search?q=solana');

  const second = buildSearchLocations({
    query: 'solana',
    kind: 'story',
    sort: 'newest',
    topic: 'solana',
    page: 2,
    append: true,
  });
  // The request must include page=2 so "Load more" fetches new rows...
  assert.equal(second.request, '/api/search?q=solana&type=story&sort=newest&topic=solana&page=2');
  // ...while the shareable URL stays on page one.
  assert.equal(second.shareable, '/search?q=solana&type=story&sort=newest&topic=solana');
  assert.ok(!second.shareable.includes('page='));
});

test('trending stories exclude sponsored and retracted records and report missing readership honestly', () => {
  const promoted = makeStory({
    slug: 'promoted',
    title: 'Promoted story',
    sponsored: true,
    publishedAt: '2026-12-04T08:00:00.000Z',
  });
  const retracted = makeStory({
    slug: 'retracted',
    title: 'Retracted story',
    verification: 'retracted',
    publishedAt: '2026-12-04T08:00:00.000Z',
  });
  const ranked = rankStories({
    stories: [...stories, promoted, retracted],
    viewTrackingAvailable: false,
    now,
    limit: 10,
  });
  assert.ok(ranked.every((entry) => entry.story.slug !== 'promoted'));
  assert.ok(ranked.every((entry) => entry.story.slug !== 'retracted'));
  assert.ok(ranked.every((entry) => entry.readershipAvailable === false));
  assert.match(ranked[0].basis, /readership unavailable/i);
  assert.ok(ranked[0].score >= ranked[1].score);

  const again = rankStories({ stories: [...stories], viewTrackingAvailable: false, now, limit: 10 });
  const first = rankStories({ stories: [...stories], viewTrackingAvailable: false, now, limit: 10 });
  assert.deepEqual(again.map((entry) => entry.story.slug), first.map((entry) => entry.story.slug));
});

test('recorded readership changes the story order without inventing engagement', () => {
  const ranked = rankStories({
    stories,
    viewTrackingAvailable: true,
    viewsBySlug: new Map([
      ['bitcoin-range-macro', { views: 900, uniqueReaders: 700, lastViewedAt: now.toISOString() }],
      ['validator-economics-after-upgrade', { views: 12, uniqueReaders: 3, lastViewedAt: now.toISOString() }],
    ]),
    now,
    limit: 10,
  });
  const bitcoin = ranked.find((entry) => entry.story.slug === 'bitcoin-range-macro');
  const validator = ranked.find((entry) => entry.story.slug === 'validator-economics-after-upgrade');
  assert.ok(bitcoin && validator);
  assert.equal(bitcoin.readershipAvailable, true);
  assert.ok(bitcoin.score > validator.score);
  assert.ok(bitcoin.signals.some((signal) => signal.label === 'Readership' && signal.value !== null));
});

test('search results preserve the sponsored label instead of hiding it', () => {
  const promoted = makeStory({
    slug: 'sponsored-placement',
    title: 'A sponsored placement about Solana',
    sponsored: true,
  });
  const sponsoredCorpus = buildSearchCorpus({
    stories: [promoted],
    events: [],
    assets: [],
    tokens: [],
    creators: [],
    topics: [],
    pages: [],
  });
  const result = searchCorpus(sponsoredCorpus, { query: 'sponsored' });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0]?.sponsored, true);
  assert.equal(result.items[0]?.href, '/news/sponsored-placement');
});

test('developing-event ranking only includes ongoing records and rewards timeline depth', () => {
  const ranked = rankEvents({
    events: [
      makeSummary({ slug: 'small', title: 'Small event', timelineCount: 1, sourceCount: 1, relatedCount: 0 }),
      makeSummary({
        slug: 'deep',
        title: 'Deep event',
        timelineCount: 8,
        sourceCount: 6,
        relatedCount: 4,
        updatedAt: '2026-12-04T08:00:00.000Z',
      }),
      makeSummary({ slug: 'closed', title: 'Closed event', state: 'completed', timelineCount: 20 }),
    ],
    onlyOngoing: true,
    now,
    limit: 10,
  });
  assert.ok(ranked.every((entry) => entry.event.state === 'ongoing'));
  assert.equal(ranked[0].event.slug, 'deep');
});

test('asset ranking weighs size and activity, never raw price alone', () => {
  const big: MarketAsset = {
    ...assets[0],
    id: 'big',
    symbol: 'BIG',
    name: 'Big asset',
    price: 1,
    marketCap: 1_000_000_000_000,
    volume24h: 20_000_000_000,
    change24h: 0.2,
  };
  const expensiveButTiny: MarketAsset = {
    ...assets[0],
    id: 'tiny',
    symbol: 'TINY',
    name: 'Tiny',
    price: 100_000,
    marketCap: 10,
    volume24h: 10,
    change24h: 0,
  };
  const ranked = rankAssets({ assets: [expensiveButTiny, big], limit: 10 });
  assert.equal(ranked[0].asset.symbol, 'BIG');
  assert.ok(ranked.every((entry) => entry.signals.some((signal) => signal.label === '24h move')));
});

test('token ranking puts liquidity and volume ahead of a thin high price', () => {
  const thin: Token = {
    ...tokens[0],
    address: 'thin-mint',
    symbol: 'THIN',
    name: 'Thin',
    priceUsd: 50,
    liquidityUsd: 1,
    volume24h: 1,
    marketCap: 1_000_000_000,
  };
  const ranked = rankTokens({ tokens: [thin, ...tokens], limit: 10 });
  assert.equal(ranked[0].token.symbol, 'BONK');
});

test('creator ranking uses recorded activity when available and stays deterministic', () => {
  const ranked = rankCreators({
    creators,
    viewTrackingAvailable: true,
    activityByUsername: new Map([
      [
        'adanwosu',
        {
          publications: 12,
          views: 2_000,
          uniqueReaders: 1_400,
          sources: 40,
          latestPublishedAt: '2026-12-03T09:00:00.000Z',
        },
      ],
    ]),
    now,
    limit: 10,
  });
  assert.equal(ranked[0].creator.username, 'adanwosu');
  assert.equal(ranked[0].readershipAvailable, true);
  const repeat = rankCreators({
    creators,
    viewTrackingAvailable: true,
    activityByUsername: new Map([
      [
        'adanwosu',
        {
          publications: 12,
          views: 2_000,
          uniqueReaders: 1_400,
          sources: 40,
          latestPublishedAt: '2026-12-03T09:00:00.000Z',
        },
      ],
    ]),
    now,
    limit: 10,
  });
  assert.deepEqual(ranked.map((entry) => entry.creator.username), repeat.map((entry) => entry.creator.username));
});

test('ranking weights are configurable and normalise back to one', () => {
  const configured = readRankingWeights({
    MOSPHER_DISCOVERY_WEIGHTS: JSON.stringify({ story: { recency: 3, readership: 1 } }),
  });
  const storyTotal =
    configured.story.recency +
    configured.story.readership +
    configured.story.engagement +
    configured.story.quality +
    configured.story.event;
  assert.ok(Math.abs(storyTotal - 1) < 1e-9);
  assert.ok(configured.story.recency > configured.story.readership);
  assert.ok(configured.story.recency > 0.6);
  const invalid = readRankingWeights({ MOSPHER_DISCOVERY_WEIGHTS: '{not json' });
  assert.ok(invalid.story.recency > 0);
});

test('editorial picks only accept published records and remain a separate ordered store', async () => {
  await assert.rejects(
    () => saveEditorialPick({ slug: 'not-a-published-story-xyz', createdBy: 'editor-1' }),
    (error: unknown) =>
      error instanceof PublishingError && error.code === 'VALIDATION' && error.status === 422,
  );

  await localClearEditorialPicks();
  const second = await localUpsertEditorialPick({
    id: '',
    slug: 'bitcoin-range-macro',
    note: 'Context for the macro week.',
    position: 2,
    active: true,
    createdBy: 'editor-1',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  });
  const first = await localUpsertEditorialPick({
    id: '',
    slug: 'validator-economics-after-upgrade',
    note: 'The upgrade record to follow.',
    position: 1,
    active: true,
    createdBy: 'editor-1',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  });
  let picks = await localListEditorialPicks();
  assert.deepEqual(picks.map((pick) => pick.slug), [
    'validator-economics-after-upgrade',
    'bitcoin-range-macro',
  ]);

  await localUpsertEditorialPick({ ...second, note: 'Updated note.' });
  picks = await localListEditorialPicks();
  assert.equal(picks.length, 2);
  assert.equal(picks.find((pick) => pick.slug === 'bitcoin-range-macro')?.note, 'Updated note.');

  assert.equal(await localRemoveEditorialPick(first.id), true);
  picks = await localListEditorialPicks();
  assert.equal(picks.length, 1);
  assert.equal(await localRemoveEditorialPick('missing-id'), false);
  await localClearEditorialPicks();
});

test('editorial-pick migration is server-owned with RLS and no browser policies', async () => {
  const sql = await readFile(
    path.join(process.cwd(), 'supabase', 'migrations', '20261204120000_discovery_editorial.sql'),
    'utf8',
  );
  assert.match(sql, /create table if not exists public\.editorial_picks/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /editorial_picks_active_position_idx/i);
  assert.doesNotMatch(sql, /create policy/i);
});
