import Link from 'next/link';
import { ArrowUpRight, Info } from 'lucide-react';
import { Delta } from '@/components/ui/delta';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { SectionHeading } from '@/components/ui/section-heading';
import { formatCompact, formatCurrency, formatRelative } from '@/lib/format';
import type {
  EditorialPickView,
  RankedAsset,
  RankedStory,
  RankedToken,
} from '@/lib/discovery/types';

/**
 * Homepage discovery board.
 *
 * The editorial picks rail is deliberately separate from the algorithmic story
 * list. Market values are shown as context only; when live data is unavailable
 * the columns state that instead of ranking sample or fixture figures.
 */
export function DiscoverySpotlight({
  stories,
  editorialPicks,
  assets,
  tokens,
  availability,
  notices,
}: {
  stories: RankedStory[];
  editorialPicks: EditorialPickView[];
  assets: RankedAsset[];
  tokens: RankedToken[];
  availability: { market: boolean; tokens: boolean };
  notices: { market: string | null; tokens: string | null; editorial: string | null };
}) {
  return (
    <section className="border-y border-line bg-ink-raised/40">
      <div className="shell py-14 lg:py-20">
        <SectionHeading
          eyebrow="Discovery centre"
          title={
            <>
              The record, ranked
              <br />
              <em className="italic">in the open.</em>
            </>
          }
          description="Trending reporting, editorial picks, market context and Solana pairs — each list states its inputs. Sponsored placements never enter algorithmic trending."
          action={
            <Link
              href="/discover"
              className="link-underline inline-flex items-center gap-1.5 text-[12px] text-paper"
            >
              Full methodology <ArrowUpRight size={13} className="text-signal" />
            </Link>
          }
        />

        <div className="mt-9 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10">
          <div>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-paper-dim">
                <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
                Trending reporting
              </h3>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Recency · readership · sources · events
              </span>
            </div>
            {stories.length > 0 ? (
              <ol className="divide-y divide-line">
                {stories.slice(0, 5).map((ranked, index) => (
                  <li key={ranked.story.slug}>
                    <Link
                      href={`/news/${ranked.story.slug}`}
                      className="group grid grid-cols-1 gap-3 py-4 sm:grid-cols-[30px_minmax(0,1fr)_auto] sm:items-baseline"
                    >
                      <span className="font-mono text-[10px] text-signal">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-[1.2rem] leading-snug text-paper transition-colors group-hover:text-signal">
                            {ranked.story.title}
                          </span>
                          <VerificationBadge
                            status={ranked.story.verification}
                            withTooltip={false}
                          />
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                          <span>{ranked.story.category}</span>
                          <span>{formatRelative(ranked.story.publishedAt)}</span>
                          <span>{ranked.story.sources.length} sources</span>
                          <span>{ranked.basis}</span>
                        </span>
                      </span>
                      <ArrowUpRight
                        size={13}
                        className="hidden text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal sm:block"
                      />
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-8 text-[12.5px] leading-relaxed text-muted">
                No published reporting is ranked right now. Sponsored stories are excluded from
                algorithmic trending by design.
              </p>
            )}
          </div>

          <div className="space-y-5">
            <div className="border border-signal/30 bg-signal-soft/30 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-signal/20 pb-2.5">
                <h3 className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                  Editorial picks
                </h3>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  Human-selected
                </span>
              </div>
              {editorialPicks.length > 0 ? (
                <ul className="mt-2 divide-y divide-signal/15">
                  {editorialPicks.slice(0, 2).map(({ pick, story }) => (
                    <li key={pick.id}>
                      <Link href={`/news/${story.slug}`} className="group block py-2.5">
                        <p className="font-display text-[1.1rem] leading-snug text-paper group-hover:text-signal">
                          {story.title}
                        </p>
                        {pick.note && (
                          <p className="mt-1 line-clamp-2 text-[11px] italic leading-relaxed text-muted">
                            “{pick.note}”
                          </p>
                        )}
                        <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                          {story.category} · {formatRelative(story.publishedAt)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted">
                  {notices.editorial ??
                    'No editorial picks are active. Picks are always manual and never sponsored.'}
                </p>
              )}
            </div>

            <div className="border border-line bg-ink p-4">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
                <h3 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper-dim">
                  Market movers
                </h3>
                <Link href="/markets" className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal">
                  Board
                </Link>
              </div>
              {availability.market ? (
                <ul className="mt-1 divide-y divide-line/70">
                  {assets.slice(0, 4).map(({ asset }) => (
                    <li key={asset.symbol}>
                      <Link
                        href={`/markets/${asset.symbol.toLowerCase()}`}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <span className="flex min-w-0 items-baseline gap-2">
                          <span className="font-mono text-[9px] text-signal">{asset.symbol}</span>
                          <span className="truncate text-[11.5px] text-paper-dim">{asset.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2.5">
                          <span className="tnum font-mono text-[10px] text-paper">
                            {formatCurrency(asset.price)}
                          </span>
                          <Delta value={asset.change24h} size="xs" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                  <Info size={11} className="mt-0.5 shrink-0 text-signal" />
                  {notices.market ?? 'Live market data is unavailable; no movers are ranked.'}
                </p>
              )}
            </div>

            <div className="border border-line bg-ink p-4">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
                <h3 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper-dim">
                  Trending Solana
                </h3>
                <Link
                  href="/markets#tokens"
                  className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal"
                >
                  Watchlist
                </Link>
              </div>
              {availability.tokens ? (
                <ul className="mt-1 divide-y divide-line/70">
                  {tokens.slice(0, 4).map(({ token }) => (
                    <li key={token.address} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-baseline gap-2">
                          <span className="font-mono text-[9px] text-signal">{token.symbol}</span>
                          <span className="text-[11.5px] text-paper-dim">{token.name}</span>
                        </span>
                        <span className="flex items-center gap-2.5">
                          <span className="tnum font-mono text-[10px] text-paper">
                            {formatCurrency(token.priceUsd)}
                          </span>
                          <Delta value={token.change24h} size="xs" />
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        ${formatCompact(token.liquidityUsd)} liquidity · {token.dex}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                  <Info size={11} className="mt-0.5 shrink-0 text-signal" />
                  {notices.tokens ?? 'Live Solana token data is unavailable.'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
