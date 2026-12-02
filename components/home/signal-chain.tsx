import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { Delta } from '@/components/ui/delta';
import { formatCurrency } from '@/lib/format';
import type { EventRecord, MarketAsset, Story } from '@/lib/types';

export function SignalChain({
  story,
  assets,
  event,
}: {
  story: Story;
  assets: MarketAsset[];
  event?: EventRecord;
}) {
  return (
    <div className="border border-line bg-panel/40">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">Signal chain</span>
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
          <span className="h-1 w-1 animate-blink rounded-full bg-signal" />
          Traceable
        </span>
      </div>

      <div className="divide-y divide-line">
        <div className="p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
              01 / Reporting
            </span>
            <VerificationBadge status={story.verification} withTooltip={false} />
          </div>
          <Link
            href={`/news/${story.slug}`}
            className="mt-2.5 block font-display text-[1.3rem] leading-snug text-paper hover:text-signal"
          >
            {story.title}
          </Link>
          <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
            {story.sources.length} sources · {story.author.name}
          </p>
        </div>

        <div className="p-4">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
            02 / Market context
          </span>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {assets.slice(0, 2).map((asset) => (
              <Link
                key={asset.symbol}
                href={`/markets/${asset.symbol.toLowerCase()}`}
                className="group flex items-center justify-between border border-line px-2.5 py-2 transition-colors hover:border-line-strong"
              >
                <span className="font-mono text-[10px] tracking-[0.1em] text-paper-dim">{asset.symbol}</span>
                <span className="flex items-center gap-2">
                  <span className="tnum font-mono text-[10px] text-paper">
                    {formatCurrency(asset.price, asset.price >= 100 ? 0 : 3)}
                  </span>
                  <Delta value={asset.change24h} size="xs" showArrow={false} />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="p-4">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
            03 / Event record
          </span>
          {event ? (
            <Link
              href={`/events#${event.slug}`}
              className="group mt-2.5 flex items-start justify-between gap-3 border border-line px-2.5 py-2.5 transition-colors hover:border-line-strong"
            >
              <span>
                <span className="block text-[12px] text-paper group-hover:text-signal">{event.title}</span>
                <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                  {event.timeline.length} entries · {event.sourceCount} sources
                </span>
              </span>
              <ArrowUpRight size={13} className="mt-1 shrink-0 text-faint group-hover:text-signal" />
            </Link>
          ) : (
            <p className="mt-2 text-[11px] text-muted">No event record linked.</p>
          )}
        </div>
      </div>

      <div className="border-t border-line px-4 py-3">
        <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
          A story, the assets it moves, the event it belongs to. One addressable record.
        </p>
      </div>
    </div>
  );
}
