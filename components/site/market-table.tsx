'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { Delta } from '@/components/ui/delta';
import { Sparkline } from '@/components/ui/sparkline';
import { formatCompact, formatCurrency } from '@/lib/format';
import type { MarketAsset, MarketMode } from '@/lib/types';

type SortKey = 'symbol' | 'price' | 'change24h' | 'marketCap' | 'volume24h';

const columns: { key: SortKey; label: string; className?: string }[] = [
  { key: 'symbol', label: 'Asset' },
  { key: 'price', label: 'Price' },
  { key: 'change24h', label: '24h' },
  { key: 'marketCap', label: 'Market cap', className: 'hidden md:table-cell' },
  { key: 'volume24h', label: 'Volume 24h', className: 'hidden lg:table-cell' },
];

export function MarketTable({
  assets,
  mode,
  compact = false,
}: {
  assets: MarketAsset[];
  mode: MarketMode;
  compact?: boolean;
}) {
  const [sort, setSort] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'marketCap',
    direction: 'desc',
  });

  const rows = useMemo(() => {
    const sorted = [...assets].sort((a, b) => {
      if (sort.key === 'symbol') return a.symbol.localeCompare(b.symbol);
      return (a[sort.key] as number) - (b[sort.key] as number);
    });
    return sort.direction === 'desc' ? sorted.reverse() : sorted;
  }, [assets, sort]);

  const toggle = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'desc' ? 'asc' : 'desc' }
        : { key, direction: key === 'symbol' ? 'asc' : 'desc' },
    );
  };

  return (
    <div>
      {/* See token-board.tsx: the positioned scroller confines `.sr-only` labels. */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-2.5 pr-3 font-mono text-[9px] font-normal uppercase tracking-[0.16em] text-faint">
                <span className="sr-only">Rank</span>#
              </th>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    sort.key === column.key
                      ? sort.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className={`py-2.5 pr-3 font-mono text-[9px] font-normal uppercase tracking-[0.16em] text-faint ${column.className ?? ''}`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(column.key)}
                    className="group inline-flex items-center gap-1.5 transition-colors hover:text-paper"
                  >
                    {column.label}
                    <ArrowUpDown
                      size={10}
                      className={`transition-opacity ${
                        sort.key === column.key ? 'opacity-100 text-signal' : 'opacity-0 group-hover:opacity-50'
                      }`}
                    />
                  </button>
                </th>
              ))}
              <th scope="col" className="hidden py-2.5 pr-3 text-right font-mono text-[9px] font-normal uppercase tracking-[0.16em] text-faint sm:table-cell">
                7d
              </th>
              {!compact && (
                <th scope="col" className="w-8 py-2.5">
                  <span className="sr-only">Open asset page</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((asset, index) => (
              <tr key={asset.id} className="group border-b border-line/70 transition-colors hover:bg-panel/70">
                <td className="py-3.5 pr-3 font-mono text-[10px] text-faint">
                  {String(index + 1).padStart(2, '0')}
                </td>
                <td className="py-3.5 pr-3">
                  <Link href={`/markets/${asset.symbol.toLowerCase()}`} className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[9px] text-paper-dim">
                      {asset.symbol.slice(0, 2)}
                    </span>
                    <span>
                      <span className="block text-[13px] font-medium text-paper group-hover:text-signal">
                        {asset.name}
                      </span>
                      <span className="block font-mono text-[9px] tracking-[0.1em] text-faint">
                        {asset.symbol}
                        {asset.rank ? ` · #${asset.rank}` : ''}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="tnum py-3.5 pr-3 font-mono text-[12px] text-paper">
                  {formatCurrency(asset.price)}
                </td>
                <td className="py-3.5 pr-3">
                  <Delta value={asset.change24h} size="xs" />
                </td>
                <td className="tnum hidden py-3.5 pr-3 font-mono text-[11px] text-muted md:table-cell">
                  ${formatCompact(asset.marketCap)}
                </td>
                <td className="tnum hidden py-3.5 pr-3 font-mono text-[11px] text-muted lg:table-cell">
                  ${formatCompact(asset.volume24h)}
                </td>
                <td className="hidden py-3.5 pr-3 text-right sm:table-cell">
                  <Sparkline
                    data={asset.sparkline}
                    positive={asset.change24h >= 0}
                    width={88}
                    height={26}
                    className="ml-auto"
                  />
                </td>
                {!compact && (
                  <td className="py-3.5 text-right">
                    <Link
                      href={`/markets/${asset.symbol.toLowerCase()}`}
                      className="font-mono text-[10px] text-faint transition-colors group-hover:text-signal"
                      aria-label={`Open ${asset.name} market page`}
                    >
                      ↗
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
        <span>
          {mode === 'live' ? 'Live · CoinGecko · 30–60s cache' : 'CoinGecko unreachable · illustrative sample'}
        </span>
        <span>Prices in USD</span>
      </div>
    </div>
  );
}
