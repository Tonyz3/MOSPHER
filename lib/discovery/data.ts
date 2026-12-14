import { cache } from 'react';
import { site } from '@/lib/content/site';
import { topics } from '@/lib/content/topics';
import { getEventSummaries, getEvents } from '@/lib/events/public';
import { getPublicationViewTotals } from '@/lib/publishing/analytics';
import { getCreatorDirectory } from '@/lib/publishing/creators';
import { getPublishedStories } from '@/lib/publishing/public';
import { getMarketSnapshot } from '@/lib/markets';
import { getTokenSnapshot } from '@/lib/dexscreener';
import { listActiveEditorialPicks } from '@/lib/discovery/editorial';
import {
  rankAssets,
  rankCreators,
  rankEvents,
  rankStories,
  rankTokens,
  readRankingWeights,
} from '@/lib/discovery/ranking';
import { buildSearchCorpus, searchCorpus } from '@/lib/discovery/search';
import type {
  CreatorActivity,
  DiscoveryFeed,
  EditorialPickView,
  SearchDocument,
  SearchRequest,
  SearchResult,
  StoryViewTotal,
} from '@/lib/discovery/types';
import type { EventSummary } from '@/lib/events/types';

/**
 * Server-side discovery data.
 *
 * Everything below is derived from records the publication already serves:
 * published stories, event summaries, the creator directory, CoinGecko market
 * data and the DexScreener watchlist. Fixture and sample modes are reported as
 * unavailable rather than ranked as if they were live. Readership is only used
 * when the view store is actually readable.
 */

const pageEntries = () => {
  const seen = new Set<string>();
  const pages: { label: string; href: string; description: string }[] = [
    { label: 'Discover', href: '/discover', description: 'Trending reporting, assets, events and creators, with the methodology shown.' },
    { label: 'Search', href: '/search', description: 'Search every published story, event, asset, creator and desk.' },
    { label: 'All stories', href: '/news', description: 'Every published MOSPHER report, filterable by desk.' },
    { label: 'Markets', href: '/markets', description: 'CoinGecko market snapshot and Solana token discovery.' },
    { label: 'Events', href: '/events', description: 'Developing and completed event records with dated entries.' },
    { label: 'Creators', href: '/creators', description: 'The creator programme and public contributor directory.' },
    { label: 'Editorial standards', href: '/standards', description: 'Verification labels, corrections policy and sponsorship rules.' },
    { label: 'About MOSPHER', href: '/about', description: 'Why the publication exists and how it is built.' },
    { label: 'Pricing', href: '/pricing', description: 'Publication and newsroom plans.' },
    { label: 'Contact the desk', href: '/contact', description: 'Talk to the MOSPHER editorial desk.' },
    { label: 'Corrections log', href: '/standards#corrections', description: 'Every correction and retraction, kept on the record.' },
    { label: 'Token discovery', href: '/markets#tokens', description: 'The desk-curated Solana token watchlist.' },
  ];
  for (const item of site.nav) {
    // Desk routes are already indexed as topic records; a duplicate page hit
    // would show the same destination twice in one result list.
    if (item.href.startsWith('/topic/')) continue;
    if (seen.has(item.href)) continue;
    seen.add(item.href);
    pages.push({ label: item.label, href: item.href, description: `${item.label} on MOSPHER.` });
  }
  return pages;
};

export const getSearchCorpus = cache(async (): Promise<SearchDocument[]> => {
  const [stories, events, creators, market, tokens] = await Promise.all([
    getPublishedStories(),
    getEvents(),
    getCreatorDirectory(),
    getMarketSnapshot(),
    getTokenSnapshot(),
  ]);

  // Search indexes the public event projection: fixtures and persisted events
  // share one shape, and draft-only fields do not exist on it.
  return buildSearchCorpus({
    stories,
    events,
    assets: market.assets,
    tokens: tokens.tokens,
    creators,
    topics,
    pages: pageEntries(),
  });
});

export const searchPublic = async (request: SearchRequest): Promise<SearchResult> =>
  searchCorpus(await getSearchCorpus(), request);

const eventSummaryToActivity = (event: EventSummary) => ({
  timeline: event.timelineCount,
  related: event.relatedCount,
  sources: event.sourceCount,
});

export const getDiscoveryFeed = cache(async (): Promise<DiscoveryFeed> => {
  const [stories, events, creators, market, tokens, editorial] = await Promise.all([
    getPublishedStories(),
    getEventSummaries(),
    getCreatorDirectory(),
    getMarketSnapshot(),
    getTokenSnapshot(),
    listActiveEditorialPicks(),
  ]);

  const weights = readRankingWeights();
  const publicationIds = stories
    .map((story) => story.publicationId)
    .filter((id): id is string => Boolean(id));
  const viewTotals = await getPublicationViewTotals(publicationIds);

  const viewsBySlug = new Map<string, StoryViewTotal>();
  for (const story of stories) {
    if (!story.publicationId) continue;
    const total = viewTotals.totals.get(story.publicationId);
    if (total) viewsBySlug.set(story.slug, total);
  }

  const eventActivityBySlug = new Map(
    events.map((event) => [event.slug, eventSummaryToActivity(event)]),
  );

  const creatorActivity = new Map<string, CreatorActivity>();
  for (const story of stories) {
    if (!story.publicationId) continue;
    const total = viewTotals.totals.get(story.publicationId);
    if (!total) continue;
    const handle = story.author.handle.toLowerCase();
    const current =
      creatorActivity.get(handle) ??
      ({ publications: 0, views: 0, uniqueReaders: 0, sources: 0 } satisfies CreatorActivity);
    current.publications += 1;
    current.views += total.views;
    current.uniqueReaders += total.uniqueReaders;
    current.sources += story.sources.length;
    if (
      !current.latestPublishedAt ||
      new Date(story.publishedAt) > new Date(current.latestPublishedAt)
    ) {
      current.latestPublishedAt = story.publishedAt;
    }
    creatorActivity.set(handle, current);
  }

  const readershipAvailable =
    viewTotals.available && publicationIds.length > 0 && viewsBySlug.size > 0;
  const marketAvailable = market.mode === 'live';
  const tokensAvailable = tokens.mode === 'live' && tokens.source === 'DexScreener';

  const rankedStories = rankStories({
    stories,
    viewsBySlug,
    viewTrackingAvailable: viewTotals.available,
    eventActivityBySlug,
    weights: weights.story,
    limit: 10,
  });

  const rankedEvents = rankEvents({
    events,
    weights: weights.event,
    limit: 8,
    onlyOngoing: true,
  });

  const rankedAssets = marketAvailable
    ? rankAssets({ assets: market.assets, weights: weights.asset, limit: 8 })
    : [];
  const rankedTokens = tokensAvailable
    ? rankTokens({ tokens: tokens.tokens, weights: weights.token, limit: 8 })
    : [];

  const rankedCreators = rankCreators({
    creators,
    activityByUsername: new Map(
      [...creatorActivity.entries()].map(([handle, activity]) => [handle, activity]),
    ),
    viewTrackingAvailable: viewTotals.available,
    weights: weights.creator,
    limit: 8,
  });

  const featuredCreators = creators
    .filter((creator) => creator.featured)
    .slice(0, 4);
  const featuredFallback = featuredCreators.length === 0
    ? creators.slice(0, 4)
    : featuredCreators;

  const storyBySlug = new Map(stories.map((story) => [story.slug, story]));
  const editorialPicks: EditorialPickView[] = [];
  for (const pick of editorial.picks) {
    if (!pick.active) continue;
    const story = storyBySlug.get(pick.slug);
    if (!story || story.sponsored || story.verification === 'retracted') continue;
    if (editorialPicks.some((entry) => entry.story.slug === story.slug)) continue;
    editorialPicks.push({ pick, story });
  }

  return {
    generatedAt: new Date().toISOString(),
    stories: rankedStories,
    events: rankedEvents,
    assets: rankedAssets,
    tokens: rankedTokens,
    creators: rankedCreators,
    featuredCreators: featuredFallback,
    editorialPicks,
    weights,
    mode: {
      market: market.mode,
      tokens: tokens.mode,
      tokenSource: tokens.source,
    },
    availability: {
      market: marketAvailable,
      tokens: tokensAvailable,
      readership: readershipAvailable,
      editorial: editorial.available,
    },
    notices: {
      readership: readershipAvailable
        ? null
        : 'Readership data is not readable in this environment, so trending stories use recency, source quality and event activity only. No view counts are invented.',
      market: marketAvailable
        ? null
        : `Live CoinGecko data was unavailable${market.notice ? ` (${market.notice})` : ''}. Market movers are not ranked from sample values.`,
      tokens: tokensAvailable
        ? null
        : 'Live DexScreener data was unavailable, so Solana token trending is not ranked from fixture values.',
      editorial: editorial.available
        ? editorialPicks.length === 0
          ? 'No editorial picks are active. Only an authorised editor can add them.'
          : null
        : 'Editorial picks are temporarily unavailable. Nothing is shown in their place.',
    },
  };
});

/** Homepage needs the same feed; this alias keeps call sites expressive. */
export const getHomepageDiscovery = getDiscoveryFeed;
