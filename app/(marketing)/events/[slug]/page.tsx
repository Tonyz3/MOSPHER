import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Coins,
  ExternalLink,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import {
  EventStateBadge,
  EventVerificationBadge,
  TimelineKindBadge,
} from '@/components/events/event-badges';
import { CopyButton } from '@/components/ui/copy-button';
import { Delta } from '@/components/ui/delta';
import { Sparkline } from '@/components/ui/sparkline';
import { StoryMini } from '@/components/site/story-card';
import { site } from '@/lib/content/site';
import { serializeJsonLd } from '@/lib/seo/json-ld';
import {
  getEventBySlug,
  getEventRelatedStories,
  getEventSources,
} from '@/lib/events/public';
import {
  eventStateMeta,
  eventVerificationMeta,
} from '@/lib/events/verification';
import { formatCompact, formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import { getMarketSnapshot } from '@/lib/markets';
import { buildMetadata } from '@/lib/seo';
import { discoverTokenMarkets } from '@/lib/solana/dex';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) {
    return buildMetadata({
      title: 'Event not found',
      path: `/events/${slug}`,
      noIndex: true,
    });
  }
  return buildMetadata({
    title: event.title,
    description: event.description,
    path: `/events/${event.slug}`,
    type: 'article',
    publishedTime: event.openedAt,
    authors: [event.creator.displayName],
  });
}

const explorerLink = (mint: string, cluster: string) =>
  `https://explorer.solana.com/address/${mint}${
    cluster === 'mainnet-beta'
      ? ''
      : `?cluster=${cluster === 'devnet' ? 'devnet' : 'testnet'}`
  }`;

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  const [relatedStories, snapshot, tokenMarkets] = await Promise.all([
    getEventRelatedStories(event),
    getMarketSnapshot(),
    Promise.all(
      event.tokens.map(async (token) => ({
        token,
        markets: await discoverTokenMarkets(token.mint),
      })),
    ),
  ]);

  const sources = getEventSources(relatedStories);
  const eventAssets = snapshot.assets.filter((asset) => event.assets.includes(asset.symbol));
  const verification = eventVerificationMeta[event.verification];
  const state = eventStateMeta[event.state];
  const shareUrl = `${site.url}/events/${event.slug}`;
  const latestEntry = event.timeline[0];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description,
    startDate: event.openedAt,
    ...(event.closedAt ? { endDate: event.closedAt } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    url: shareUrl,
    organizer: { '@type': 'Organization', name: site.name, url: site.url },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article>
        <header className="border-b border-line">
          <div className="shell py-9 lg:py-12">
            <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
              <Link
                href="/events"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-paper"
              >
                <ArrowLeft size={11} /> Event tracker
              </Link>
              <span>/</span>
              <span className="text-signal">{event.category}</span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <EventStateBadge state={event.state} />
                  <EventVerificationBadge status={event.verification} />
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                    Opened {formatDate(event.openedAt)}
                  </span>
                  {event.closedAt && (
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                      Closed {formatDate(event.closedAt)}
                    </span>
                  )}
                </div>

                <h1 className="mt-4 font-display text-[clamp(2.2rem,5.2vw,4rem)] leading-[0.98] tracking-[-0.02em] text-paper">
                  {event.title}
                </h1>
                <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">
                  {event.description}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-5">
                  <div>
                    <Link
                      href={`/creators/${event.creator.username}`}
                      className="text-[12px] text-paper hover:text-signal"
                    >
                      {event.creator.displayName}
                    </Link>
                    <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                      @{event.creator.username} · event record
                    </p>
                  </div>
                  <span className="hidden h-6 w-px bg-line sm:block" />
                  <CopyButton value={shareUrl} label="Copy link" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 lg:justify-end">
                {event.assets.map((symbol) => (
                  <Link key={symbol} href={`/markets/${symbol.toLowerCase()}`} className="chip">
                    {symbol}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </header>

        <div className="shell grid grid-cols-1 gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-14">
          <div className="min-w-0">
            <section aria-labelledby="timeline-heading">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                <h2
                  id="timeline-heading"
                  className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper"
                >
                  Timeline
                </h2>
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  {event.timeline.length} dated {event.timeline.length === 1 ? 'entry' : 'entries'}
                  {latestEntry ? ` · latest ${formatDate(latestEntry.at)}` : ''}
                </span>
              </div>

              {event.timeline.length === 0 ? (
                <div className="border-b border-line py-12 text-center">
                  <p className="font-display text-2xl text-paper">The record is open.</p>
                  <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
                    No dated entries have been added yet. The event will fill in as reporting
                    arrives.
                  </p>
                </div>
              ) : (
                <ol className="mt-2">
                  {event.timeline.map((entry, index) => (
                    <li
                      key={entry.id}
                      className={`relative flex gap-4 border-b border-line/70 py-5 last:border-b-0 ${
                        entry.kind === 'correction' ? 'bg-down/[0.03]' : ''
                      }`}
                    >
                      <div className="flex flex-col items-center pt-1">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            entry.kind === 'correction'
                              ? 'bg-down'
                              : index === 0
                                ? 'bg-signal'
                                : 'bg-line-strong'
                          }`}
                          aria-hidden="true"
                        />
                        {index < event.timeline.length - 1 && (
                          <span className="mt-1.5 w-px flex-1 bg-line" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                          <time
                            dateTime={entry.at}
                            className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint"
                          >
                            {formatDateTime(entry.at)}
                          </time>
                          <TimelineKindBadge kind={entry.kind} />
                          {entry.createdAt !== entry.at && (
                            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                              logged {formatDateTime(entry.createdAt)}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-[15px] font-medium leading-snug text-paper">
                          {entry.title}
                        </h3>
                        {entry.note && (
                          <p className="mt-1.5 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">
                            {entry.note}
                          </p>
                        )}
                        {entry.publicationSlug && (
                          <Link
                            href={`/news/${entry.publicationSlug}`}
                            className="mt-2 inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
                          >
                            Read the linked report <ArrowUpRight size={10} />
                          </Link>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section aria-labelledby="reporting-heading" className="mt-12 border-t border-line pt-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="reporting-heading"
                  className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted"
                >
                  Reporting in this event
                </h2>
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  {relatedStories.length} {relatedStories.length === 1 ? 'story' : 'stories'}
                </span>
              </div>

              {relatedStories.length === 0 ? (
                <div className="mt-4 border border-dashed border-line px-4 py-8 text-center">
                  <p className="text-[12px] text-muted">
                    No published story is linked yet. Entries can still carry a publication slug
                    when one goes live.
                  </p>
                  <Link
                    href="/news"
                    className="mt-3 inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-signal hover:text-paper"
                  >
                    Browse the wire <ArrowUpRight size={11} />
                  </Link>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {relatedStories.map((story) => (
                    <div key={story.slug} className="border-t border-line pt-1">
                      <StoryMini story={story} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="sources-heading" className="mt-12 border-t border-line pt-6">
              <div className="flex items-center justify-between">
                <h2
                  id="sources-heading"
                  className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper"
                >
                  Source trail
                </h2>
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  {sources.length} cited
                </span>
              </div>
              {sources.length === 0 ? (
                <p className="mt-4 text-[12px] leading-relaxed text-muted">
                  Sources will appear here as reporting is linked to the event. Verification is
                  never inferred from market activity.
                </p>
              ) : (
                <ol className="mt-4 divide-y divide-line border-y border-line">
                  {sources.map((source, index) => (
                    <li key={`${source.publisher}-${source.title}-${index}`} className="flex gap-3 py-3">
                      <span className="font-mono text-[9px] text-faint">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div>
                        {source.url ? (
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="text-[12px] text-paper-dim underline decoration-line-strong underline-offset-2 transition-colors hover:text-signal"
                          >
                            {source.title}
                          </a>
                        ) : (
                          <p className="text-[12px] text-paper-dim">{source.title}</p>
                        )}
                        <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                          {source.publisher}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 text-[10px] leading-relaxed text-faint">
                The source trail is drawn from the published reporting linked to this event.
                Listing an asset or token is context, not an endorsement or a price claim.
              </p>
            </section>

            <div className="mt-10 flex flex-col gap-4 border border-line bg-panel/30 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[13px] text-paper">Something in this record is wrong?</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Corrections are dated and appended. The original entry stays visible.
                </p>
              </div>
              <a
                href={`mailto:${site.email}?subject=${encodeURIComponent(`Correction: ${event.title}`)}`}
                className="inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted transition-colors hover:text-signal"
              >
                <Mail size={12} /> Report a correction
              </a>
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="border border-line bg-panel/30 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck size={13} className="text-signal" />
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                  {verification.label}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">{verification.description}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">State</p>
                  <p className="mt-1 font-mono text-[9px] text-paper-dim">{state.label}</p>
                </div>
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                    Last update
                  </p>
                  <p className="mt-1 font-mono text-[9px] text-paper-dim">
                    {formatDateTime(event.updatedAt)}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Entries</p>
                  <p className="mt-1 font-mono text-[9px] text-paper-dim">{event.timeline.length}</p>
                </div>
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Sources</p>
                  <p className="mt-1 font-mono text-[9px] text-paper-dim">{sources.length}</p>
                </div>
              </div>
              <p className="mt-3 border-t border-line pt-2 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
                Verification describes the editorial record. It is independent of price, volume and
                market activity.
              </p>
            </div>

            {eventAssets.length > 0 && (
              <div className="border border-line">
                <div className="border-b border-line px-4 py-2.5">
                  <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                    Assets in this event
                  </h2>
                </div>
                <ul className="divide-y divide-line">
                  {eventAssets.map((asset) => (
                    <li key={asset.id}>
                      <Link
                        href={`/markets/${asset.symbol.toLowerCase()}`}
                        className="group flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div>
                          <p className="text-[12px] text-paper group-hover:text-signal">
                            {asset.symbol}
                          </p>
                          <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                            {asset.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="tnum font-mono text-[11px] text-paper">
                            {formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}
                          </p>
                          <Delta value={asset.change24h} size="xs" />
                        </div>
                        <Sparkline
                          data={asset.sparkline}
                          positive={asset.change24h >= 0}
                          width={44}
                          height={20}
                          area={false}
                          className="hidden shrink-0 sm:block"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="border-t border-line px-4 py-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {snapshot.mode === 'live' ? 'Live · CoinGecko' : 'Sample values'} ·{' '}
                  {formatDateTime(snapshot.updatedAt)}
                </p>
              </div>
            )}

            {tokenMarkets.length > 0 && (
              <div className="border border-line">
                <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
                  <Coins size={12} className="text-signal" />
                  <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                    Associated tokens
                  </h2>
                </div>
                <ul className="divide-y divide-line">
                  {tokenMarkets.map(({ token, markets }) => {
                    const best = markets.markets[0];
                    return (
                      <li key={token.mint} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[12px] text-paper">
                              {token.symbol ?? 'Unknown symbol'}{' '}
                              <span className="text-faint">
                                · {token.name ?? 'Mint-only metadata'}
                              </span>
                            </p>
                            <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                              {token.program} · {token.cluster} · {token.metadataSource}
                            </p>
                          </div>
                          {best?.priceUsd != null && (
                            <p className="tnum shrink-0 font-mono text-[11px] text-paper">
                              {formatCurrency(best.priceUsd, best.priceUsd >= 1 ? 2 : 6)}
                            </p>
                          )}
                        </div>

                        {best ? (
                          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line/70 pt-2 font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                            <span>
                              Liquidity {best.liquidityUsd != null ? `$${formatCompact(best.liquidityUsd)}` : '—'}
                            </span>
                            <span className="text-right">
                              Vol 24h {best.volume24h != null ? `$${formatCompact(best.volume24h)}` : '—'}
                            </span>
                            <span>{best.dexLabel}</span>
                            <span className="text-right">
                              {best.change24h != null ? `${best.change24h.toFixed(2)}% 24h` : '—'}
                            </span>
                          </div>
                        ) : (
                          <p className="mt-2 border-t border-line/70 pt-2 text-[9px] leading-relaxed text-faint">
                            {markets.note ??
                              markets.error ??
                              'No indexed mainnet market was returned for this mint.'}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <a
                            href={explorerLink(token.mint, token.cluster)}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1 break-all font-mono text-[8px] text-faint transition-colors hover:text-signal"
                          >
                            {token.mint.slice(0, 6)}…{token.mint.slice(-6)} <ExternalLink size={9} />
                          </a>
                          <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                            {markets.source} · {formatDateTime(markets.fetchedAt)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="border-t border-line px-4 py-2 text-[9px] leading-relaxed text-faint">
                  Token metadata was read from the mint at attachment time. Market figures come from
                  DexScreener and are never used to set the event’s verification state.
                </p>
              </div>
            )}

            <div className="border border-line p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                The Sunday brief
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                One email with the week’s reporting, the events still open and the corrections that
                matter.
              </p>
              <Link href="/signup" className="btn btn-primary mt-3 w-full">
                Subscribe free
              </Link>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}
