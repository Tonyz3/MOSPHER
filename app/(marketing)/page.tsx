import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Fingerprint, Radio, ShieldCheck } from 'lucide-react';
import { Accordion } from '@/components/site/accordion';
import { LeadStory, StoryMini } from '@/components/site/story-card';
import { MarketTable } from '@/components/site/market-table';
import { PricingTable } from '@/components/site/pricing-table';
import { NewsletterForm } from '@/components/site/newsletter-form';
import { SignalOrb } from '@/components/site/signal-orb';
import { SignalChain } from '@/components/home/signal-chain';
import { StudioPreview } from '@/components/home/studio-preview';
import { StandardsLadder } from '@/components/home/standards-ladder';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { SectionHeading } from '@/components/ui/section-heading';
import { events } from '@/lib/content/events';
import { faqs } from '@/lib/content/plans';
import { featuredStory, stories } from '@/lib/content/stories';
import { site } from '@/lib/content/site';
import { formatCompact, formatDateTime, formatTime } from '@/lib/format';
import { getMarketSnapshot } from '@/lib/markets';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({ path: '/' });

const eventStatusTone = {
  developing: 'text-signal border-signal/40',
  confirmed: 'text-up border-up/40',
  resolved: 'text-paper border-line-strong',
  disputed: 'text-down border-down/40',
} as const;

export default async function HomePage() {
  const snapshot = await getMarketSnapshot();
  const { assets, mode, updatedAt } = snapshot;
  const latest = stories.filter((story) => story.slug !== featuredStory.slug).slice(0, 4);
  const leadEvent = events.find((event) => event.slug === featuredStory.eventSlug) ?? events[0];
  const totalCap = assets.reduce((sum, asset) => sum + asset.marketCap, 0);
  const totalVolume = assets.reduce((sum, asset) => sum + asset.volume24h, 0);
  const advancing = assets.filter((asset) => asset.change24h > 0).length;

  return (
    <>
      {/* ---------------------------------------------------------------- */}
      {/* Hero                                                              */}
      {/* ---------------------------------------------------------------- */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 grid-overlay opacity-40" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-40 -top-40 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,rgba(255,74,28,0.10),transparent_65%)]" aria-hidden="true" />

        <div className="shell relative grid items-center gap-12 pb-14 pt-12 lg:grid-cols-[1.12fr_0.88fr] lg:gap-10 lg:pb-20 lg:pt-18">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="eyebrow eyebrow-signal">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-signal" />
                </span>
                The signal behind the market
              </span>
              <span className="hidden font-mono text-[9px] uppercase tracking-[0.16em] text-faint sm:block">
                Iss. 001 / Dec 2026
              </span>
            </div>

            <h1 className="mt-6 font-display text-[clamp(3.4rem,8.4vw,6.2rem)] leading-[0.92] tracking-[-0.03em] text-paper">
              Where news
              <br />
              meets <em className="italic text-signal">markets.</em>
            </h1>

            <p className="mt-6 max-w-md text-[15px] leading-[1.75] text-muted">
              Independent reporting on the stories moving crypto — linked to the assets behind them,
              the events they belong to, and the on-chain record that proves it.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button href="/news" className="group">
                Start reading
                <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </Button>
              <Button href="/markets" variant="outline">
                Explore markets
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={11} className="text-signal" /> No paid coverage
              </span>
              <span className="flex items-center gap-1.5">
                <Fingerprint size={11} className="text-signal" /> Verification on every story
              </span>
              <span className="hidden items-center gap-1.5 sm:flex">
                <Radio size={11} className="text-signal" /> Solana-native
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -left-2 -top-2 h-3 w-3 border-l border-t border-line-strong" aria-hidden="true" />
            <div className="absolute -right-2 -top-2 h-3 w-3 border-r border-t border-line-strong" aria-hidden="true" />
            <div className="absolute -bottom-2 -left-2 h-3 w-3 border-b border-l border-line-strong" aria-hidden="true" />
            <div className="absolute -bottom-2 -right-2 h-3 w-3 border-b border-r border-line-strong" aria-hidden="true" />

            <div className="border border-line bg-[radial-gradient(circle_at_50%_42%,rgba(255,74,28,0.06),transparent_62%),linear-gradient(180deg,rgba(15,15,19,0.9),rgba(6,6,7,0.95))] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
                <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-paper-dim">
                  <Radio size={12} className="text-signal" />
                  Mospher pulse
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                  {formatTime(updatedAt)} UTC
                </span>
              </div>

              <SignalOrb assets={assets} />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                  {assets.length} assets · {events.length} open events
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[8px] uppercase tracking-[0.14em] ${
                    mode === 'live' ? 'border-up/40 text-up' : 'border-line text-faint'
                  }`}
                >
                  <span className={`h-1 w-1 rounded-full ${mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
                  {mode === 'live' ? 'Live data' : 'Sample data'}
                </span>
              </div>
            </div>

            <p className="mt-3 text-right font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {mode === 'live'
                ? 'CoinGecko · 30s cache · USD'
                : 'Illustrative values · Connect CoinGecko for live prices'}
            </p>
          </div>
        </div>

        <div className="shell relative border-t border-line">
          <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              {
                term: 'Independent by design',
                detail: 'Coverage cannot be bought. Sponsored work is labelled and kept out of the wire.',
              },
              {
                term: 'Verified, not asserted',
                detail: 'Every story carries a verification state and a visible source trail.',
              },
              {
                term: 'Market context included',
                detail: 'Assets, events and on-chain records are linked to the reporting that cites them.',
              },
            ].map((item) => (
              <div key={item.term} className="py-5 sm:px-6 sm:first:pl-0 sm:last:pr-0">
                <dt className="flex items-center gap-2 text-[12px] font-medium text-paper">
                  <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
                  {item.term}
                </dt>
                <dd className="mt-1.5 pl-3 text-[11.5px] leading-relaxed text-muted">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* The Wire                                                          */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-16 lg:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="The Wire"
            index="01"
            title={
              <>
                What matters <em className="italic text-signal">right now.</em>
              </>
            }
            description="Reports, analysis and market briefs from the MOSPHER desk — with the assets and events attached."
            action={
              <Button href="/news" variant="outline">
                All stories
                <ArrowUpRight size={14} />
              </Button>
            }
          />
        </Reveal>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.55fr_1fr] lg:gap-12">
          <Reveal>
            <LeadStory story={featuredStory} />
          </Reveal>

          <Reveal delay={120} className="flex flex-col">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">Latest reports</h3>
              <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                <span className="h-1 w-1 animate-blink rounded-full bg-signal" />
                Updating
              </span>
            </div>

            <div className="flex-1">
              {latest.map((story) => (
                <StoryMini key={story.slug} story={story} />
              ))}
            </div>

            <Link
              href={`/events#${leadEvent.slug}`}
              className="group mt-4 block border border-line bg-panel/40 p-4 transition-colors hover:border-line-strong"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
                  Event tracker
                </span>
                <ArrowUpRight size={13} className="text-faint group-hover:text-signal" />
              </div>
              <p className="mt-2 font-display text-[1.2rem] leading-snug text-paper group-hover:text-signal">
                {leadEvent.title}
              </p>
              <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                {leadEvent.timeline.length} entries · {leadEvent.sourceCount} sources
              </p>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Markets                                                           */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-y border-line bg-ink-raised/50">
        <div className="shell py-16 lg:py-20">
          <Reveal>
            <SectionHeading
              eyebrow="Market snapshot"
              index="02"
              title={
                <>
                  The numbers, <em className="italic text-signal">without the noise.</em>
                </>
              }
              description="A focused read on the assets our reporting touches. No price targets, no shilling — just the tape and the context."
              action={
                <Button href="/markets" variant="outline">
                  Open markets
                  <ArrowUpRight size={14} />
                </Button>
              }
            />
          </Reveal>

          <Reveal delay={100} className="mt-8">
            <div className="border border-line bg-ink">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  {[
                    { label: 'Tracked cap', value: `$${formatCompact(totalCap)}` },
                    { label: '24h volume', value: `$${formatCompact(totalVolume)}` },
                    { label: 'Advancing', value: `${advancing} / ${assets.length}` },
                  ].map((stat) => (
                    <div key={stat.label} className="flex items-baseline gap-2">
                      <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                        {stat.label}
                      </span>
                      <span className="tnum font-mono text-[11px] text-paper">{stat.value}</span>
                    </div>
                  ))}
                </div>
                <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                  {formatDateTime(updatedAt)}
                </span>
              </div>
              <div className="px-4 pb-4 pt-2">
                <MarketTable assets={assets} mode={mode} compact />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Signal chain                                                      */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-16 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
          <Reveal>
            <SectionHeading
              eyebrow="How it works"
              index="03"
              title={
                <>
                  One story. <em className="italic text-signal">Many signals.</em>
                </>
              }
              description="A MOSPHER story is not an isolated article. It is linked to the assets it moves and the event it belongs to, so you can follow the thread instead of losing it."
            />
            <ul className="mt-8 space-y-4">
              {[
                {
                  title: 'Reporting you can check',
                  body: 'Sources, verification state and correction history live with the story.',
                },
                {
                  title: 'Assets with the story attached',
                  body: 'Every ticker opens a page showing the reporting around it — not just a chart.',
                },
                {
                  title: 'Events as a running record',
                  body: 'Developing stories are grouped into a dated timeline that survives the news cycle.',
                },
              ].map((item) => (
                <li key={item.title} className="flex gap-4 border-t border-line pt-4">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-signal" aria-hidden="true" />
                  <div>
                    <p className="text-[13px] font-medium text-paper">{item.title}</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-muted">{item.body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Link
              href="/standards"
              className="link-underline mt-7 inline-flex items-center gap-2 text-[12px] text-paper"
            >
              Read the editorial standards <ArrowUpRight size={13} className="text-signal" />
            </Link>
          </Reveal>

          <Reveal delay={120}>
            <SignalChain story={featuredStory} assets={assets} event={leadEvent} />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Events                                                            */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-y border-line">
        <div className="shell py-16 lg:py-20">
          <Reveal>
            <SectionHeading
              eyebrow="Event tracker"
              index="04"
              title={
                <>
                  Stories are symptoms.
                  <br />
                  <em className="italic text-signal">Events are the record.</em>
                </>
              }
              description="Each event collects the reports, the dated entries and the sources behind a developing story — so the timeline stays honest after the headlines move on."
              action={
                <Button href="/events" variant="outline">
                  View tracker
                  <ArrowUpRight size={14} />
                </Button>
              }
            />
          </Reveal>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {events.slice(0, 4).map((event, index) => (
              <Reveal key={event.slug} delay={index * 70} as="article">
                <Link
                  href={`/events#${event.slug}`}
                  className="group flex h-full flex-col border border-line bg-panel/30 p-5 transition-colors hover:border-line-strong hover:bg-panel/60"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] ${
                        eventStatusTone[event.status]
                      }`}
                    >
                      {event.status}
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                      {event.timeline.length} entries
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-[1.45rem] leading-tight text-paper group-hover:text-signal">
                    {event.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted">{event.summary}</p>
                  <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
                    <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                      {event.assets.join(' · ')}
                    </span>
                    <ArrowUpRight size={14} className="text-faint group-hover:text-signal" />
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Creators                                                          */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-16 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <Reveal>
            <SectionHeading
              eyebrow="Creator Studio"
              index="05"
              title={
                <>
                  Publish like a newsroom.
                  <br />
                  <em className="italic text-signal">Get paid like one.</em>
                </>
              }
              description="Independent researchers and desks get the workflow a publication needs: drafts, verification, audience data and revenue splits that settle on-chain."
            />
            <ul className="mt-7 grid gap-3">
              {[
                'Verification workflow with a visible source trail',
                'Revenue splits settle automatically on Solana',
                'Export audience and payment records at any time',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-[12.5px] text-paper-dim">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-signal" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/studio">
                Open Studio
                <ArrowUpRight size={14} />
              </Button>
              <Button href="/creators" variant="outline">
                Creator programme
              </Button>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <StudioPreview />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Standards                                                         */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-y border-line bg-ink-raised/40">
        <div className="shell py-16 lg:py-20">
          <Reveal>
            <SectionHeading
              eyebrow="Standards"
              index="06"
              title={
                <>
                  Every claim carries <em className="italic text-signal">a state.</em>
                </>
              }
              description="Verification is not a badge of quality — it is a description of the factual record at publication. Here is what each label means."
              action={
                <Button href="/standards" variant="outline">
                  Full standards
                  <ArrowUpRight size={14} />
                </Button>
              }
            />
          </Reveal>
          <Reveal delay={100} className="mt-10">
            <StandardsLadder />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Pricing                                                           */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell py-16 lg:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Membership"
            index="07"
            title={
              <>
                Read free. <em className="italic text-signal">Go deeper</em> when it matters.
              </>
            }
            description="The wire stays open. Membership buys faster data, the full source archive and the tools to publish your own work."
            action={
              <Link href="/pricing" className="link-underline text-[12px] text-paper">
                Compare plans ↗
              </Link>
            }
          />
        </Reveal>
        <Reveal delay={100} className="mt-8">
          <PricingTable compact />
        </Reveal>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* FAQ                                                               */}
      {/* ---------------------------------------------------------------- */}
      <section className="border-t border-line">
        <div className="shell grid gap-10 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-20">
          <Reveal>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              Questions
            </span>
            <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3rem)] leading-[1] text-paper">
              The short answers.
            </h2>
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted">
              Still curious? The desk reads everything.{' '}
              <Link href="/contact" className="text-paper underline decoration-signal underline-offset-4">
                Write to us
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={100}>
            <Accordion items={faqs.slice(0, 5)} />
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Closing CTA                                                       */}
      {/* ---------------------------------------------------------------- */}
      <section className="shell pb-20">
        <Reveal>
          <div className="relative overflow-hidden border border-line bg-[radial-gradient(circle_at_20%_0%,rgba(255,74,28,0.12),transparent_55%),linear-gradient(180deg,rgba(15,15,19,0.7),rgba(6,6,7,0.9))] px-6 py-12 sm:px-10 lg:py-16">
            <div className="pointer-events-none absolute inset-0 grid-overlay opacity-30" aria-hidden="true" />
            <div className="relative grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
              <div>
                <span className="eyebrow eyebrow-signal">
                  <span className="eyebrow-line" />
                  {site.tagline}
                </span>
                <h2 className="mt-5 font-display text-[clamp(2.4rem,5.6vw,4.2rem)] leading-[0.95] tracking-[-0.02em] text-paper">
                  Read the signal.
                  <br />
                  <em className="italic text-signal">Not the noise.</em>
                </h2>
                <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-muted">
                  Join the free wire, or set up a newsroom in Creator Studio. No paid coverage, no
                  token promotions, no exceptions.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button href="/signup" variant="signal">
                    Create a free account
                    <ArrowRight size={15} />
                  </Button>
                  <Button href="/pricing" variant="outline">
                    See membership
                  </Button>
                </div>
              </div>
              <div className="border border-line bg-ink/60 p-5">
                <NewsletterForm />
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
