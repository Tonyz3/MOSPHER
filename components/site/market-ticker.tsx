import { Delta } from '@/components/ui/delta';
import { formatCurrency } from '@/lib/format';
import type { MarketAsset, MarketMode } from '@/lib/types';

export function MarketTicker({ assets, mode }: { assets: MarketAsset[]; mode: MarketMode }) {
  const items = [...assets, ...assets, ...assets];

  return (
    <div className="flex h-9 items-center gap-4 text-[10px]">
      <div className="flex shrink-0 items-center gap-2 pl-[clamp(1.15rem,4vw,3.5rem)]">
        <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
        <span className="font-mono uppercase tracking-[0.2em] text-paper-dim">The tape</span>
      </div>

      <div className="mask-fade-x relative min-w-0 flex-1 overflow-hidden">
        <div
          className="flex w-max animate-marquee items-center gap-7 py-2 hover:[animation-play-state:paused]"
          aria-label="Market prices"
        >
          {items.map((asset, index) => (
            <span
              key={`${asset.symbol}-${index}`}
              className="inline-flex shrink-0 items-center gap-2 font-mono tnum"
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

      <div className="flex shrink-0 items-center gap-2 pr-[clamp(1.15rem,4vw,3.5rem)]">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[8px] uppercase tracking-[0.14em] ${
            mode === 'live' ? 'border-up/35 text-up' : 'border-line text-faint'
          }`}
          title={
            mode === 'live'
              ? 'Live prices from CoinGecko, cached for 30 seconds.'
              : 'CoinGecko was unreachable. These values are illustrative, not live.'
          }
        >
          <span className={`h-1 w-1 rounded-full ${mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
          {mode === 'live' ? 'CoinGecko · live' : 'Sample · not live'}
        </span>
      </div>
    </div>
  );
}
