import type { EventSummary } from '@/lib/events/types';
import type { CreatorPublicProfile } from '@/lib/publishing/types';
import type { MarketAsset, MarketMode, Story, Token, Verification } from '@/lib/types';
import type {
  CreatorActivity,
  RankedAsset,
  RankedCreator,
  RankedEvent,
  RankedStory,
  RankedToken,
  RankingSignal,
  RankingWeights,
  StoryViewTotal,
} from '@/lib/discovery/types';

/**
 * Transparent, deterministic trending signals.
 *
 * Every score is a weighted mix of observable inputs. No signal is treated as
 * proof: price movement is never evidence that a report is true, sponsored
 * placements are excluded from algorithmic story rankings, and missing data is
 * reported as missing rather than replaced with a fabricated zero.
 */

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  story: { recency: 0.34, readership: 0.24, engagement: 0.14, quality: 0.16, event: 0.12 },
  event: { recency: 0.34, timeline: 0.2, sources: 0.16, related: 0.16, ongoing: 0.14 },
  asset: { marketCap: 0.35, volume: 0.35, momentum: 0.3 },
  token: { liquidity: 0.38, volume: 0.3, marketCap: 0.2, momentum: 0.12 },
  creator: { frequency: 0.3, readership: 0.25, engagement: 0.15, consistency: 0.2, sources: 0.1 },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const normaliseGroup = <T extends Record<string, number>>(input: unknown, defaults: T): T => {
  if (!isRecord(input)) return defaults;
  const next = { ...defaults } as Record<string, number>;
  for (const key of Object.keys(defaults)) {
    const candidate = input[key];
    if (finite(candidate) && candidate >= 0) next[key] = candidate;
  }
  const total = Object.values(next).reduce((sum, value) => sum + value, 0);
  if (total <= 0) return defaults;
  for (const key of Object.keys(next)) next[key] = next[key] / total;
  return next as T;
};

/**
 * Optional JSON override, e.g.
 * MOSPHER_DISCOVERY_WEIGHTS='{"story":{"recency":0.5,"readership":0.2}}'
 * Missing keys inherit the defaults and each group is renormalised to 1.
 */
export const readRankingWeights = (
  env: Record<string, string | undefined> = process.env,
): RankingWeights => {
  const raw = env.MOSPHER_DISCOVERY_WEIGHTS;
  if (!raw) return DEFAULT_RANKING_WEIGHTS;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed)) return DEFAULT_RANKING_WEIGHTS;
    return {
      story: normaliseGroup(parsed.story, DEFAULT_RANKING_WEIGHTS.story),
      event: normaliseGroup(parsed.event, DEFAULT_RANKING_WEIGHTS.event),
      asset: normaliseGroup(parsed.asset, DEFAULT_RANKING_WEIGHTS.asset),
      token: normaliseGroup(parsed.token, DEFAULT_RANKING_WEIGHTS.token),
      creator: normaliseGroup(parsed.creator, DEFAULT_RANKING_WEIGHTS.creator),
    };
  } catch {
    return DEFAULT_RANKING_WEIGHTS;
  }
};

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const logNorm = (value: number, max: number) => {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (!Number.isFinite(max) || max <= 0) return 0;
  return clamp(Math.log1p(value) / Math.log1p(max));
};

const recency = (date: string | undefined, now: Date, halfLifeHours: number) => {
  if (!date) return 0;
  const time = new Date(date).getTime();
  if (!Number.isFinite(time)) return 0;
  const hours = (now.getTime() - time) / 3_600_000;
  if (hours <= 0) return 1;
  return clamp(Math.pow(0.5, hours / halfLifeHours));
};

const ageLabel = (date: string | undefined, now: Date) => {
  if (!date) return 'date unavailable';
  const hours = (now.getTime() - new Date(date).getTime()) / 3_600_000;
  if (!Number.isFinite(hours)) return 'date unavailable';
  if (hours < 1) return 'in the last hour';
  if (hours < 24) return `${Math.round(hours)}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
};

const verificationQuality: Record<Verification, number> = {
  verified: 1,
  corrected: 0.72,
  unverified: 0.5,
  disputed: 0.28,
  retracted: 0,
};

const maxOf = (values: number[]) => values.reduce((max, value) => (value > max ? value : max), 0);

const weighted = (
  signals: { value: number | null; weight: number }[],
) => {
  let totalWeight = 0;
  let total = 0;
  for (const signal of signals) {
    if (signal.value === null) continue;
    total += signal.value * signal.weight;
    totalWeight += signal.weight;
  }
  return totalWeight > 0 ? total / totalWeight : 0;
};

const storyBasis = (readershipAvailable: boolean) =>
  readershipAvailable
    ? 'Recency · readership · engagement · source quality · event activity'
    : 'Recency · source quality · event activity (readership unavailable)';

export interface EventActivity {
  timeline: number;
  related: number;
  sources: number;
}

export const rankStories = (input: {
  stories: Story[];
  viewsBySlug?: Map<string, StoryViewTotal>;
  viewTrackingAvailable?: boolean;
  eventActivityBySlug?: Map<string, EventActivity>;
  weights?: RankingWeights['story'];
  now?: Date;
  limit?: number;
}): RankedStory[] => {
  const now = input.now ?? new Date();
  const weights = input.weights ?? DEFAULT_RANKING_WEIGHTS.story;
  const tracking = Boolean(input.viewTrackingAvailable);
  const views = input.viewsBySlug ?? new Map<string, StoryViewTotal>();

  const eligible = input.stories.filter(
    (story) => !story.sponsored && story.verification !== 'retracted',
  );
  const maxViews = maxOf([...views.values()].map((entry) => entry.views));
  const maxReaders = maxOf([...views.values()].map((entry) => entry.uniqueReaders));
  const maxSources = maxOf(eligible.map((story) => story.sources.length));
  const maxEvent = maxOf(
    [...(input.eventActivityBySlug?.values() ?? [])].map(
      (activity) => activity.timeline + activity.related,
    ),
  );

  const ranked = eligible.map((story) => {
    const readership = tracking ? views.get(story.slug) : undefined;
    const event = story.eventSlug ? input.eventActivityBySlug?.get(story.eventSlug) : undefined;
    const recencyValue = recency(story.publishedAt, now, 72);
    const qualityValue =
      verificationQuality[story.verification] * 0.62 +
      logNorm(story.sources.length, maxSources || 1) * 0.28 +
      (story.corrections?.length ? 0.04 : 0.1) +
      (story.developing ? 0.04 : 0);
    const readershipValue = readership ? logNorm(readership.views, maxViews || 1) : null;
    const engagementValue =
      readership && readership.views > 0
        ? clamp(readership.uniqueReaders / readership.views) *
          logNorm(readership.uniqueReaders, maxReaders || 1)
        : null;
    const eventValue = event
      ? logNorm(event.timeline + event.related, maxEvent || 1)
      : 0;

    const score = weighted([
      { value: recencyValue, weight: weights.recency },
      { value: readershipValue, weight: weights.readership },
      { value: engagementValue, weight: weights.engagement },
      { value: qualityValue, weight: weights.quality },
      { value: eventValue, weight: weights.event },
    ]);

    const signals: RankingSignal[] = [
      { label: 'Recency', detail: `Published ${ageLabel(story.publishedAt, now)}`, value: recencyValue },
      {
        label: 'Readership',
        detail: readership ? `${readership.views} recorded daily reading sessions` : 'No tracked readership',
        value: readershipValue,
      },
      {
        label: 'Engagement',
        detail: readership
          ? `${readership.uniqueReaders} distinct reader${readership.uniqueReaders === 1 ? '' : 's'}`
          : 'Reader engagement unavailable',
        value: engagementValue,
      },
      {
        label: 'Source quality',
        detail: `${story.sources.length} source${story.sources.length === 1 ? '' : 's'} · ${story.verification}`,
        value: qualityValue,
      },
      {
        label: 'Event activity',
        detail: event
          ? `${event.timeline} dated entries · ${event.related} linked reports`
          : 'No linked event record',
        value: eventValue,
      },
    ];

    return {
      story,
      score: Number(score.toFixed(4)),
      readershipAvailable: Boolean(readership),
      signals,
      basis: storyBasis(Boolean(readership) && tracking),
    } satisfies RankedStory;
  });

  return ranked
    .sort(
      (left, right) =>
        right.score - left.score ||
        new Date(right.story.publishedAt).getTime() - new Date(left.story.publishedAt).getTime(),
    )
    .slice(0, input.limit ?? 10);
};

export const rankEvents = (input: {
  events: EventSummary[];
  weights?: RankingWeights['event'];
  now?: Date;
  limit?: number;
  onlyOngoing?: boolean;
}): RankedEvent[] => {
  const now = input.now ?? new Date();
  const weights = input.weights ?? DEFAULT_RANKING_WEIGHTS.event;
  const eligible = input.onlyOngoing
    ? input.events.filter((event) => event.state === 'ongoing')
    : input.events;
  const maxTimeline = maxOf(eligible.map((event) => event.timelineCount));
  const maxSources = maxOf(eligible.map((event) => event.sourceCount));
  const maxRelated = maxOf(eligible.map((event) => event.relatedCount));

  return eligible
    .map((event) => {
      const recencyValue = recency(event.updatedAt, now, 96);
      const timelineValue = logNorm(event.timelineCount, maxTimeline || 1);
      const sourcesValue = logNorm(event.sourceCount, maxSources || 1);
      const relatedValue = logNorm(event.relatedCount, maxRelated || 1);
      const ongoingValue = event.state === 'ongoing' ? 1 : 0;
      const score = weighted([
        { value: recencyValue, weight: weights.recency },
        { value: timelineValue, weight: weights.timeline },
        { value: sourcesValue, weight: weights.sources },
        { value: relatedValue, weight: weights.related },
        { value: ongoingValue, weight: weights.ongoing },
      ]);

      return {
        event,
        score: Number(score.toFixed(4)),
        signals: [
          { label: 'Recency', detail: `Updated ${ageLabel(event.updatedAt, now)}`, value: recencyValue },
          {
            label: 'Timeline',
            detail: `${event.timelineCount} dated entr${event.timelineCount === 1 ? 'y' : 'ies'}`,
            value: timelineValue,
          },
          {
            label: 'Sources',
            detail: `${event.sourceCount} source${event.sourceCount === 1 ? '' : 's'} across linked reporting`,
            value: sourcesValue,
          },
          {
            label: 'Reporting',
            detail: `${event.relatedCount} linked report${event.relatedCount === 1 ? '' : 's'}`,
            value: relatedValue,
          },
          {
            label: 'State',
            detail: event.state === 'ongoing' ? 'Still developing' : 'Record marked complete',
            value: ongoingValue,
          },
        ],
      } satisfies RankedEvent;
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        new Date(right.event.updatedAt).getTime() - new Date(left.event.updatedAt).getTime(),
    )
    .slice(0, input.limit ?? 8);
};

export const rankAssets = (input: {
  assets: MarketAsset[];
  mode?: MarketMode;
  weights?: RankingWeights['asset'];
  limit?: number;
}): RankedAsset[] => {
  const weights = input.weights ?? DEFAULT_RANKING_WEIGHTS.asset;
  const eligible = input.assets.filter(
    (asset) =>
      Number.isFinite(asset.price) &&
      Number.isFinite(asset.marketCap) &&
      Number.isFinite(asset.volume24h),
  );
  const maxCap = maxOf(eligible.map((asset) => asset.marketCap));
  const maxVolume = maxOf(eligible.map((asset) => asset.volume24h));

  return eligible
    .map((asset) => {
      const capValue = logNorm(asset.marketCap, maxCap || 1);
      const volumeValue = logNorm(asset.volume24h, maxVolume || 1);
      const momentumValue = clamp(Math.abs(asset.change24h) / 10);
      const score = weighted([
        { value: capValue, weight: weights.marketCap },
        { value: volumeValue, weight: weights.volume },
        { value: momentumValue, weight: weights.momentum },
      ]);

      return {
        asset,
        score: Number(score.toFixed(4)),
        signals: [
          {
            label: 'Market cap',
            detail: 'Relative size among tracked assets',
            value: capValue,
          },
          {
            label: '24h volume',
            detail: 'Trading activity, not editorial importance',
            value: volumeValue,
          },
          {
            label: '24h move',
            detail: `${asset.change24h >= 0 ? '+' : ''}${asset.change24h.toFixed(2)}% — context only, never proof of a claim`,
            value: momentumValue,
          },
        ],
      } satisfies RankedAsset;
    })
    .sort((left, right) => right.score - left.score || right.asset.marketCap - left.asset.marketCap)
    .slice(0, input.limit ?? 8);
};

export const rankTokens = (input: {
  tokens: Token[];
  mode?: MarketMode;
  weights?: RankingWeights['token'];
  limit?: number;
}): RankedToken[] => {
  const weights = input.weights ?? DEFAULT_RANKING_WEIGHTS.token;
  const eligible = input.tokens.filter(
    (token) => Number.isFinite(token.priceUsd) && Number.isFinite(token.liquidityUsd),
  );
  const maxLiquidity = maxOf(eligible.map((token) => token.liquidityUsd));
  const maxVolume = maxOf(eligible.map((token) => token.volume24h));
  const maxCap = maxOf(eligible.map((token) => token.marketCap ?? 0));

  return eligible
    .map((token) => {
      const liquidityValue = logNorm(token.liquidityUsd, maxLiquidity || 1);
      const volumeValue = logNorm(token.volume24h, maxVolume || 1);
      const capValue = logNorm(token.marketCap ?? 0, maxCap || 1);
      const momentumValue = clamp(Math.abs(token.change24h) / 10);
      const score = weighted([
        { value: liquidityValue, weight: weights.liquidity },
        { value: volumeValue, weight: weights.volume },
        { value: capValue, weight: weights.marketCap },
        { value: momentumValue, weight: weights.momentum },
      ]);

      return {
        token,
        score: Number(score.toFixed(4)),
        signals: [
          {
            label: 'Liquidity',
            detail: 'Deepest indexed pair for this token',
            value: liquidityValue,
          },
          {
            label: '24h volume',
            detail: 'Trading activity, not a recommendation',
            value: volumeValue,
          },
          {
            label: 'Market cap',
            detail: token.marketCap ? 'DexScreener pair market cap' : 'Not reported',
            value: token.marketCap ? capValue : null,
          },
          {
            label: '24h move',
            detail: `${token.change24h >= 0 ? '+' : ''}${token.change24h.toFixed(2)}% — context only`,
            value: momentumValue,
          },
        ],
      } satisfies RankedToken;
    })
    .sort((left, right) => right.score - left.score || right.token.liquidityUsd - left.token.liquidityUsd)
    .slice(0, input.limit ?? 8);
};

export const rankCreators = (input: {
  creators: CreatorPublicProfile[];
  activityByUsername?: Map<string, CreatorActivity>;
  viewTrackingAvailable?: boolean;
  weights?: RankingWeights['creator'];
  now?: Date;
  limit?: number;
}): RankedCreator[] => {
  const now = input.now ?? new Date();
  const weights = input.weights ?? DEFAULT_RANKING_WEIGHTS.creator;
  const tracking = Boolean(input.viewTrackingAvailable);
  const activity = input.activityByUsername ?? new Map<string, CreatorActivity>();
  const maxPublications = maxOf(input.creators.map((creator) => creator.publishedCount));
  const maxViews = maxOf([...activity.values()].map((entry) => entry.views));
  const maxReaders = maxOf([...activity.values()].map((entry) => entry.uniqueReaders));
  const maxSources = maxOf(input.creators.map((creator) => creator.sourceCount));

  return input.creators
    .map((creator) => {
      const stats = activity.get(creator.username.toLowerCase());
      const publications = Math.max(creator.publishedCount, stats?.publications ?? 0);
      const frequencyValue = logNorm(publications, maxPublications || 1);
      const readershipValue =
        tracking && stats ? logNorm(stats.views, maxViews || 1) : null;
      const engagementValue =
        tracking && stats && stats.views > 0
          ? clamp(stats.uniqueReaders / stats.views) * logNorm(stats.uniqueReaders, maxReaders || 1)
          : null;
      const consistencyValue = stats?.latestPublishedAt
        ? recency(stats.latestPublishedAt, now, 720)
        : creator.latestPublishedAt
          ? recency(creator.latestPublishedAt, now, 720)
          : 0;
      const sourcesValue = logNorm(Math.max(creator.sourceCount, stats?.sources ?? 0), maxSources || 1);
      const score = weighted([
        { value: frequencyValue, weight: weights.frequency },
        { value: readershipValue, weight: weights.readership },
        { value: engagementValue, weight: weights.engagement },
        { value: consistencyValue, weight: weights.consistency },
        { value: sourcesValue, weight: weights.sources },
      ]);

      return {
        creator,
        score: Number(score.toFixed(4)),
        readershipAvailable: Boolean(readershipValue !== null),
        signals: [
          {
            label: 'Frequency',
            detail: `${publications} published report${publications === 1 ? '' : 's'}`,
            value: frequencyValue,
          },
          {
            label: 'Readership',
            detail: stats ? `${stats.views} recorded reading sessions` : 'No tracked readership',
            value: readershipValue,
          },
          {
            label: 'Engagement',
            detail: stats
              ? `${stats.uniqueReaders} reader visits across published work`
              : 'Reader engagement unavailable',
            value: engagementValue,
          },
          {
            label: 'Consistency',
            detail: creator.latestPublishedAt
              ? `Latest report ${ageLabel(creator.latestPublishedAt, now)}`
              : 'No publication date recorded',
            value: consistencyValue,
          },
          {
            label: 'Source trail',
            detail: `${Math.max(creator.sourceCount, stats?.sources ?? 0)} sources across published work`,
            value: sourcesValue,
          },
        ],
        basis: creator.source === 'fixture' ? 'Editorial fixture profile — readership is not tracked.' : storyBasis(Boolean(readershipValue !== null) && tracking),
      } satisfies RankedCreator;
    })
    .sort((left, right) => right.score - left.score || left.creator.displayName.localeCompare(right.creator.displayName))
    .slice(0, input.limit ?? 8);
};
