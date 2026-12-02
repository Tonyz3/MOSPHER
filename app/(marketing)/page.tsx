import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Fingerprint, ShieldCheck } from 'lucide-react';
import { CreatorSpotlight } from '@/components/home/creator-spotlight';
import { MarketIntelligence } from '@/components/home/market-intelligence';
import { StandardsLadder } from '@/components/home/standards-ladder';
import { TokenBoard } from '@/components/home/token-board';
import { NewsletterForm } from '@/components/site/newsletter-form';
import { Byline, StoryMini } from '@/components/site/story-card';
import { StoryVisual } from '@/components/site/story-visual';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { SectionHeading } from '@/components/ui/section-heading';
import { creators, mostReadStories } from '@/lib/content/creators';
import { events } from '@/lib/content/events';
import { featuredStory, stories } from '@/lib/content/stories';
import { site } from '@/lib/content/site';
import { formatDate, formatRelative } from '@/lib/format';
import { getMarketSnapshot } from '@/lib/markets';
import { buildMetadata } from '@/lib/seo';
import { getSentiment } from '@/lib/sentiment';
import { getTokenSnapshot } from '@/lib/dexscreener';

export const metadata = buildMetadata({ path: '/' });

const eventStatusTone = {
  developing: 'text-signal border-signal/40',
  confirmed: 'text-up border-up/40',
  resolved: 'text-paper border-line-strong',
  disputed: 'text-down border-down/40',
} as const;

export default async function HomePage() {
  const [snapshot, sentiment, tokens] = await Promise.all([
    getMarketSnapshot(),
    getSentiment(),
    getTokenSnapshot(),
  ]);
  const { assets, mode, updatedAt, global } = snapshot;

  const lead = featuredStory;
  const latest = stories.filter((story) => story.slug !== lead.slug).slice(0, 5);
  const secondary = stories.filter((story) => story.slug !== lead.slug).slice(0, 3);
  const leadEvent = events.find((event) => event.slug === lead.eventSlug) ?? events[0];
  const advancing = assets.filter((asset) => asset.change24h > 0).length;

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
            </span>
            <span>{formatDate(new Date().toISOString())} · {site.edition}</span>
          </div>

          <div className="mt-7 grid gap-10 min-[900px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] min-[900px]:gap-10 lg:gap-12">
            <div>
              <h1 className="max-w-4xl font-display text-[clamp(2.6rem,5.2vw,4.3rem)] leading-[0.98] tracking-[-0.025em] text-paper">
                <Link href={`/news/${lead.slug}`} className="transition-colors hover:text-signal">
                  {lead.title}
                </Link>
              </h1>

              <p className="mt-5 max-w-2xl font-display text-[clamp(1.05rem,1.6vw,1.25rem)] leading-[1.45] text-paper-dim">
                {lead.dek}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Byline story={lead} />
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
                <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-paper-dim">
                  Latest
                </h2>
                <Link
                  href="/news"
                  className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-signal"
                >
                  All stories <ArrowUpRight size={11} />
                </Link>
              </div>

              <div>
                {latest.map((story) => (
                  <StoryMini key={story.slug} story={story} />
                ))}
              </div>

              <Link
                href={`/events#${leadEvent.slug}`}
                className="group mt-5 block border border-line bg-panel/50 p-4 transition-colors hover:border-line-strong"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-signal">
                    Event watch
                  </span>
                  <ArrowUpRight size={12} className="text-faint group-hover:text-signal" />
                </div>
                <p className="mt-2 font-display text-[1.15rem] leading-snug text-paper group-hover:text-signal">
                  {leadEvent.title}
                </p>
                <p className="mt-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {leadEvent.timeline.length} dated entries · {leadEvent.sourceCount} sources
                </p>
              </Link>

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
                        <span className="text-[12px] leading-snug text-paper-dim group-hover:text-signal">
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
      <section className="shell py-12 lg:py-16">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.18em] text-paper-dim">
            From the desk
          </h2>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            Updated {formatRelative(updatedAt)}
          </span>
        </div>

        <div className="mt-6 grid gap-8 md:grid-cols-3">
          {secondary.map((story, index) => (
            <Reveal key={story.slug} delay={index * 70} as="article">
              <article className="group relative">
                <StoryVisual
                  slug={story.slug}
                  category={story.category}
                  showLabel={false}
                  className="aspect-[16/9] w-full transition-colors group-hover:border-line-strong"
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-signal">
                    {story.category}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    {formatRelative(story.publishedAt)}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-[1.4rem] leading-[1.12] text-paper group-hover:text-signal">
                  <Link href={`/news/${story.slug}`} className="after:absolute after:inset-0">
                    {story.title}
                  </Link>
                </h3>
                <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-muted">{story.dek}</p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    {story.author.name}
                  </span>
                  <span className="text-faint">·</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    {story.readMinutes} min
                  </span>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {stories.length} reports · {advancing} of {assets.length} tracked assets advancing
          </p>
          <Button href="/news" variant="ghost" className="text-[11px]">
            Browse the wire
            <ArrowRight size={13} />
          </Button>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Market intelligence                                               */}
      {/* ---------------------------------------------------------------- */}
      <MarketIntelligence
        assets={assets}
        mode={mode}
        global={global}
        sentiment={sentiment}
        updatedAt={updatedAt}
      />

      {/* ---------------------------------------------------------------- */}
      {/* Events                                                            */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-14 lg:py-20">
        <Reveal>
          <SectionHeading
            eyebrow="Event intelligence"
            index="01"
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

        <div className="mt-8 grid gap-px bg-line md:grid-cols-2">
          {events.slice(0, 4).map((event) => (
            <Reveal key={event.slug} as="article" className="bg-ink">
              <Link
                href={`/events#${event.slug}`}
                className="group flex h-full flex-col p-5 transition-colors hover:bg-panel/50"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] ${
                      eventStatusTone[event.status]
                    }`}
                  >
                    {event.status}
                  </span>
                  <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {event.timeline.length} entries · {event.sourceCount} sources
                  </span>
                </div>
                <h3 className="mt-4 font-display text-[1.4rem] leading-tight text-paper group-hover:text-signal">
                  {event.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted">
                  {event.summary}
                </p>
                <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
                  <span className="mt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    {event.assets.join(' · ')}
                  </span>
                  <ArrowUpRight
                    size={13}
                    className="mt-3 text-faint group-hover:text-signal"
                  />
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
              index="02"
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

          <Reveal delay={90} className="mt-8">
            <TokenBoard snapshot={tokens} />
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
            index="03"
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

        <Reveal delay={90} className="mt-8">
          <CreatorSpotlight creators={creators.slice(0, 3)} />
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
              index="04"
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
          <Reveal delay={90} className="mt-8">
            <StandardsLadder />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Newsletter                                                        */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-14 lg:py-20">
        <Reveal>
          <div className="grid gap-8 border border-line bg-panel/40 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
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
              <NewsletterForm />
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
          <span>Prices: CoinGecko · Tokens: DexScreener · Sentiment: Alternative.me</span>
        </div>
      </section>
    </>
  );
}
