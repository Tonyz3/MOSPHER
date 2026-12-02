import { Delta } from '@/components/ui/delta';
import { formatCurrency } from '@/lib/format';
import type { MarketAsset, MarketMode } from '@/lib/types';

export function MarketTicker({ assets, mode }: { assets: MarketAsset[]; mode: MarketMode }) {
  const block = [...assets, ...assets];
  const items = [...block, ...block];

  return (
    <div className="flex h-9 items-center gap-4 border-b border-line/80 text-[10px]">
      <div className="flex shrink-0 items-center gap-2 pl-[clamp(1.15rem,4vw,3.5rem)]">
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-signal" />
        </span>
        <span className="font-mono uppercase tracking-[0.2em] text-muted">Markets</span>
      </div>

      <div className="mask-fade-x relative min-w-0 flex-1 overflow-hidden">
        <div className="flex w-max animate-marquee items-center gap-7 py-2 hover:[animation-play-state:paused]">
          {items.map((asset, index) => (
            <span
              key={`${asset.symbol}-${index}`}
              className="inline-flex shrink-0 items-center gap-2 font-mono tnum"
              aria-hidden={index >= items.length / 2 ? true : undefined}
            >
              <span className="tracking-[0.12em] text-faint">{asset.symbol}</span>
              <span className="text-paper-dim">{formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}</span>
              <Delta value={asset.change24h} size="xs" showArrow={false} />
            </span>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 pr-[clamp(1.15rem,4vw,3.5rem)]">
        {mode === 'sample' ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-1 font-mono text-[8px] uppercase tracking-[0.16em] text-faint"
            title="Illustrative values. Configure COINGECKO_API_KEY for live prices."
          >
            <span className="h-1 w-1 rounded-full bg-faint" />
            Sample
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-up/30 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.16em] text-up">
            <span className="h-1 w-1 rounded-full bg-up" />
            Live
          </span>
        )}
      </div>
    </div>
  );
}
