import Link from 'next/link';
import { ArrowUpRight, Info, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/site/page-header';
import { SectionHeading } from '@/components/ui/section-heading';
import { Delta } from '@/components/ui/delta';
import { VerificationBadge } from '@/components/ui/verification-badge';
import {
  EventStateBadge,
  EventVerificationBadge,
} from '@/components/events/event-badges';
import { getDiscoveryFeed } from '@/lib/discovery/data';
import { topics } from '@/lib/content/topics';
import { formatCompact, formatCurrency, formatDate, formatRelative } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';
import type {
  RankedAsset,
  RankedCreator,
  RankedEvent,
  RankedStory,
  RankedToken,
  RankingSignal,
} from '@/lib/discovery/types';

export const metadata = buildMetadata({
  title: 'Discovery centre',
  description:
    'Transparent discovery across MOSPHER: trending reporting, developing events, market movers, Solana tokens, featured creators and editorial picks — with the ranking method shown.',
  path: '/discover',
});

export const dynamic = 'force-dynamic';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'MO';

const assetHref = (symbol: string) => `/markets/${symbol.toLowerCase()}`;

function SignalList({ signals }: { signals: RankingSignal[] }) {
  return (
    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {signals.map((signal) => (
        <div key={signal.label} className="border border-line bg-ink px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {signal.label}
            </dt>
            <dd className="font-mono text-[9px] text-paper-dim">
              {signal.value === null ? 'n/a' : `${Math.round(signal.value * 100)}%`}
            </dd>
          </div>
          <dd className="mt-1 text-[11px] leading-snug text-muted">{signal.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function StoryCard({ ranked, index }: { ranked: RankedStory; index: number }) {
  const { story } = ranked;
  return (
    <article className="group flex flex-col border border-line bg-ink-raised p-5 transition-colors hover:border-line-strong">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] tracking-[0.16em] text-signal">
          {String(index + 1).padStart(2, '0')}
        </span>
        <VerificationBadge status={story.verification} withTooltip={false} />
      </div>
      <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
        {story.category} · {formatRelative(story.publishedAt)} · {story.sources.length} sources
      </p>
      <h3 className="mt-2 text-balance font-display text-[1.55rem] leading-[1.08] tracking-[-0.01em] text-paper group-hover:text-signal">
        <Link href={`/news/${story.slug}`}>{story.title}</Link>
      </h3>
      <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-muted">{story.dek}</p>
      <p className="mt-3 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
        {story.author.name} · {story.readMinutes} min read
      </p>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer list-none font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper">
          Why this rank — {ranked.basis}
        </summary>
        <div className="mt-3">
          <SignalList signals={ranked.signals} />
        </div>
      </details>
    </article>
  );
}

function EventCard({ ranked, index }: { ranked: RankedEvent; index: number }) {
  const { event } = ranked;
  return (
    <article className="border border-line bg-ink-raised p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-[0.16em] text-signal">
            {String(index + 1).padStart(2, '0')}
          </span>
          <EventStateBadge state={event.state} />
          <EventVerificationBadge status={event.verification} withTooltip={false} />
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          Updated {formatDate(event.updatedAt)}
        </span>
      </div>
      <h3 className="mt-3 font-display text-[1.35rem] leading-[1.1] text-paper">
        <Link href={`/events/${event.slug}`} className="transition-colors hover:text-signal">
          {event.title}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
        {event.description}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
        <span>
          {event.timelineCount} entries · {event.sourceCount} sources ·{' '}
          {event.relatedCount} reports
        </span>
        <details className="open:basis-full">
          <summary className="cursor-pointer list-none text-signal/80 hover:text-signal">
            Signals
          </summary>
          <div className="mt-3">
            <SignalList signals={ranked.signals} />
          </div>
        </details>
      </div>
    </article>
  );
}

function AssetRow({ ranked, index }: { ranked: RankedAsset; index: number }) {
  const { asset } = ranked;
  return (
    <li>
      <Link
        href={assetHref(asset.symbol)}
        className="group grid grid-cols-1 items-center gap-3 border-b border-line px-1 py-3 transition-colors hover:bg-panel/50 sm:grid-cols-[28px_minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]"
      >
        <span className="font-mono text-[9px] text-signal">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="min-w-0">
          <span className="block font-mono text-[10px] tracking-[0.1em] text-signal">
            {asset.symbol}
          </span>
          <span className="block truncate text-[12.5px] text-paper group-hover:text-signal">
            {asset.name}
          </span>
        </span>
        <span className="text-right font-mono text-[12px] text-paper sm:text-left">
          {formatCurrency(asset.price)}
        </span>
        <Delta value={asset.change24h} />
        <span className="hidden text-right font-mono text-[10px] text-faint sm:block">
          ${formatCompact(asset.volume24h)} vol
        </span>
      </Link>
    </li>
  );
}

function TokenRow({ ranked, index }: { ranked: RankedToken; index: number }) {
  const { token } = ranked;
  return (
    <li className="border-b border-line py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="flex items-baseline gap-2">
          <span className="font-mono text-[9px] text-signal">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="font-mono text-[10px] tracking-[0.1em] text-signal">{token.symbol}</span>
          <span className="text-[12.5px] text-paper">{token.name}</span>
        </span>
        <span className="flex items-center gap-3">
          <span className="font-mono text-[11px] text-paper">{formatCurrency(token.priceUsd)}</span>
          <Delta value={token.change24h} />
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-7 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {token.dex} · ${formatCompact(token.liquidityUsd)} liquidity · $
            {formatCompact(token.volume24h)} vol
          </span>
          <a
            href={token.pairUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-signal transition-colors hover:text-paper"
            aria-label={`Open ${token.symbol} on DexScreener`}
          >
            DEX <ArrowUpRight size={9} />
          </a>
        </span>
        {token.relatedStory ? (
          <Link
            href={`/news/${token.relatedStory.slug}`}
            className="max-w-[34ch] truncate text-signal transition-colors hover:text-paper"
          >
            Coverage: {token.relatedStory.title}
          </Link>
        ) : (
          <span>No MOSPHER coverage attached</span>
        )}
      </div>
    </li>
  );
}

function CreatorCard({ ranked }: { ranked: RankedCreator }) {
  const { creator } = ranked;
  return (
    <article className="border border-line bg-ink-raised p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[11px] text-paper-dim">
          {initials(creator.displayName)}
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          {creator.verification === 'verified' ? 'Verified profile' : 'Public profile'}
        </span>
      </div>
      <h3 className="mt-4 text-[15px] font-medium text-paper">
        <Link href={`/creators/${creator.username}`} className="transition-colors hover:text-signal">
          {creator.displayName}
        </Link>
      </h3>
      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-signal">
        {creator.expertise ?? (creator.role === 'editor' ? 'Editor' : 'Contributor')}
      </p>
      <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-muted">{creator.bio}</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
        {[
          { term: 'Reports', value: String(creator.publishedCount) },
          { term: 'Sources', value: String(creator.sourceCount) },
          {
            term: 'Latest',
            value: creator.latestPublishedAt ? formatDate(creator.latestPublishedAt) : '—',
          },
        ].map((stat) => (
          <div key={stat.term}>
            <dt className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {stat.term}
            </dt>
            <dd className="tnum mt-1 font-mono text-[11px] text-paper-dim">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <details className="mt-3 border-t border-line pt-3">
        <summary className="cursor-pointer list-none font-mono text-[8px] uppercase tracking-[0.12em] text-faint hover:text-paper">
          Why this creator
        </summary>
        <div className="mt-2">
          <SignalList signals={ranked.signals} />
        </div>
      </details>
    </article>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="border border-line bg-panel/30 px-5 py-8">
      <p className="font-display text-xl text-paper">{title}</p>
      <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">{body}</p>
    </div>
  );
}

const weightGroups = [
  { key: 'story', label: 'Trending stories' },
  { key: 'event', label: 'Developing events' },
  { key: 'asset', label: 'Market movers' },
  { key: 'token', label: 'Solana tokens' },
  { key: 'creator', label: 'Creators' },
] as const;

const weightLabels: Record<string, string> = {
  recency: 'Recency',
  readership: 'Readership',
  engagement: 'Engagement',
  quality: 'Source quality',
  event: 'Event activity',
  timeline: 'Timeline',
  sources: 'Sources',
  related: 'Linked reporting',
  ongoing: 'Still developing',
  marketCap: 'Market cap',
  volume: '24h volume',
  momentum: 'Absolute 24h move',
  frequency: 'Publishing frequency',
  consistency: 'Consistency',
};

const notices = [
  { key: 'readership', label: 'Readership' },
  { key: 'market', label: 'Market data' },
  { key: 'tokens', label: 'Token data' },
  { key: 'editorial', label: 'Editorial picks' },
] as const;

export default async function DiscoverPage() {
  const feed = await getDiscoveryFeed();
  const activeNotices: { key: string; label: string; message: string }[] = [];
  for (const notice of notices) {
    const message = feed.notices[notice.key];
    if (message) activeNotices.push({ ...notice, message });
  }

  return (
    <>
      <PageHeader
        eyebrow="Discovery centre"
        index="00"
        title={
          <>
            The record,
            <br />
            <em className="italic text-signal">ranked in the open.</em>
          </>
        }
        description="Trending reporting, developing events, market context, Solana pairs and the people behind the work. Every list states what it measures — and what it refuses to treat as proof."
        aside={
          <dl className="grid grid-cols-3 gap-5 border-t border-line pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            {[
              { term: 'Reports', value: feed.stories.length },
              { term: 'Events', value: feed.events.length },
              { term: 'Creators', value: feed.creators.length },
            ].map((stat) => (
              <div key={stat.term}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                  {stat.term}
                </dt>
                <dd className="tnum mt-1.5 font-display text-3xl leading-none text-paper">
                  {String(stat.value).padStart(2, '0')}
                </dd>
              </div>
            ))}
          </dl>
        }
      />

      {activeNotices.length > 0 && (
        <div className="border-b border-line bg-panel/40">
          <div className="shell flex flex-wrap gap-x-8 gap-y-2 py-3">
            {activeNotices.map((notice) => (
              <p
                key={notice.key}
                className="flex max-w-3xl items-start gap-2 text-[11.5px] leading-relaxed text-muted"
              >
                <Info size={12} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
                <span>
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
                    {notice.label} ·{' '}
                  </span>
                  {notice.message}
                </span>
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Trending reporting */}
      <section className="shell py-12 lg:py-16">
        <SectionHeading
          eyebrow="Trending reporting"
          index="01"
          title={
            <>
              Ranked by the record,
              <br />
              <em className="italic">not the price.</em>
            </>
          }
          description="Recency, recorded readership, reader engagement, source quality and linked event activity. Sponsored placements are excluded from this list entirely."
          action={
            <Link
              href="/news"
              className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
            >
              All reports <ArrowUpRight size={13} className="text-signal" />
            </Link>
          }
        />
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {feed.stories.slice(0, 6).map((ranked, index) => (
            <StoryCard key={ranked.story.slug} ranked={ranked} index={index} />
          ))}
        </div>
        {feed.stories.length === 0 && (
          <div className="mt-8">
            <EmptyState
              title="No reporting is ranked yet."
              body="Trending needs at least one published, non-retracted report. Sponsored stories never appear here."
            />
          </div>
        )}
      </section>

      {/* Editorial picks */}
      <section className="border-y border-line bg-ink-raised/50">
        <div className="shell py-12 lg:py-16">
          <SectionHeading
            eyebrow="Editorial picks"
            index="02"
            title={
              <>
                Chosen by a person.
                <br />
                <em className="italic">Labelled as such.</em>
              </>
            }
            description="Separate from the algorithmic lists. Only an authorised MOSPHER editor can add a pick, only a published story can be picked, and a sponsored story can never be one. The note is the editor's own."
            action={
              <Link
                href="/standards"
                className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
              >
                Editorial standards <ArrowUpRight size={13} className="text-signal" />
              </Link>
            }
          />
          {feed.editorialPicks.length > 0 ? (
            <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {feed.editorialPicks.map(({ pick, story }) => (
                <article
                  key={pick.id}
                  className="flex flex-col border border-signal/30 bg-signal-soft/40 p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="border border-signal/40 bg-ink/60 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                      Editorial pick
                    </span>
                    <VerificationBadge status={story.verification} withTooltip={false} />
                  </div>
                  <h3 className="mt-3 font-display text-[1.5rem] leading-[1.1] text-paper">
                    <Link href={`/news/${story.slug}`} className="transition-colors hover:text-signal">
                      {story.title}
                    </Link>
                  </h3>
                  <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
                    {story.dek}
                  </p>
                  {pick.note && (
                    <blockquote className="mt-4 border-l-2 border-signal/50 pl-3 font-display text-[1.05rem] italic leading-snug text-paper-dim">
                      “{pick.note}”
                    </blockquote>
                  )}
                  <p className="mt-auto pt-4 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
                    {story.category} · {formatRelative(story.publishedAt)} · {story.author.name}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-8">
              <EmptyState
                title="No editorial picks are active."
                body={
                  feed.notices.editorial ??
                  'Picks are optional and always manual. The algorithmic lists above stay independent of them.'
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* Developing events */}
      <section className="shell py-12 lg:py-16">
        <SectionHeading
          eyebrow="Developing events"
          index="03"
          title={
            <>
              Ongoing threads,
              <br />
              <em className="italic">with dated entries.</em>
            </>
          }
          description="Recency, timeline depth, source count, linked reporting and whether the record is still open. Market movement never determines an event's place or its verification state."
          action={
            <Link
              href="/events"
              className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
            >
              Event tracker <ArrowUpRight size={13} className="text-signal" />
            </Link>
          }
        />
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {feed.events.slice(0, 4).map((ranked, index) => (
            <EventCard key={ranked.event.slug} ranked={ranked} index={index} />
          ))}
        </div>
        {feed.events.length === 0 && (
          <div className="mt-8">
            <EmptyState
              title="No developing events are open."
              body="Completed records remain in the event tracker. A new event appears here once it is published with at least one dated entry."
            />
          </div>
        )}
      </section>

      {/* Markets and tokens */}
      <section className="border-y border-line bg-ink-raised/50">
        <div className="shell grid grid-cols-1 gap-10 py-12 lg:grid-cols-2 lg:gap-12 lg:py-16">
          <div>
            <SectionHeading
              eyebrow="Market movers"
              index="04"
              title={
                <>
                  Size and activity,
                  <br />
                  <em className="italic">not a verdict.</em>
                </>
              }
              description="Relative market cap, 24-hour volume and the absolute 24-hour move. This is market context, never evidence that a report is true or false."
            />
            {feed.availability.market ? (
              <ul className="mt-6 border-t border-line">
                {feed.assets.slice(0, 6).map((ranked, index) => (
                  <AssetRow key={ranked.asset.symbol} ranked={ranked} index={index} />
                ))}
              </ul>
            ) : (
              <div className="mt-6">
                <EmptyState
                  title="Live market data is unavailable."
                  body={
                    feed.notices.market ??
                    'No movers are ranked from sample values. The labelled market snapshot remains available.'
                  }
                />
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              <span>
                CoinGecko · {feed.mode.market === 'live' ? 'live' : 'sample'}
              </span>
              <Link href="/markets" className="text-signal hover:text-paper">
                Market snapshot
              </Link>
            </div>
          </div>

          <div>
            <SectionHeading
              eyebrow="Trending Solana tokens"
              index="05"
              title={
                <>
                  Liquidity first,
                  <br />
                  <em className="italic">promotion never.</em>
                </>
              }
              description="The desk-curated watchlist ranked by pair liquidity, 24-hour volume, market cap and absolute move. No newly promoted micro-caps and no paid token placements."
            />
            {feed.availability.tokens ? (
              <ul className="mt-6 border-t border-line">
                {feed.tokens.slice(0, 6).map((ranked, index) => (
                  <TokenRow key={ranked.token.address} ranked={ranked} index={index} />
                ))}
              </ul>
            ) : (
              <div className="mt-6">
                <EmptyState
                  title="Live token data is unavailable."
                  body={
                    feed.notices.tokens ??
                    'No Solana token ranking is produced from fixture values.'
                  }
                />
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              <span>
                DexScreener · {feed.mode.tokens === 'live' ? 'live' : 'fixture'} ·{' '}
                {feed.mode.tokenSource}
              </span>
              <Link href="/markets#tokens" className="text-signal hover:text-paper">
                Token watchlist
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Creators */}
      <section className="shell py-12 lg:py-16">
        <SectionHeading
          eyebrow="Featured creators"
          index="06"
          title={
            <>
              Reputation from work,
              <br />
              <em className="italic">not follower counts.</em>
            </>
          }
          description="Desk-selected public profiles, backed by publishing frequency, recorded readership, engagement, consistency and the source trail across published work."
          action={
            <Link
              href="/creators"
              className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
            >
              Creator directory <ArrowUpRight size={13} className="text-signal" />
            </Link>
          }
        />
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {feed.featuredCreators.map((creator) => {
            const ranked = feed.creators.find(
              (candidate) => candidate.creator.username === creator.username,
            );
            return ranked ? (
              <CreatorCard key={creator.username} ranked={ranked} />
            ) : (
              <article key={creator.username} className="border border-line bg-ink-raised p-5">
                <h3 className="text-[15px] font-medium text-paper">
                  <Link href={`/creators/${creator.username}`}>{creator.displayName}</Link>
                </h3>
                <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-signal">
                  {creator.expertise ?? 'Contributor'}
                </p>
                <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-muted">
                  {creator.bio}
                </p>
              </article>
            );
          })}
        </div>
        {feed.featuredCreators.length === 0 && (
          <div className="mt-8">
            <EmptyState
              title="No creator profiles are featured yet."
              body="The public directory still lists every contributor with published work. An editor can feature a profile from the studio."
            />
          </div>
        )}
      </section>

      {/* Desks */}
      <section className="border-t border-line">
        <div className="shell py-12 lg:py-16">
          <SectionHeading
            eyebrow="Browse by desk"
            index="07"
            title={
              <>
                The same desks,
                <br />
                <em className="italic">one taxonomy.</em>
              </>
            }
            description="Discovery reuses the publication's existing desks rather than inventing a parallel category system. Every desk links to its archive, its reports and the events attached to it."
            action={
              <Link
                href="/news"
                className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
              >
                All stories <ArrowUpRight size={13} className="text-signal" />
              </Link>
            }
          />
          <div className="mt-8 grid grid-cols-1 gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            {topics.map((topic) => (
              <Link
                key={topic.slug}
                href={`/topic/${topic.slug}`}
                className="group flex flex-col justify-between gap-4 bg-ink p-5 transition-colors hover:bg-ink-raised"
              >
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                    {topic.category}
                  </p>
                  <p className="mt-2 font-display text-[1.4rem] leading-none text-paper group-hover:text-signal">
                    {topic.label}
                  </p>
                  <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-muted">
                    {topic.description}
                  </p>
                </div>
                <span className="flex items-center justify-between border-t border-line pt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  Open desk
                  <ArrowUpRight size={11} className="transition-colors group-hover:text-signal" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Methodology */}
      <section id="methodology" className="border-t border-line bg-ink-raised/60">
        <div className="shell py-12 lg:py-16">
          <SectionHeading
            eyebrow="Methodology"
            index="08"
            title={
              <>
                Every weight,
                <br />
                <em className="italic">on the page.</em>
              </>
            }
            description="The scoring model is deterministic and configurable by operators. Missing data lowers coverage rather than inventing a zero. The same inputs and weights always produce the same order."
            action={
              <Link
                href="/standards"
                className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
              >
                Standards <ArrowUpRight size={13} className="text-signal" />
              </Link>
            }
          />

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {weightGroups.map((group) => {
              const weights = feed.weights[group.key] as Record<string, number>;
              return (
                <div key={group.key} className="border border-line bg-ink p-4">
                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-signal">
                    {group.label}
                  </p>
                  <dl className="mt-3 space-y-1.5">
                    {Object.entries(weights).map(([key, value]) => (
                      <div key={key} className="flex items-baseline justify-between gap-3">
                        <dt className="text-[11px] text-muted">{weightLabels[key] ?? key}</dt>
                        <dd className="tnum font-mono text-[10px] text-paper-dim">
                          {Math.round(value * 100)}%
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-line pt-6 md:grid-cols-3">
            {[
              {
                title: 'Sponsored content is never organic',
                body: 'Paid placements keep their label, are excluded from algorithmic trending, and cannot become an editorial pick.',
              },
              {
                title: 'Price is context, not evidence',
                body: 'Token price and volume describe market activity. They are never used to claim a report is true, and no causal link between a story and a price move is asserted.',
              },
              {
                title: 'No manufactured engagement',
                body: 'Readership comes only from the privacy-preserving view store. When it cannot be read, the model renormalises and says so instead of inventing numbers.',
              },
            ].map((rule) => (
              <div key={rule.title} className="border-l-2 border-signal/40 pl-3">
                <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-paper">
                  <ShieldCheck size={11} className="text-signal" />
                  {rule.title}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{rule.body}</p>
              </div>
            ))}
          </div>

          <p className="mt-6 font-mono text-[8.5px] uppercase leading-relaxed tracking-[0.1em] text-faint">
            Sources: published MOSPHER records · CoinGecko market data · DexScreener Solana pairs ·
            privacy-preserving publication views. Generated {formatDate(feed.generatedAt)}. Weights
            can be overridden server-side with MOSPHER_DISCOVERY_WEIGHTS; the values shown are the
            ones in force for this render.
          </p>
        </div>
      </section>
    </>
  );
}
