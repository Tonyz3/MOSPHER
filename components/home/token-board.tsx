import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Delta } from '@/components/ui/delta';
import { formatCompact, formatCurrency, formatDateTime } from '@/lib/format';
import type { TokenSnapshot } from '@/lib/types';

/**
 * A desk-curated Solana watchlist, not an algorithmic "what is pumping" feed.
 * Every figure is attributed to DexScreener, and the fixture path is labelled
 * in the header as well as the footer.
 */
export function TokenBoard({ snapshot }: { snapshot: TokenSnapshot }) {
  return (
    <div className="border border-line bg-ink-raised">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.15em] text-paper-dim">
          <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
          Solana watchlist
          <span className="text-faint">· {snapshot.tokens.length} pairs · desk-curated</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[8px] uppercase tracking-[0.13em]">
          <span className="hidden text-faint sm:inline">{formatDateTime(snapshot.updatedAt)}</span>
          <span
            className={`inline-flex items-center gap-1.5 ${
              snapshot.mode === 'live' ? 'text-up' : 'text-faint'
            }`}
            title={snapshot.notice ?? 'Pairs, liquidity and volume from the DexScreener public API.'}
          >
            <span className={`h-1 w-1 rounded-full ${snapshot.mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
            {snapshot.mode === 'live' ? 'DexScreener · live' : 'Fixture · not live'}
          </span>
        </div>
      </div>

      {/*
        `relative` keeps absolutely positioned `.sr-only` table labels inside the
        scroller's containing block. Without it they escape the overflow clip and
        widen the whole document (a real mobile horizontal-scroll bug).
      */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line">
              {[
                'Token',
                'Price',
                '24h',
                'Liquidity',
                '24h volume',
                'Market cap',
                'Venue',
                'DexScreener',
              ].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 font-mono text-[9px] font-normal uppercase tracking-[0.15em] text-faint last:text-right"
                >
                  <span className={label === 'DexScreener' ? 'sr-only' : undefined}>{label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {snapshot.tokens.map((token) => (
              <tr key={token.address} className="group border-b border-line/70 transition-colors hover:bg-panel/60">
                <td className="px-4 py-3.5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-[10.5px] tracking-[0.1em] text-signal">
                      {token.symbol}
                    </span>
                    <span className="text-[13px] text-paper">{token.name}</span>
                  </div>
                  {token.relatedStory ? (
                    <Link
                      href={`/news/${token.relatedStory.slug}`}
                      className="mt-1 block max-w-[26ch] truncate text-[11px] text-muted transition-colors hover:text-signal"
                    >
                      Coverage: {token.relatedStory.title}
                    </Link>
                  ) : (
                    <span className="mt-1 block font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      No coverage yet
                    </span>
                  )}
                </td>
                <td className="tnum whitespace-nowrap px-4 py-3.5 font-mono text-[12px] text-paper">
                  {formatCurrency(token.priceUsd)}
                </td>
                <td className="px-4 py-3.5">
                  <Delta value={token.change24h} size="xs" showArrow={false} />
                </td>
                <td className="tnum whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-muted">
                  ${formatCompact(token.liquidityUsd)}
                </td>
                <td className="tnum whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-muted">
                  ${formatCompact(token.volume24h)}
                </td>
                <td className="tnum whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-muted">
                  {token.marketCap ? `$${formatCompact(token.marketCap)}` : '—'}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                  {token.dex}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <a
                    href={token.pairUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-faint transition-colors hover:text-signal"
                    aria-label={`Open ${token.symbol} on DexScreener`}
                  >
                    DEX <ArrowUpRight size={10} />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3.5 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
        <span>
          {snapshot.mode === 'live'
            ? 'Prices and liquidity from DexScreener · 60s cache · deepest pair per token'
            : snapshot.notice ?? 'DexScreener unreachable · illustrative fixture values'}
        </span>
        <span>Not a recommendation · no token promotions</span>
      </div>
    </div>
  );
}
