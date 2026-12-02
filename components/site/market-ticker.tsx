import { Delta } from '@/components/ui/delta';
import { formatCurrency, formatTime } from '@/lib/format';
import type { MarketAsset, MarketMode } from '@/lib/types';

export function MarketTicker({
  assets,
  mode,
  updatedAt,
}: {
  assets: MarketAsset[];
  mode: MarketMode;
  updatedAt?: string;
}) {
  const items = [...assets, ...assets, ...assets];
  const liveFreshness = updatedAt ? `Last updated ${formatTime(updatedAt)} UTC.` : undefined;
  const sampleFreshness = updatedAt
    ? `Sample generated ${formatTime(updatedAt)} UTC, not a price update.`
    : undefined;

  return (
    <div className="flex h-9 items-stretch text-[10.5px]">
      <div className="flex shrink-0 items-center gap-2 border-r border-line/70 pl-[clamp(1.15rem,4vw,3.5rem)] pr-4">
        <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
        <span className="font-mono uppercase tracking-[0.2em] text-paper-dim">The tape</span>
        <span className="hidden font-mono text-[8px] uppercase tracking-[0.12em] text-faint sm:inline">
          24h
        </span>
      </div>

      <div className="mask-fade-x relative min-w-0 flex-1 overflow-hidden">
        <div
          className="flex w-max animate-marquee items-stretch hover:[animation-play-state:paused]"
          aria-label="Market prices"
        >
          {items.map((asset, index) => (
            <span
              key={`${asset.symbol}-${index}`}
              className="inline-flex shrink-0 items-center gap-2.5 border-r border-line/40 px-4 py-2 font-mono tnum"
              aria-hidden={index >= assets.length ? true : undefined}
            >
              <span className="tracking-[0.12em] text-faint">{asset.symbol}</span>
              <span className="text-paper-dim">
                {formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}
              </span>
              <Delta value={asset.change24h} size="xs" showArrow={false} />
            </span>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-l border-line/70 pl-3 pr-[clamp(1.15rem,4vw,3.5rem)]">
        {updatedAt ? (
          <span className="hidden font-mono text-[8px] uppercase tracking-[0.12em] text-faint xl:inline">
            {formatTime(updatedAt)} UTC
          </span>
        ) : null}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[8px] uppercase tracking-[0.14em] ${
            mode === 'live' ? 'border-up/35 text-up' : 'border-line text-faint'
          }`}
          title={
            mode === 'live'
              ? `${liveFreshness ?? ''} Live prices from CoinGecko, cached for 30–60 seconds.`
              : `CoinGecko was unreachable. These values are illustrative, not live. ${
                  sampleFreshness ?? ''
                }`
          }
        >
          <span className={`h-1 w-1 rounded-full ${mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
          <span className="hidden sm:inline">
            {mode === 'live' ? 'CoinGecko · live' : 'Sample · not live'}
          </span>
          <span className="sm:hidden">{mode === 'live' ? 'Live' : 'Sample'}</span>
        </span>
      </div>
    </div>
  );
}
