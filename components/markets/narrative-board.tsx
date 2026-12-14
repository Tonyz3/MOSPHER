import { ArrowUpRight, Flame, Sparkles } from 'lucide-react';
import { Delta } from '@/components/ui/delta';
import { formatCompact, formatCurrency } from '@/lib/format';
import { COINGECKO_URL, coingeckoCategoryUrl } from '@/lib/markets';
import type { MarketIntelligence } from '@/lib/types';

/**
 * Narrative board.
 *
 * Every figure is a CoinGecko category aggregate. A narrative whose category
 * did not arrive is shown as unavailable rather than filled with a placeholder.
 * The descriptive line is MOSPHER framing, clearly separate from the numbers.
 */
export function NarrativeBoard({ intelligence }: { intelligence?: MarketIntelligence }) {
  const narratives = intelligence?.narratives ?? [];

  return (
    <section id="narratives" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <span className="eyebrow eyebrow-signal">
            <span className="eyebrow-line" />
            Narratives
          </span>
          <h2 className="mt-3 font-display text-[clamp(1.8rem,3.4vw,2.6rem)] leading-none text-paper">
            The themes behind <em className="italic text-signal">the tape.</em>
          </h2>
        </div>
        <p className="max-w-md text-[11.5px] leading-relaxed text-muted">
          Category capitalisation and 24-hour change from{' '}
          <a
            href={`${COINGECKO_URL}/en/categories`}
            target="_blank"
            rel="noreferrer"
            className="text-paper underline decoration-line-strong underline-offset-2 hover:text-signal"
          >
            CoinGecko categories
          </a>
          . The one-line description is MOSPHER framing, not a data input.
        </p>
      </div>

      {!intelligence ? (
        <p className="mt-5 border-l-2 border-signal/60 pl-3 text-[11.5px] leading-relaxed text-muted">
          Narrative aggregates are unavailable right now. MOSPHER does not substitute sample
          category figures; the board retries automatically.
        </p>
      ) : (
        <>
          {intelligence.notice ? (
            <p className="mt-5 border-l-2 border-signal/60 pl-3 text-[11px] leading-relaxed text-muted">
              {intelligence.notice}
            </p>
          ) : null}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {narratives.map((narrative) => {
              const available = narrative.marketCap !== null || narrative.change24h !== null;
              return (
                <article key={narrative.id} className="border border-line bg-panel/30 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                        {narrative.label}
                      </p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                        {narrative.description}
                      </p>
                    </div>
                    <a
                      href={coingeckoCategoryUrl(narrative.id)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${narrative.label} category on CoinGecko`}
                      className="text-faint transition-colors hover:text-signal"
                    >
                      <ArrowUpRight size={12} />
                    </a>
                  </div>

                  {available ? (
                    <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
                      <div>
                        <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                          Market cap
                        </p>
                        <p className="tnum mt-1 font-mono text-[13px] text-paper">
                          {narrative.marketCap !== null
                            ? `$${formatCompact(narrative.marketCap)}`
                            : 'Unavailable'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                          24h
                        </p>
                        <p className="mt-1">
                          {narrative.change24h !== null ? (
                            <Delta value={narrative.change24h} size="xs" />
                          ) : (
                            <span className="font-mono text-[10px] text-faint">—</span>
                          )}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 border-t border-line pt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                      Category data unavailable
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Trending list from CoinGecko `/search/trending`. Trending is an attention
 * signal, not a recommendation, and the label says so.
 */
export function TrendingBoard({ intelligence }: { intelligence?: MarketIntelligence }) {
  const trending = intelligence?.trending ?? [];

  return (
    <section className="border border-line bg-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
          <Flame size={12} className="text-signal" /> Trending now
        </h2>
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          CoinGecko /search/trending
        </span>
      </div>

      {trending.length === 0 ? (
        <p className="px-4 py-6 text-[11px] leading-relaxed text-muted">
          Trending data is unavailable right now. MOSPHER does not invent an attention list.
        </p>
      ) : (
        <ol className="divide-y divide-line">
          {trending.map((coin, index) => (
            <li key={coin.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-4 font-mono text-[9px] text-faint">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span className="font-mono text-[10px] tracking-[0.08em] text-signal">
                    {coin.symbol.toUpperCase()}
                  </span>
                  <span className="truncate text-[11px] text-paper-dim">{coin.name}</span>
                </p>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {coin.marketCapRank ? `Rank #${coin.marketCapRank}` : 'Rank not reported'}
                </p>
              </div>
              {coin.priceUsd !== null && coin.priceUsd !== undefined && (
                <span className="tnum font-mono text-[10px] text-paper">
                  {formatCurrency(coin.priceUsd, coin.priceUsd >= 100 ? 0 : 4)}
                </span>
              )}
              {coin.change24h !== null && coin.change24h !== undefined && (
                <Delta value={coin.change24h} size="xs" showArrow={false} />
              )}
            </li>
          ))}
        </ol>
      )}

      <p className="border-t border-line px-4 py-2.5 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
        Attention signal only. Not a MOSPHER recommendation or a price target.
      </p>
    </section>
  );
}

/**
 * Rules-based recap. It is derived from the same snapshot the page renders and
 * is explicitly labelled as not AI-written, so a reader can tell data from
 * commentary at a glance.
 */
export function DeskRecap({ recap }: { recap: { headline: string; lines: string[] } }) {
  return (
    <section className="border border-line bg-panel/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
          <Sparkles size={12} className="text-signal" /> Daily recap
        </h2>
        <span className="border border-line px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          Rules-based · not AI
        </span>
      </div>
      <p className="mt-3 font-display text-[1.35rem] leading-tight text-paper">{recap.headline}</p>
      <ul className="mt-3 space-y-1.5">
        {recap.lines.map((line) => (
          <li key={line} className="flex gap-2 text-[11px] leading-relaxed text-muted">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-signal" aria-hidden="true" />
            {line}
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-line pt-3 text-[10px] leading-relaxed text-faint">
        The recap is generated from the figures above. It is not an AI-written opinion and contains
        no price target.
      </p>
    </section>
  );
}
