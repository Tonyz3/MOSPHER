import { LogoMark } from '@/components/brand/logo';
import { Delta } from '@/components/ui/delta';
import { formatCurrency } from '@/lib/format';
import type { MarketAsset } from '@/lib/types';

/**
 * The homepage hero instrument: a fixed-orbit readout of the market snapshot.
 * Decorative rings rotate; the ticker labels stay upright for legibility.
 */
export function SignalOrb({ assets }: { assets: MarketAsset[] }) {
  const focus = assets.find((asset) => asset.symbol === 'BTC') ?? assets[0];
  const satellites = assets.filter((asset) => asset.symbol !== focus.symbol).slice(0, 5);
  const radius = 41;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[410px]">
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(29,63,191,0.10),transparent_62%)]" />

      <div className="absolute inset-[4%] rounded-full border border-line" />
      <div className="absolute inset-[14%] rounded-full border border-line" />
      <div className="absolute inset-[27%] rounded-full border border-line/70" />

      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full animate-orbit-slow text-line-strong"
        aria-hidden="true"
      >
        <circle
          cx="100"
          cy="100"
          r="82"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.5"
          strokeDasharray="1 6"
        />
      </svg>
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full animate-orbit text-signal/30"
        aria-hidden="true"
      >
        <circle
          cx="100"
          cy="100"
          r="92"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          strokeDasharray="26 320"
          strokeLinecap="round"
        />
      </svg>

      <div className="absolute inset-[36%] rounded-full border border-line-strong/70 bg-ink-raised/80 backdrop-blur-sm" />
      <div className="absolute inset-[37%] rounded-full border border-signal/20 animate-breathe" />

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <LogoMark className="mb-2 h-4 w-4 text-paper/70" />
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-faint">
          {focus.symbol} / USD
        </span>
        <span className="tnum mt-1 font-display text-[clamp(1.65rem,4.4vw,2.35rem)] leading-none tracking-[-0.01em] text-paper">
          {formatCurrency(focus.price)}
        </span>
        <Delta value={focus.change24h} size="xs" className="mt-1.5" />
      </div>

      {satellites.map((asset, index) => {
        const angle = (-90 + (360 / satellites.length) * index) * (Math.PI / 180);
        const x = 50 + radius * Math.cos(angle);
        const y = 50 + radius * Math.sin(angle);
        return (
          <div
            key={asset.symbol}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <div className="flex flex-col items-center gap-0.5 rounded-sm border border-line bg-ink/85 px-2 py-1 backdrop-blur-sm">
              <span className="font-mono text-[8px] tracking-[0.16em] text-muted">{asset.symbol}</span>
              <span className="tnum font-mono text-[9px] text-paper-dim">
                {formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
