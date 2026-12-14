import Link from 'next/link';
import { ArrowUpRight, Gauge } from 'lucide-react';
import { Delta } from '@/components/ui/delta';
import { Sparkline } from '@/components/ui/sparkline';
import { DeskRecap, TrendingBoard } from '@/components/markets/narrative-board';
import { coingeckoCategoryUrl, COINGECKO_URL } from '@/lib/markets';
import { formatCompact, formatCurrency, formatDateTime, formatPercent } from '@/lib/format';
import type { MarketAsset, MarketGlobal, MarketIntelligence, MarketMode } from '@/lib/types';

const sentimentTone = (value: number) => {
  if (value <= 24) return { label: 'text-down', bar: 'bg-down' };
  if (value <= 44) return { label: 'text-down', bar: 'bg-down/70' };
  if (value >= 75) return { label: 'text-up', bar: 'bg-up' };
  if (value >= 55) return { label: 'text-up', bar: 'bg-up/70' };
  return { label: 'text-paper-dim', bar: 'bg-line-strong' };
};

export function MarketIntelligence({
  assets,
  mode,
  global,
  sentiment,
  updatedAt,
  notice,
  intelligence,
  recap,
}: {
  assets: MarketAsset[];
  mode: MarketMode;
  global: MarketGlobal;
  sentiment: { value: number; label: string; updatedAt: string } | null;
  updatedAt: string;
  notice?: string;
  intelligence?: MarketIntelligence;
  recap?: { headline: string; lines: string[] };
}) {
  const sorted = [...assets].sort((a, b) => b.change24h - a.change24h);
  const gainers = sorted.slice(0, 3);
  const losers = sorted.slice(-3).reverse();
  const leaders = ['BTC', 'ETH', 'SOL', 'BNB']
    .map((symbol) => assets.find((asset) => asset.symbol === symbol))
    .filter((asset): asset is MarketAsset => Boolean(asset));
  const advancing = assets.filter((asset) => asset.change24h > 0).length;
  const declining = assets.filter((asset) => asset.change24h < 0).length;
  const flat = assets.length - advancing - declining;

  const capLabel = global.source === 'coingecko' ? 'Global market cap' : 'Tracked market cap';
  const volumeLabel = global.source === 'coingecko' ? 'Global 24h volume' : 'Tracked 24h volume';

  return (
    <section className="surface-dark relative overflow-hidden border-y border-line">
      <div className="pointer-events-none absolute inset-0 grid-overlay opacity-70" aria-hidden="true" />

      <div className="shell relative py-12 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <div className="flex items-center gap-3">
              <span className="eyebrow eyebrow-signal">
                <span className="eyebrow-line" />
                Market intelligence
              </span>
              <span className="font-mono text-[10px] tracking-[0.2em] text-faint">/ 02</span>
            </div>
            <h2 className="mt-3 font-display text-[clamp(1.9rem,3.8vw,2.8rem)] leading-[1.02] tracking-[-0.02em] text-paper">
              The whole board, <em className="italic text-signal">not just a ticker.</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-[9px] uppercase tracking-[0.13em] text-faint">
            <span
              className={`inline-flex items-center gap-1.5 border px-2 py-1 ${
                mode === 'live' ? 'border-up/40 text-up' : 'border-line text-faint'
              }`}
              title={
                mode === 'live'
                  ? 'Server-side CoinGecko request, cached for 30–60 seconds.'
                  : 'CoinGecko was unreachable. Values are illustrative and labelled.'
              }
            >
              <span className={`h-1 w-1 rounded-full ${mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
              {mode === 'live' ? 'Live · CoinGecko' : 'Sample · not live'}
            </span>
            <span>
              {mode === 'live' ? 'Updated' : 'Snapshot'} {formatDateTime(updatedAt)}
            </span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
          {/* Aggregates ------------------------------------------------- */}
          <div>
            <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
              {[
                {
                  term: capLabel,
                  value: `$${formatCompact(global.totalMarketCap)}`,
                  note: `${formatPercent(global.marketCapChange24h)} 24h`,
                  change: global.marketCapChange24h,
                },
                {
                  term: volumeLabel,
                  value: `$${formatCompact(global.totalVolume)}`,
                  note: 'Spot and derivative venues',
                },
                {
                  term: 'BTC dominance',
                  value: `${global.btcDominance.toFixed(1)}%`,
                  note: 'Share of total cap',
                },
                {
                  term: 'ETH dominance',
                  value: `${global.ethDominance.toFixed(1)}%`,
                  note: 'Share of total cap',
                },
              ].map((stat, index) => (
                <div
                  key={stat.term}
                  className={`px-4 py-4 ${index === 0 ? 'bg-ink-raised' : 'bg-ink'}`}
                >
                  <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.13em] text-faint">
                    {stat.term}
                  </p>
                  <p
                    className={`tnum mt-2 font-mono leading-none text-paper ${
                      index === 0
                        ? 'text-[clamp(1.6rem,2.8vw,2.15rem)]'
                        : 'text-[clamp(1.15rem,1.9vw,1.45rem)]'
                    }`}
                  >
                    {stat.value}
                  </p>
                  <p className="mt-1.5 font-mono text-[9px] tracking-[0.06em] text-muted">
                    {'change' in stat && stat.change !== undefined ? (
                      <span className={stat.change >= 0 ? 'text-up' : 'text-down'}>{stat.note}</span>
                    ) : (
                      stat.note
                    )}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div>
                <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
                  {global.source === 'coingecko' ? (
                    <>
                      Aggregates cover the whole crypto market. Source:{' '}
                      <a
                        href={COINGECKO_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-line-strong underline-offset-2 transition-colors hover:text-paper"
                      >
                        CoinGecko /global
                      </a>
                      .
                    </>
                  ) : (
                    'Aggregates cover only the assets MOSPHER tracks. They are not global figures.'
                  )}
                </p>
                {global.source === 'coingecko' && global.activeCryptocurrencies ? (
                  <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {formatCompact(global.activeCryptocurrencies)} assets ·{' '}
                    {formatCompact(global.markets ?? 0)} markets in the global aggregate
                  </p>
                ) : null}
              </div>
              <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                <span className="text-up">{advancing} advancing</span>
                <span className="px-1.5">/</span>
                <span className="text-down">{declining} declining</span>
                {flat > 0 && (
                  <>
                    <span className="px-1.5">/</span>
                    <span>{flat} flat</span>
                  </>
                )}
              </p>
            </div>

            <div
              className="mt-2 flex h-1 w-full overflow-hidden bg-panel-2"
              role="img"
              aria-label={`${advancing} of ${assets.length} tracked assets advancing, ${declining} declining`}
            >
              <span
                className="h-full bg-up"
                style={{ width: `${(advancing / Math.max(1, assets.length)) * 100}%` }}
              />
              <span
                className="h-full bg-down"
                style={{ width: `${(declining / Math.max(1, assets.length)) * 100}%` }}
              />
            </div>

            {/* Sentiment -------------------------------------------------- */}
            <div className="mt-7 border border-line bg-ink-raised px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.15em] text-paper-dim">
                  <Gauge size={12} className="text-signal" aria-hidden="true" />
                  Market sentiment
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Alternative.me · Fear &amp; Greed
                </span>
              </div>

              {sentiment ? (
                <>
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <p className="font-display text-[1.9rem] leading-none text-paper">
                      {sentiment.label}
                    </p>
                    <p className="tnum font-mono text-[1.2rem] text-paper-dim">
                      {sentiment.value}
                      <span className="text-[10px] text-faint"> / 100</span>
                    </p>
                  </div>
                  <div
                    className="relative mt-4 h-1.5 w-full overflow-hidden bg-panel-2"
                    role="img"
                    aria-label={`Fear and Greed index at ${sentiment.value} out of 100: ${sentiment.label}`}
                  >
                    <div
                      className={`h-full ${sentimentTone(sentiment.value).bar}`}
                      style={{ width: `${Math.min(100, Math.max(0, sentiment.value))}%` }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    <span>Extreme fear</span>
                    <span>Neutral</span>
                    <span>Extreme greed</span>
                  </div>
                </>
              ) : (
                <p className="mt-3 text-[12px] leading-relaxed text-muted">
                  The sentiment feed is unreachable right now. MOSPHER does not estimate this index or
                  substitute another number.
                </p>
              )}
            </div>
          </div>

          {/* Leaders + movers -------------------------------------------- */}
          <div className="border border-line bg-ink">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper-dim">
                Leaders
              </h3>
              <Link
                href="/markets"
                className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper"
              >
                Full board <ArrowUpRight size={11} />
              </Link>
            </div>

            <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-line/70 px-4 py-2 font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              <span>Asset</span>
              <span>Trend</span>
              <span className="text-right">Last · 24h</span>
            </div>

            <ul className="divide-y divide-line">
              {leaders.map((asset) => (
                <li key={asset.id}>
                  <Link
                    href={`/markets/${asset.symbol.toLowerCase()}`}
                    className="group grid grid-cols-[1fr_auto_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-panel/60"
                  >
                    <span className="flex items-baseline gap-2">
                      <span className="font-mono text-[10px] tracking-[0.12em] text-signal">
                        {asset.symbol}
                      </span>
                      <span className="truncate text-[12px] text-paper-dim group-hover:text-paper">
                        {asset.name}
                      </span>
                    </span>
                    <Sparkline
                      data={asset.sparkline}
                      positive={asset.change24h >= 0}
                      width={54}
                      height={18}
                    />
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="tnum font-mono text-[11px] text-paper">
                        {formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}
                      </span>
                      <Delta value={asset.change24h} size="xs" showArrow={false} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-2 divide-x divide-line border-t border-line">
              {[
                { title: 'Strongest', rows: gainers },
                { title: 'Weakest', rows: losers },
              ].map((column) => (
                <div key={column.title} className="px-4 py-3">
                  <p className="font-mono text-[8px] uppercase tracking-[0.15em] text-faint">
                    {column.title}
                  </p>
                  <ul className="mt-2 space-y-2">
                    {column.rows.map((asset) => (
                      <li key={asset.id} className="flex items-center justify-between gap-2">
                        <Link
                          href={`/markets/${asset.symbol.toLowerCase()}`}
                          className="font-mono text-[10px] tracking-[0.08em] text-paper-dim hover:text-paper"
                        >
                          {asset.symbol}
                        </Link>
                        <Delta value={asset.change24h} size="xs" showArrow={false} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper-dim">
                Narrative tape
              </h3>
              <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-muted">
                Category capitalisation and 24-hour change from{' '}
                <a
                  href={`${COINGECKO_URL}/en/categories`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-paper underline decoration-line-strong underline-offset-2 hover:text-signal"
                >
                  CoinGecko categories
                </a>
                . Descriptions are MOSPHER framing, not data.
              </p>
            </div>
            <Link
              href="/markets#narratives"
              className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper"
            >
              Narrative board <ArrowUpRight size={11} />
            </Link>
          </div>

          {intelligence ? (
            <div className="mt-4 grid grid-cols-2 gap-px bg-line md:grid-cols-3 xl:grid-cols-6">
              {intelligence.narratives.map((narrative) => (
                <a
                  key={narrative.id}
                  href={coingeckoCategoryUrl(narrative.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="group bg-ink px-3 py-3 transition-colors hover:bg-ink-raised"
                >
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                    {narrative.label}
                  </p>
                  <p className="tnum mt-2 font-mono text-[12px] text-paper">
                    {narrative.marketCap !== null ? `$${formatCompact(narrative.marketCap)}` : '—'}
                  </p>
                  <p className="mt-1">
                    {narrative.change24h !== null ? (
                      <Delta value={narrative.change24h} size="xs" showArrow={false} />
                    ) : (
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                        Unavailable
                      </span>
                    )}
                  </p>
                </a>
              ))}
            </div>
          ) : (
            <p className="mt-4 border-l-2 border-signal/60 pl-3 text-[11px] leading-relaxed text-muted">
              Narrative aggregates are unavailable right now. MOSPHER does not substitute sample
              category figures.
            </p>
          )}
        </div>

        {(recap || intelligence) && (
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            {recap ? <DeskRecap recap={recap} /> : <div />}
            <TrendingBoard intelligence={intelligence} />
          </div>
        )}

        {notice ? (
          <p className="mt-8 border-l-2 border-signal/60 pl-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
            {notice}
          </p>
        ) : null}
      </div>
    </section>
  );
}
