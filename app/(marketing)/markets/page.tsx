import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { MarketTable } from '@/components/site/market-table';
import { PageHeader } from '@/components/site/page-header';
import { TokenBoard } from '@/components/home/token-board';
import { NarrativeBoard, TrendingBoard, DeskRecap } from '@/components/markets/narrative-board';
import { Delta } from '@/components/ui/delta';
import { Sparkline } from '@/components/ui/sparkline';
import { Button } from '@/components/ui/button';
import { getTokenSnapshot } from '@/lib/dexscreener';
import { formatCompact, formatCurrency, formatDateTime } from '@/lib/format';
import { deriveDeskRecap, getMarketSnapshot } from '@/lib/markets';
import { getPublishedStories } from '@/lib/publishing/public';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Markets',
  description:
    'A focused crypto market snapshot with the reporting attached. Prices, market cap, volume and seven-day context for the assets MOSPHER covers.',
  path: '/markets',
});

/**
 * The snapshot, watchlist and related reporting are cached and revalidated on
 * the same short window as the CoinGecko/DexScreener fetches, so the page stays
 * static/ISR rather than server-rendering on every request.
 */
export const revalidate = 60;

export default async function MarketsPage() {
  const [snapshot, stories, tokens] = await Promise.all([
    getMarketSnapshot(),
    getPublishedStories(),
    getTokenSnapshot(),
  ]);
  const { assets, mode, updatedAt, global, notice } = snapshot;
  const sorted = [...assets].sort((a, b) => b.change24h - a.change24h);
  const movers = [sorted[0], sorted[sorted.length - 1]];
  const recap = deriveDeskRecap({ assets, global, mode });

  return (
    <>
      <PageHeader
        eyebrow="Market snapshot"
        index="02"
        title={
          <>
            The tape,
            <br />
            <em className="italic text-signal">in context.</em>
          </>
        }
        description="A focused read on the assets our reporting touches. We publish the number, the source and the story around it — never a price target."
        aside={
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {[
              {
                term: global.source === 'coingecko' ? 'Global cap' : 'Tracked cap',
                value: `$${formatCompact(global.totalMarketCap)}`,
              },
              {
                term: '24h volume',
                value: `$${formatCompact(global.totalVolume)}`,
              },
              { term: 'BTC dominance', value: `${global.btcDominance.toFixed(1)}%` },
              { term: 'Updated', value: formatDateTime(updatedAt) },
            ].map((stat) => (
              <div key={stat.term} className={stat.term === 'Updated' ? 'col-span-2' : ''}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">{stat.term}</dt>
                <dd className="tnum mt-1 font-mono text-[12px] text-paper">{stat.value}</dd>
              </div>
            ))}
          </dl>
        }
      />

      <div className="shell py-10 lg:py-14">
        <div className="border border-line bg-ink">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
              Full snapshot
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.14em] ${
                mode === 'live' ? 'text-up' : 'text-faint'
              }`}
            >
              <span className={`h-1 w-1 rounded-full ${mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
              {mode === 'live' ? 'Live · CoinGecko' : 'Sample · CoinGecko unreachable'}
            </span>
          </div>
          {notice ? (
            <p className="border-b border-line bg-panel/40 px-4 py-2.5 text-[11px] leading-relaxed text-muted">
              {notice}
            </p>
          ) : null}
          <div className="px-4 pb-4 pt-2">
            <MarketTable assets={assets} mode={mode} />
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {movers.map((asset, index) => (
            <article key={asset.id} className="border border-line bg-panel/30 p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
                  {index === 0 ? 'Top mover' : 'Weakest'}
                </span>
                <Delta value={asset.change24h} size="xs" />
              </div>
              <div className="mt-4 flex items-end justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.12em] text-signal">{asset.symbol}</p>
                  <p className="mt-1 font-display text-[2rem] leading-none text-paper">
                    {formatCurrency(asset.price)}
                  </p>
                </div>
                <Sparkline data={asset.sparkline} positive={asset.change24h >= 0} width={140} height={46} />
              </div>
              <Link
                href={`/markets/${asset.symbol.toLowerCase()}`}
                className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-paper"
              >
                Open {asset.name} <ArrowUpRight size={12} />
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <NarrativeBoard intelligence={snapshot.intelligence} />
          <div className="space-y-4">
            <DeskRecap recap={recap} />
            <TrendingBoard intelligence={snapshot.intelligence} />
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
          <section>
            <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">Coverage by asset</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {assets.map((asset) => {
                const related = stories.filter((story) => story.assets.includes(asset.symbol));
                return (
                  <Link
                    key={asset.id}
                    href={`/markets/${asset.symbol.toLowerCase()}`}
                    className="group flex items-start justify-between gap-4 border border-line p-4 transition-colors hover:border-line-strong hover:bg-panel/40"
                  >
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.12em] text-signal">{asset.symbol}</p>
                      <p className="mt-1 text-[13px] text-paper group-hover:text-signal">{asset.name}</p>
                      <p className="mt-1 text-[11px] text-muted">
                        {related.length} {related.length === 1 ? 'story' : 'stories'} linked
                      </p>
                    </div>
                    <ArrowUpRight size={14} className="mt-1 text-faint group-hover:text-signal" />
                  </Link>
                );
              })}
            </div>
          </section>

          <aside className="space-y-5">
            <div className="border border-line bg-panel/30 p-4">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">Methodology</h2>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                Prices are pulled server-side from{' '}
                <a
                  href="https://www.coingecko.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-paper underline decoration-line-strong underline-offset-2 hover:text-signal"
                >
                  CoinGecko
                </a>{' '}
                and cached for 30–60 seconds. If the API is unreachable, the page labels its
                illustrative values as a sample — it never presents them as live.
              </p>
              {global.source === 'coingecko' && global.activeCryptocurrencies ? (
                <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                  {formatCompact(global.activeCryptocurrencies)} assets ·{' '}
                  {formatCompact(global.markets ?? 0)} markets in the global aggregate
                </p>
              ) : null}
              <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                {global.source === 'coingecko'
                  ? 'Capitalisation, volume and dominance are market-wide figures from CoinGecko /global.'
                  : 'Capitalisation, volume and dominance currently cover only the assets MOSPHER tracks. They are labelled tracked, never global.'}
              </p>
              <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                Assets are tracked because our reporting touches them, not because of any commercial
                relationship.
              </p>
            </div>
            <div className="border border-line p-4">
              <p className="font-display text-[1.35rem] leading-tight text-paper">Follow the story, not the ticker.</p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                The event tracker groups the reports behind market moves into a dated record.
              </p>
              <Button href="/events" variant="outline" className="mt-4 w-full">
                Open event tracker
              </Button>
            </div>
          </aside>
        </div>

        <section id="tokens" className="mt-14 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <span className="eyebrow eyebrow-signal">
                <span className="eyebrow-line" />
                On-chain discovery
              </span>
              <h2 className="mt-3 font-display text-[clamp(1.8rem,3.4vw,2.6rem)] leading-none text-paper">
                The Solana <em className="italic text-signal">watchlist.</em>
              </h2>
            </div>
            <p className="max-w-md text-[11.5px] leading-relaxed text-muted">
              A desk-curated set of established Solana tokens with real DexScreener pairs. Each
              row links to the MOSPHER reporting that covers it. No newly promoted micro-caps and
              no token promotions.
            </p>
          </div>
          <div className="mt-5">
            <TokenBoard snapshot={tokens} />
          </div>
        </section>
      </div>
    </>
  );
}
