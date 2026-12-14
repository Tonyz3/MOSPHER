import Link from 'next/link';
import { ArrowUpRight, Fingerprint, ShieldCheck } from 'lucide-react';
import { DiscoverySpotlight } from '@/components/home/discovery-spotlight';
import { FeaturedCreators } from '@/components/home/featured-creators';
import { MarketIntelligence } from '@/components/home/market-intelligence';
import { StandardsLadder } from '@/components/home/standards-ladder';
import { TokenBoard } from '@/components/home/token-board';
import { NewsletterForm } from '@/components/site/newsletter-form';
import { Byline, AssetChips, StoryMini, SponsorshipLabel } from '@/components/site/story-card';
import { StoryVisual } from '@/components/site/story-visual';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { SectionHeading } from '@/components/ui/section-heading';
import { mostReadStories } from '@/lib/content/creators';
import { getDiscoveryFeed } from '@/lib/discovery/data';
import { featuredStory } from '@/lib/content/stories';
import {
  EventStateBadge,
  EventVerificationBadge,
} from '@/components/events/event-badges';
import { getEventSummaries } from '@/lib/events/public';
import { site } from '@/lib/content/site';
import { formatDate, formatRelative } from '@/lib/format';
import { getMarketSnapshot, deriveDeskRecap } from '@/lib/markets';
import { getPublishedStories } from '@/lib/publishing/public';
import { buildMetadata } from '@/lib/seo';
import { getSentiment } from '@/lib/sentiment';
import { getTokenSnapshot } from '@/lib/dexscreener';

export const metadata = buildMetadata({ path: '/' });
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [snapshot, sentiment, tokens, allStories, eventSummaries, discovery] = await Promise.all([
    getMarketSnapshot(),
    getSentiment(),
    getTokenSnapshot(),
    getPublishedStories(),
    getEventSummaries(),
    getDiscoveryFeed(),
  ]);
  const { assets, mode, updatedAt, global, notice, intelligence } = snapshot;
  const recap = deriveDeskRecap({ assets, global, mode });

  const lead =
    allStories.find((story) => story.featured && story.verification !== 'retracted') ??
    allStories[0] ??
    featuredStory;
  const latest = allStories.filter((story) => story.slug !== lead.slug).slice(0, 5);
  const secondary = allStories.filter((story) => story.slug !== lead.slug).slice(0, 3);
  const leadEvent =
    eventSummaries.find((event) => event.slug === lead.eventSlug) ?? eventSummaries[0];
  const advancing = assets.filter((asset) => asset.change24h > 0).length;
  const developingEvents = discovery.events.length
    ? discovery.events.map((ranked) => ranked.event)
    : eventSummaries.filter((event) => event.state === 'ongoing');
  const rankedTokens =
    discovery.availability.tokens && discovery.tokens.length > 0
      ? { ...tokens, tokens: discovery.tokens.map((ranked) => ranked.token) }
      : tokens;

  return (
    <>
      {/* ---------------------------------------------------------------- */}
      {/* Lead                                                              */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-b border-line">
        <div className="shell py-8 lg:py-12">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <span className="flex items-center gap-2 text-signal">
              <span className="h-1 w-1 animate-blink rounded-full bg-signal" aria-hidden="true" />
              Top story · {lead.category}
              {lead.sponsored && <span className="text-faint"> · Sponsored placement</span>}
            </span>
            <span className="flex items-center gap-2">
              <span>{formatDate(new Date().toISOString())}</span>
              <span className="h-3 w-px bg-line" aria-hidden="true" />
              <span>{site.edition}</span>
            </span>
          </div>

          <div className="mt-7 grid gap-10 min-[900px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] min-[900px]:gap-10 lg:gap-12">
            <div>
              <h1 className="max-w-4xl font-display text-[clamp(2.7rem,5.1vw,4.4rem)] leading-[0.95] tracking-[-0.03em] text-paper">
                <Link href={`/news/${lead.slug}`} className="transition-colors hover:text-signal">
                  {lead.title}
                </Link>
              </h1>

              <p className="mt-5 max-w-2xl font-display text-[clamp(1.08rem,1.7vw,1.32rem)] leading-[1.42] text-paper-dim">
                {lead.dek}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Byline story={lead} />
                <SponsorshipLabel story={lead} />
                <span className="text-faint">·</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                  {formatRelative(lead.publishedAt)}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                  {lead.readMinutes} min read
                </span>
                <VerificationBadge status={lead.verification} />
              </div>

              <Link href={`/news/${lead.slug}`} className="group mt-7 block">
                <StoryVisual
                  slug={lead.slug}
                  category={lead.category}
                  showLabel={false}
                  className="aspect-[16/8] w-full transition-colors group-hover:border-line-strong"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-x border-b border-line px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {lead.assets.map((asset) => (
                      <span
                        key={asset}
                        className="rounded-xs border border-line px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] text-muted"
                      >
                        {asset}
                      </span>
                    ))}
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                      {lead.sources.length} sources attached
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-signal">
                    Read the report <ArrowUpRight size={11} />
                  </span>
                </div>
              </Link>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck size={11} className="text-signal" /> No paid coverage
                </span>
                <span className="flex items-center gap-1.5">
                  <Fingerprint size={11} className="text-signal" /> Source trail on every story
                </span>
              </div>
            </div>

            {/* Latest rail ------------------------------------------------ */}
            <aside className="min-[900px]:border-l min-[900px]:border-line min-[900px]:pl-8">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-paper-dim">
                  <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
                  Latest
                </h2>
                <div className="flex items-center gap-3">
                  <span className="hidden font-mono text-[8px] uppercase tracking-[0.1em] text-faint sm:inline">
                    {formatRelative(updatedAt)}
                  </span>
                  <Link
                    href="/news"
                    className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-signal"
                  >
                    All stories <ArrowUpRight size={11} />
                  </Link>
                </div>
              </div>

              <div>
                {latest.map((story) => (
                  <StoryMini key={story.slug} story={story} />
                ))}
              </div>

              {leadEvent && (
                <Link
                  href={`/events/${leadEvent.slug}`}
                  className="group mt-5 block border border-line bg-panel/50 p-4 transition-colors hover:border-line-strong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-signal">
                      Event watch
                    </span>
                    <ArrowUpRight size={12} className="text-faint group-hover:text-signal" />
                  </div>
                  <p className="mt-2 font-display text-[1.2rem] leading-snug text-paper group-hover:text-signal">
                    {leadEvent.title}
                  </p>
                  <p className="mt-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {leadEvent.timelineCount} dated entries · {leadEvent.sourceCount} sources
                  </p>
                </Link>
              )}

              <div className="mt-5 border-t border-line pt-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">Most read</p>
                <ol className="mt-2 divide-y divide-line/70">
                  {mostReadStories.map((story, index) => (
                    <li key={story.slug}>
                      <Link
                        href={`/news/${story.slug}`}
                        className="group flex items-baseline gap-3 py-2.5"
                      >
                        <span className="font-mono text-[9px] text-signal">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[12.5px] leading-[1.35] text-paper-dim group-hover:text-signal">
                          {story.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Secondary stories                                                 */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-14 lg:py-20">
        <Reveal>
          <SectionHeading
            eyebrow="Recent reporting"
            index="01"
            title={
              <>
                The desk, <em className="italic">in full.</em>
              </>
            }
            description="Reporting across markets, protocols, policy and the on-chain record — each story carrying its verification state and its source trail."
            action={
              <Button href="/news" variant="outline">
                All reports
                <ArrowUpRight size={14} />
              </Button>
            }
          />
        </Reveal>

        <div className="mt-9 grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
          {secondary.map((story, index) => (
            <Reveal key={story.slug} delay={index * 70} as="article" className="h-full">
              <article className="group relative flex h-full flex-col">
                <div className="flex items-center justify-between border-t border-line pt-2.5">
                  <span className="font-mono text-[9px] tracking-[0.16em] text-signal">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <VerificationBadge status={story.verification} withTooltip={false} />
                </div>

                <StoryVisual
                  slug={story.slug}
                  category={story.category}
                  showLabel={false}
                  className="mt-3 aspect-[16/9] w-full transition-colors group-hover:border-line-strong"
                />

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-signal">
                    {story.category}
                  </span>
                  <span className="h-1 w-1 rounded-full bg-line-strong" aria-hidden="true" />
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    {formatRelative(story.publishedAt)}
                  </span>
                </div>

                <h3 className="mt-2 text-balance font-display text-[1.5rem] leading-[1.1] tracking-[-0.01em] text-paper group-hover:text-signal">
                  <Link href={`/news/${story.slug}`} className="after:absolute after:inset-0">
                    {story.title}
                  </Link>
                </h3>

                <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-muted">
                  {story.dek}
                </p>

                <div className="mt-auto pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                      {story.author.name} · {story.readMinutes} min
                    </span>
                    <AssetChips symbols={story.assets.slice(0, 3)} />
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {allStories.length} reports · {advancing} of {assets.length} tracked assets advancing
          </p>
          <Link
            href="/news"
            className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
          >
            Browse the wire <ArrowUpRight size={13} className="text-signal" />
          </Link>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Discovery centre                                                  */}
      {/* ---------------------------------------------------------------- */}
      <DiscoverySpotlight
        stories={discovery.stories}
        editorialPicks={discovery.editorialPicks}
        assets={discovery.assets}
        tokens={discovery.tokens}
        availability={discovery.availability}
        notices={discovery.notices}
      />

      {/* ---------------------------------------------------------------- */}
      {/* Market intelligence                                               */}
      {/* ---------------------------------------------------------------- */}
      <MarketIntelligence
        assets={assets}
        mode={mode}
        global={global}
        sentiment={sentiment}
        updatedAt={updatedAt}
        notice={notice}
        intelligence={intelligence}
        recap={recap}
      />

      {/* ---------------------------------------------------------------- */}
      {/* Events                                                            */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-14 lg:py-20">
        <Reveal>
          <SectionHeading
            eyebrow="Event intelligence"
            index="03"
            title={
              <>
                Stories are symptoms.
                <br />
                <em className="italic">Events are the record.</em>
              </>
            }
            description="Each event collects the reporting, the dated entries and the sources behind a developing story — so the timeline stays honest after the headlines move on."
            action={
              <Button href="/events" variant="outline">
                Full tracker
                <ArrowUpRight size={14} />
              </Button>
            }
          />
        </Reveal>

        <div className="mt-9 grid grid-cols-1 gap-px bg-line md:grid-cols-2">
          {developingEvents.slice(0, 4).map((event, index) => (
            <Reveal key={event.slug} as="article" className="bg-ink">
              <Link
                href={`/events/${event.slug}`}
                className="group flex h-full flex-col p-5 transition-colors hover:bg-panel/50 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5">
                    <span className="font-mono text-[9px] tracking-[0.16em] text-signal">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <EventStateBadge state={event.state} />
                    <EventVerificationBadge
                      status={event.verification}
                      withTooltip={false}
                    />
                  </span>
                  <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    Updated {formatDate(event.updatedAt)}
                  </span>
                </div>

                <h3 className="mt-4 max-w-[26ch] text-balance font-display text-[1.5rem] leading-[1.08] tracking-[-0.01em] text-paper group-hover:text-signal">
                  {event.title}
                </h3>
                <p className="mt-2.5 line-clamp-2 max-w-[52ch] text-[13px] leading-relaxed text-muted">
                  {event.description}
                </p>

                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                      {event.timelineCount} entries · {event.sourceCount} sources ·{' '}
                      {event.assets.join(' · ')}
                    </span>
                    <ArrowUpRight
                      size={13}
                      className="shrink-0 text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal"
                    />
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Tokens                                                            */}
      {/* ---------------------------------------------------------------- */}
      <section id="tokens" className="border-y border-line bg-ink-raised/60">
        <div className="shell py-14 lg:py-20">
          <Reveal>
            <SectionHeading
              eyebrow="On-chain discovery"
              index="04"
              title={
                <>
                  Tokens with <em className="italic">real pairs</em> behind them.
                </>
              }
              description="A curated Solana watchlist built from DexScreener pairs — price, liquidity and venue, joined to the MOSPHER reporting that covers each one. No newly promoted micro-caps, no token promotions."
              action={
                <Button href="/markets" variant="outline">
                  Market snapshot
                  <ArrowUpRight size={14} />
                </Button>
              }
            />
          </Reveal>

          <Reveal delay={90} className="mt-9">
            <TokenBoard snapshot={rankedTokens} />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Creators                                                          */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-14 lg:py-20">
        <Reveal>
          <SectionHeading
            eyebrow="Creator discovery"
            index="05"
            title={
              <>
                The people behind <em className="italic">the record.</em>
              </>
            }
            description="Every byline carries a beat, a source count and a verification rate. Reputation is built from the work and the source trail, not from token holdings or follower numbers."
            action={
              <Button href="/creators" variant="outline">
                Creator programme
                <ArrowUpRight size={14} />
              </Button>
            }
          />
        </Reveal>

        <Reveal delay={90} className="mt-9">
          <FeaturedCreators creators={discovery.featuredCreators.slice(0, 3)} />
        </Reveal>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[12px] leading-relaxed text-muted">
            Publishing with MOSPHER means a verification workflow, dated corrections and revenue
            terms agreed up front. Solana payout rails are in build, not live.
          </p>
          <Link
            href="/creators"
            className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
          >
            How the programme works <ArrowUpRight size={13} className="text-signal" />
          </Link>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Standards                                                         */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-y border-line bg-ink-raised/40">
        <div className="shell py-14 lg:py-16">
          <Reveal>
            <SectionHeading
              eyebrow="Editorial standards"
              index="06"
              title={
                <>
                  Every claim carries <em className="italic">a state.</em>
                </>
              }
              description="Verification describes the factual record at publication. It is not a quality score, and it is never set by a model. Corrections and retractions stay on the record."
              action={
                <Button href="/standards" variant="outline">
                  Full standards
                  <ArrowUpRight size={14} />
                </Button>
              }
            />
          </Reveal>
          <Reveal delay={90} className="mt-9">
            <StandardsLadder />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Newsletter                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-14 lg:py-20">
        <Reveal>
          <div className="grid grid-cols-1 gap-8 border border-line bg-panel/40 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <span className="eyebrow eyebrow-signal">
                <span className="eyebrow-line" />
                The Sunday brief
              </span>
              <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3rem)] leading-[0.98] text-paper">
                Intelligence moves markets.
                <br />
                <em className="italic text-signal">Get it before the open.</em>
              </h2>
              <p className="mt-3 max-w-md text-[12.5px] leading-relaxed text-muted">
                One email a week: the reports that mattered, the events still open and the numbers
                behind both. Free, and no paid coverage inside it.
              </p>
            </div>
            <div>
              <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
                Free · Weekly · No paid coverage
              </p>
              <NewsletterForm showTitle={false} />
              <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
                Preview build · addresses are stored locally, not sent to a server
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Data attribution                                                  */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
          <span>{site.tagline}</span>
          <span>
            Prices:{' '}
            <a
              href="https://www.coingecko.com"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-line-strong underline-offset-2 transition-colors hover:text-paper"
            >
              CoinGecko
            </a>{' '}
            · Tokens:{' '}
            <a
              href="https://dexscreener.com"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-line-strong underline-offset-2 transition-colors hover:text-paper"
            >
              DexScreener
            </a>{' '}
            · Sentiment:{' '}
            <a
              href="https://alternative.me/crypto/fear-and-greed-index/"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-line-strong underline-offset-2 transition-colors hover:text-paper"
            >
              Alternative.me
            </a>
          </span>
        </div>
      </section>
    </>
  );
}
