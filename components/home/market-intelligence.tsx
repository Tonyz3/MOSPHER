import Link from 'next/link';
import { ArrowUpRight, Gauge } from 'lucide-react';
import { Delta } from '@/components/ui/delta';
import { Sparkline } from '@/components/ui/sparkline';
import { formatCompact, formatCurrency, formatDateTime, formatPercent } from '@/lib/format';
import type { MarketAsset, MarketGlobal, MarketMode } from '@/lib/types';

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
}: {
  assets: MarketAsset[];
  mode: MarketMode;
  global: MarketGlobal;
  sentiment: { value: number; label: string; updatedAt: string } | null;
  updatedAt: string;
}) {
  const sorted = [...assets].sort((a, b) => b.change24h - a.change24h);
  const gainers = sorted.slice(0, 3);
  const losers = sorted.slice(-3).reverse();
  const leaders = ['BTC', 'ETH', 'SOL', 'BNB']
    .map((symbol) => assets.find((asset) => asset.symbol === symbol))
    .filter((asset): asset is MarketAsset => Boolean(asset));

  const capLabel = global.source === 'coingecko' ? 'Global market cap' : 'Tracked market cap';
  const volumeLabel = global.source === 'coingecko' ? 'Global 24h volume' : 'Tracked 24h volume';

  return (
    <section className="surface-dark relative overflow-hidden border-y border-line">
      <div className="pointer-events-none absolute inset-0 grid-overlay opacity-70" aria-hidden="true" />

      <div className="shell relative py-12 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              Market intelligence
            </span>
            <h2 className="mt-3 font-display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-[1.02] text-paper">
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
            <span>{formatDateTime(updatedAt)}</span>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
          {/* Aggregates ------------------------------------------------- */}
          <div>
            <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
              {[
                {
                  term: capLabel,
                  value: `$${formatCompact(global.totalMarketCap)}`,
                  note: `${formatPercent(global.marketCapChange24h)} 24h`,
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
              ].map((stat) => (
                <div key={stat.term} className="bg-ink px-4 py-4">
                  <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.13em] text-faint">
                    {stat.term}
                  </p>
                  <p className="tnum mt-2 font-mono text-[clamp(1.05rem,2vw,1.35rem)] leading-none text-paper">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 font-mono text-[9px] tracking-[0.06em] text-muted">{stat.note}</p>
                </div>
              ))}
            </div>

            <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              {global.source === 'coingecko'
                ? 'Aggregates cover the whole crypto market. Source: CoinGecko /global.'
                : 'Aggregates cover only the assets MOSPHER tracks. They are not global figures.'}
            </p>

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
              <h3 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper-dim">
                Leaders
              </h3>
              <Link
                href="/markets"
                className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper"
              >
                Full board <ArrowUpRight size={11} />
              </Link>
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
                { title: 'Gainers', rows: gainers },
                { title: 'Losers', rows: losers },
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
      </div>
    </section>
  );
}
