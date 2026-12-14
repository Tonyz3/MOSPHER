'use client';

import { useEffect, useState } from 'react';
import { Coins, ExternalLink, ShieldAlert } from 'lucide-react';
import type { ArticleToken } from '@/lib/publishing/types';
import type { TokenMarketSnapshot, TokenMintInfo } from '@/lib/solana/types';
import { formatCompact, formatCurrency, formatPercent } from '@/lib/format';

type TokenIntel = {
  token: TokenMintInfo | null;
  markets: TokenMarketSnapshot | null;
};

const shortMint = (mint: string) => `${mint.slice(0, 6)}…${mint.slice(-6)}`;

const explorerLink = (mint: string, cluster: ArticleToken['cluster']) =>
  `https://explorer.solana.com/address/${mint}${
    cluster === 'mainnet-beta' ? '' : `?cluster=${cluster === 'devnet' ? 'devnet' : 'testnet'}`
  }`;

/**
 * Reader-facing token intelligence.
 *
 * Market data is fetched after render so publishing never blocks on an external
 * API. Every figure is attributed; when an index has no market or the token is
 * on devnet, the panel says so instead of inventing a price. There is no in-app
 * swap and no implied endorsement: the only trade action is an external link,
 * and only for mainnet tokens.
 */
export function ReaderTokenPanel({ tokens }: { tokens: ArticleToken[] }) {
  const [intel, setIntel] = useState<Record<string, TokenIntel>>({});

  useEffect(() => {
    if (tokens.length === 0) return;
    const controller = new AbortController();
    let cancelled = false;

    for (const token of tokens) {
      fetch(`/api/solana/tokens/${encodeURIComponent(token.mint)}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const payload = (await response.json()) as {
            token?: TokenMintInfo;
            markets?: TokenMarketSnapshot;
            error?: string;
          };
          if (!response.ok) return;
          if (!cancelled) {
            setIntel((current) => ({
              ...current,
              [token.mint]: {
                token: payload.token ?? null,
                markets: payload.markets ?? null,
              },
            }));
          }
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [tokens]);

  if (tokens.length === 0) return null;

  return (
    <div className="border border-line">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <Coins size={12} className="text-signal" />
        <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
          Associated tokens
        </h2>
      </div>
      <ul className="divide-y divide-line">
        {tokens.map((token) => {
          const info = intel[token.mint];
          const markets = info?.markets;
          const top = markets?.markets?.[0];
          const coinId = token.coingeckoId;
          return (
            <li key={token.mint} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] text-paper">
                    {token.symbol ?? 'Unknown symbol'}{' '}
                    <span className="text-faint">· {token.name ?? 'Mint-only metadata'}</span>
                  </p>
                  <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {token.program} · {token.decimals} decimals · {token.cluster}
                  </p>
                </div>
                {coinId && (
                  <a
                    href={`https://www.coingecko.com/en/coins/${encodeURIComponent(coinId)}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex shrink-0 items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal"
                  >
                    CoinGecko <ExternalLink size={8} />
                  </a>
                )}
              </div>

              <a
                href={explorerLink(token.mint, token.cluster)}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-1 inline-flex items-center gap-1 break-all font-mono text-[8px] text-faint transition-colors hover:text-signal"
              >
                {shortMint(token.mint)} <ExternalLink size={9} />
              </a>

              <div className="mt-2 rounded-xs border border-line/60 bg-panel/20 px-2.5 py-2">
                <p className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-faint">
                  Market intelligence
                </p>
                {!markets ? (
                  <p className="mt-1 text-[9.5px] text-faint">Loading indexed market data…</p>
                ) : markets.markets.length === 0 ? (
                  <p className="mt-1 text-[9.5px] leading-relaxed text-faint">
                    {markets.note ??
                      markets.error ??
                      'No indexed DEX market found for this mint.'}
                  </p>
                ) : (
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] text-paper-dim">
                    <span>
                      {top?.priceUsd !== null && top?.priceUsd !== undefined
                        ? formatCurrency(top.priceUsd, top.priceUsd < 1 ? 6 : 2)
                        : '—'}
                    </span>
                    {top?.change24h !== null && top?.change24h !== undefined && (
                      <span className={top.change24h >= 0 ? 'text-up' : 'text-down'}>
                        {formatPercent(top.change24h)}
                      </span>
                    )}
                    <span className="text-faint">
                      Liquidity ${formatCompact(top?.liquidityUsd ?? 0)}
                    </span>
                    <span className="text-faint">
                      Vol ${formatCompact(top?.volume24h ?? 0)}
                    </span>
                    <span className="text-faint">{top?.dexLabel}</span>
                  </div>
                )}
                {markets && markets.markets.length > 0 && (
                  <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                    {markets.source} · refreshed {new Date(markets.fetchedAt).toUTCString()}
                  </p>
                )}
              </div>

              {token.cluster === 'mainnet-beta' ? (
                <a
                  href={`https://jup.ag/swap/SOL-${token.mint}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-2 inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal hover:text-paper"
                >
                  Review on Jupiter <ExternalLink size={9} />
                </a>
              ) : (
                <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {token.cluster} token · no public market · buying not available
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex items-start gap-1.5 border-t border-line px-4 py-2.5">
        <ShieldAlert size={11} className="mt-0.5 shrink-0 text-faint" />
        <p className="text-[9px] leading-relaxed text-faint">
          Association is editorial context, not an endorsement or a price claim. Token markets are
          volatile and may be illiquid. MOSPHER does not custody funds or execute trades; any trade
          opens an external venue where you review fees and sign in your own wallet. Buying a token
          is never support for MOSPHER or its journalists.
        </p>
      </div>
    </div>
  );
}
