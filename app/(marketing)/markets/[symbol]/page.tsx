import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { CopyButton } from '@/components/ui/copy-button';
import { Sparkline } from '@/components/ui/sparkline';
import { PriceChart } from '@/components/markets/price-chart';
import { StoryMini } from '@/components/site/story-card';
import { getEventSummaries } from '@/lib/events/public';
import { ASSET_META } from '@/lib/content/assets';
import { getPublishedStories } from '@/lib/publishing/public';
import { formatCompact, formatCurrency, formatDateTime, formatPercent } from '@/lib/format';
import { coingeckoAssetUrl, getMarketSnapshot } from '@/lib/markets';
import { buildMetadata } from '@/lib/seo';
import { Delta } from '@/components/ui/delta';

/**
 * Asset pages are prerendered for the tracked symbols and revalidated every
 * minute, so a new creator report appears in "Reporting that cites …" without
 * a rebuild. Canonical URLs remain lowercase; `dynamicParams = false` means an
 * unknown ticker 404s at the routing layer with a real 404 status instead of a
 * soft 404 from a streamed not-found boundary. An uppercase ticker is
 * 308-redirected to the lowercase canonical URL in `middleware.ts`.
 */
export const dynamicParams = false;
export const revalidate = 60;

export function generateStaticParams() {
  return ASSET_META.map((asset) => ({ symbol: asset.symbol.toLowerCase() }));
}

export async function generateMetadata({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  const meta = ASSET_META.find((entry) => entry.symbol.toLowerCase() === symbol.toLowerCase());
  if (!meta || symbol !== meta.symbol.toLowerCase()) {
    return buildMetadata({ title: 'Asset not found', path: `/markets/${symbol}`, noIndex: true });
  }

  return buildMetadata({
    title: `${meta.name} (${meta.symbol})`,
    description: `${meta.name} price, market context and the MOSPHER reporting linked to ${meta.symbol}. ${meta.about}`,
    path: `/markets/${meta.symbol.toLowerCase()}`,
  });
}

export default async function AssetPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  const meta = ASSET_META.find((entry) => entry.symbol.toLowerCase() === symbol.toLowerCase());
  if (!meta || symbol !== meta.symbol.toLowerCase()) notFound();

  const [snapshot, stories, eventSummaries] = await Promise.all([
    getMarketSnapshot(),
    getPublishedStories(),
    getEventSummaries(),
  ]);
  const asset = snapshot.assets.find((entry) => entry.id === meta.id);
  if (!asset) notFound();

  const related = stories.filter((story) => story.assets.includes(asset.symbol));
  const relatedEvents = eventSummaries.filter((event) => event.assets.includes(asset.symbol));

  return (
    <>
      <div className="border-b border-line">
        <div className="shell py-8 lg:py-10">
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/markets" className="inline-flex items-center gap-1.5 transition-colors hover:text-paper">
              <ArrowLeft size={11} /> Markets
            </Link>
            <span>/</span>
            <span className="text-signal">{asset.symbol}</span>
          </div>

          <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[12px] text-paper-dim">
                  {asset.symbol.slice(0, 2)}
                </span>
                <div>
                  <h1 className="font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-none text-paper">
                    {asset.name}
                  </h1>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                    {asset.symbol} · {asset.rank ? `#${asset.rank}` : asset.chain} ·{' '}
                    {snapshot.mode === 'live' ? 'live data' : 'sample data'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-end gap-4">
                <span className="tnum font-display text-[clamp(2.6rem,6vw,4rem)] leading-none text-paper">
                  {formatCurrency(asset.price)}
                </span>
                <span className="mb-1">
                  <Delta value={asset.change24h} size="md" />
                </span>
              </div>

              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                {snapshot.mode === 'live' ? (
                  <>
                    Market data by{' '}
                    <a
                      href={coingeckoAssetUrl(asset.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-line-strong underline-offset-2 transition-colors hover:text-paper"
                    >
                      CoinGecko
                    </a>{' '}
                    · as of {formatDateTime(asset.lastUpdated ?? snapshot.updatedAt)}
                  </>
                ) : (
                  'Illustrative sample · not live · CoinGecko unreachable'
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="chip">{asset.chain}</span>
              {asset.contract ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 font-mono text-[9px] text-muted">
                  {asset.contract.slice(0, 4)}…{asset.contract.slice(-4)}
                  <CopyButton value={asset.contract} label="Mint" />
                </span>
              ) : (
                <span className="chip">Native asset</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-12">
        <div className="min-w-0">
          <div className="border border-line bg-panel/20 p-4">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Seven-day context</h2>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                {snapshot.mode === 'live' ? (
                  <a
                    href={coingeckoAssetUrl(asset.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-paper"
                  >
                    CoinGecko ↗
                  </a>
                ) : (
                  'Illustrative'
                )}
              </span>
            </div>
            <PriceChart asset={asset} />
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
            {[
              { term: 'Market cap', value: `$${formatCompact(asset.marketCap)}` },
              { term: '24h volume', value: `$${formatCompact(asset.volume24h)}` },
              {
                term: '24h change',
                value: `${asset.change24h > 0 ? '+' : ''}${asset.change24h.toFixed(2)}%`,
              },
              { term: 'Market rank', value: asset.rank ? `#${asset.rank}` : '—' },
              {
                term: 'Circulating supply',
                value: asset.circulatingSupply
                  ? `${formatCompact(asset.circulatingSupply)} ${asset.symbol}`
                  : '—',
              },
              {
                term: '24h range',
                value:
                  asset.low24h && asset.high24h
                    ? `${formatCurrency(asset.low24h)} – ${formatCurrency(asset.high24h)}`
                    : '—',
              },
              {
                term: 'All-time high',
                value: asset.ath ? formatCurrency(asset.ath) : '—',
              },
              {
                term: 'From ATH',
                value: asset.athChange !== undefined ? formatPercent(asset.athChange) : '—',
              },
            ].map((stat) => (
              <div key={stat.term} className="bg-ink px-4 py-3.5">
                <dt className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{stat.term}</dt>
                <dd className="tnum mt-1.5 font-mono text-[12px] text-paper">{stat.value}</dd>
              </div>
            ))}
          </dl>

          {snapshot.notice ? (
            <p className="mt-2 border-l-2 border-signal/60 pl-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              {snapshot.notice}
            </p>
          ) : null}

          <section className="mt-10 max-w-2xl">
            <h2 className="font-display text-[1.7rem] leading-tight text-paper">Why we track it</h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{asset.about}</p>
            <p className="mt-3 text-[12px] leading-relaxed text-faint">
              Tracking is editorial, not commercial. {asset.symbol} is included because it appears in
              our reporting or market context, not because of any sponsorship or token relationship.
            </p>
          </section>

          <section className="mt-12">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                Reporting that cites {asset.symbol}
              </h2>
              <Link href="/news" className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint hover:text-signal">
                All stories ↗
              </Link>
            </div>
            {related.length ? (
              <div className="mt-2 grid grid-cols-1 gap-6 sm:grid-cols-2">
                {related.map((story) => (
                  <div key={story.slug} className="border-b border-line sm:border-b-0">
                    <StoryMini story={story} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-[12px] text-muted">
                No reporting cites this asset yet. The market snapshot is still tracked for context.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="border border-line p-4">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Risk note</h2>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Nothing on this page is investment advice. Crypto assets are volatile and can lose
              value. MOSPHER does not publish price targets or accept payment for asset coverage.
            </p>
          </div>

          <div className="border border-line bg-panel/30 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Events</h2>
              <Link href="/events" className="font-mono text-[9px] uppercase text-faint hover:text-signal">
                All ↗
              </Link>
            </div>
            {relatedEvents.length ? (
              <ul className="mt-3 divide-y divide-line">
                {relatedEvents.map((event) => (
                  <li key={event.slug}>
                    <Link href={`/events/${event.slug}`} className="group block py-3">
                      <p className="text-[12px] leading-snug text-paper-dim group-hover:text-signal">
                        {event.title}
                      </p>
                      <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {event.state} · {event.timelineCount} entries
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[11.5px] text-muted">No open events reference this asset.</p>
            )}
          </div>

          <div className="border border-line p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">Watchlist</span>
              <Delta value={asset.change24h} size="xs" />
            </div>
            <Sparkline
              data={asset.sparkline}
              positive={asset.change24h >= 0}
              width={240}
              height={64}
              className="mt-3 w-full"
            />
            <Link href="/signup" className="btn btn-outline mt-4 w-full">
              Track this asset
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
