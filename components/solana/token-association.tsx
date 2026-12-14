'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ExternalLink, Plus, Search, ShieldAlert, Trash2 } from 'lucide-react';
import type { ArticleToken } from '@/lib/publishing/types';
import type {
  TokenMarketSnapshot,
  TokenSearchCandidate,
  TokenSearchResult,
} from '@/lib/solana/types';
import { formatCompact, formatCurrency, formatPercent } from '@/lib/format';

const shortMint = (mint: string) => `${mint.slice(0, 5)}…${mint.slice(-5)}`;

const explorerLink = (mint: string, cluster: ArticleToken['cluster']) =>
  `https://explorer.solana.com/address/${mint}${
    cluster === 'mainnet-beta' ? '' : `?cluster=${cluster === 'devnet' ? 'devnet' : 'testnet'}`
  }`;

const sourceLabel = (source: TokenSearchCandidate['sources'][number]) =>
  source === 'mint' ? 'Mint' : source === 'coingecko' ? 'CoinGecko' : 'DexScreener';

export function TokenAssociation({
  articleId,
  tokens,
  onChange,
  endpoint,
  responseKey = 'article',
  attachLabel = 'Attach to story',
  entityLabel = 'article',
}: {
  articleId?: string;
  tokens: ArticleToken[];
  onChange: (tokens: ArticleToken[]) => void;
  /** Override the token endpoint (used by the event editor). */
  endpoint?: string;
  /** Which property in the JSON response carries the updated record. */
  responseKey?: 'article' | 'event';
  attachLabel?: string;
  entityLabel?: string;
}) {
  const router = useRouter();
  const tokenEndpoint = endpoint ?? `/api/studio/articles/${articleId}/tokens`;
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<TokenSearchResult | null>(null);
  const [selected, setSelected] = useState<TokenSearchCandidate | null>(null);
  const [markets, setMarkets] = useState<TokenMarketSnapshot | null>(null);
  const [loading, setLoading] = useState<'search' | 'markets' | 'attach' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const search = async () => {
    const value = query.trim();
    if (!value) return;
    setLoading('search');
    setError(null);
    setNotice(null);
    setResult(null);
    setSelected(null);
    setMarkets(null);
    try {
      const response = await fetch(`/api/solana/tokens/search?q=${encodeURIComponent(value)}`);
      const payload = (await response.json()) as TokenSearchResult & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? 'Could not search for that token.');
      }
      setResult(payload);
      if (payload.candidates.length === 1) selectCandidate(payload.candidates[0]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not search for that token.');
    } finally {
      setLoading(null);
    }
  };

  const selectCandidate = (candidate: TokenSearchCandidate) => {
    setSelected(candidate);
    setMarkets(candidate.markets ?? null);
    setError(null);
    setNotice(null);
    if (!candidate.markets && candidate.verified) {
      setLoading('markets');
      fetch(`/api/solana/tokens/${encodeURIComponent(candidate.mint)}`)
        .then(async (response) => {
          const payload = (await response.json()) as {
            markets?: TokenMarketSnapshot;
            error?: string;
          };
          if (response.ok && payload.markets) setMarkets(payload.markets);
        })
        .catch(() => undefined)
        .finally(() => setLoading(null));
    }
  };

  const attach = async () => {
    if (!articleId || !selected) return;
    setLoading('attach');
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mint: selected.mint,
          ...(selected.coingeckoId ? { coingeckoId: selected.coingeckoId } : {}),
        }),
      });
      const payload = (await response.json()) as {
        article?: { tokens: ArticleToken[] };
        event?: { tokens: ArticleToken[] };
        error?: string;
      };
      const updated = responseKey === 'event' ? payload.event : payload.article;
      if (!response.ok || !updated) {
        throw new Error(payload.error ?? 'Could not attach the token.');
      }
      onChange(updated.tokens);
      setQuery('');
      setResult(null);
      setSelected(null);
      setMarkets(null);
      setNotice('Mint verified on-chain and attached.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not attach the token.');
    } finally {
      setLoading(null);
    }
  };

  const remove = async (token: ArticleToken) => {
    if (!articleId) return;
    setLoading('remove');
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(tokenEndpoint, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mint: token.mint }),
      });
      const payload = (await response.json()) as {
        article?: { tokens: ArticleToken[] };
        event?: { tokens: ArticleToken[] };
        error?: string;
      };
      const updated = responseKey === 'event' ? payload.event : payload.article;
      if (!response.ok || !updated) {
        throw new Error(payload.error ?? 'Could not remove the token.');
      }
      onChange(updated.tokens);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not remove the token.');
    } finally {
      setLoading(null);
    }
  };

  const alreadyAttached = Boolean(
    selected && tokens.some((token) => token.mint === selected.mint),
  );

  return (
    <section className="border border-line">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
          SPL token association
        </h2>
        <span className="font-mono text-[8px] uppercase text-faint">
          {tokens.length} attached
        </span>
      </div>

      <div className="space-y-3 p-3">
        {tokens.length > 0 && (
          <ul className="space-y-2">
            {tokens.map((token) => (
              <li key={token.mint} className="rounded-xs border border-line/70 p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-paper">
                      {token.symbol ?? 'Unknown symbol'}{' '}
                      <span className="text-faint">· {token.name ?? 'No Metaplex metadata'}</span>
                    </p>
                    <a
                      href={explorerLink(token.mint, token.cluster)}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-0.5 inline-flex items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
                    >
                      {shortMint(token.mint)} <ExternalLink size={9} />
                    </a>
                    <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                      {token.program} · {token.decimals} decimals · {token.metadataSource} ·{' '}
                      {token.cluster}
                      {token.coingeckoId ? ` · CoinGecko ${token.coingeckoId}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(token)}
                    disabled={loading !== null}
                    aria-label={`Remove ${token.symbol ?? token.mint}`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xs text-faint hover:text-down disabled:opacity-40"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!articleId ? (
          <p className="text-[10px] leading-relaxed text-faint">
            Save the draft first. Token association needs a saved {entityLabel} id so metadata can
            be stored with the record.
          </p>
        ) : (
          <>
            <label htmlFor="token-query" className="label">
              Search by name, symbol or mint
            </label>
            <div className="flex gap-1.5">
              <input
                id="token-query"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setResult(null);
                  setSelected(null);
                  setMarkets(null);
                  setNotice(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void search();
                  }
                }}
                placeholder="e.g. JUP, Jupiter, or a mint address"
                className="h-8 min-w-0 flex-1 rounded-xs border border-line bg-ink-raised px-2 font-mono text-[10px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
              />
              <button
                type="button"
                onClick={search}
                disabled={loading !== null || query.trim().length < 2}
                className="btn btn-outline h-8 px-2.5 text-[9.5px] disabled:opacity-40"
              >
                <Search size={11} /> {loading === 'search' ? 'Searching…' : 'Search'}
              </button>
            </div>

            {result && (
              <div className="space-y-2">
                {result.candidates.length === 0 ? (
                  <p className="rounded-xs border border-line/70 p-2 text-[10px] leading-relaxed text-faint">
                    {result.notice ?? 'No token matched that search.'}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {result.candidates.map((candidate) => {
                      const active = selected?.mint === candidate.mint;
                      return (
                        <li key={candidate.mint}>
                          <button
                            type="button"
                            onClick={() => selectCandidate(candidate)}
                            className={`w-full rounded-xs border px-2.5 py-2 text-left transition-colors ${
                              active
                                ? 'border-signal/50 bg-signal/[0.05]'
                                : 'border-line/70 hover:border-line-strong'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex min-w-0 items-center gap-1.5">
                                {candidate.iconUrl && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={candidate.iconUrl}
                                    alt=""
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    className="h-4 w-4 shrink-0 rounded-full border border-line object-cover"
                                  />
                                )}
                                <span className="truncate text-[11px] text-paper">
                                  {candidate.symbol ?? 'Unknown'}{' '}
                                  <span className="text-faint">
                                    · {candidate.name ?? 'Mint-only metadata'}
                                  </span>
                                </span>
                              </span>
                              <span
                                className={`shrink-0 font-mono text-[7.5px] uppercase tracking-[0.1em] ${
                                  candidate.verified ? 'text-up' : 'text-down'
                                }`}
                              >
                                {candidate.verified ? 'Verified' : 'Unverified'}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <span className="truncate font-mono text-[8px] text-faint">
                                {shortMint(candidate.mint)}
                              </span>
                              <span className="shrink-0 font-mono text-[7px] uppercase tracking-[0.1em] text-faint">
                                {candidate.sources.map(sourceLabel).join(' · ')}
                                {candidate.coingeckoId ? ' · CG' : ''}
                              </span>
                            </div>
                            {!candidate.verified && candidate.note && (
                              <p className="mt-1 text-[8.5px] leading-relaxed text-down/90">
                                {candidate.note}
                              </p>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {result.notice && result.candidates.length > 0 && (
                  <p className="text-[9px] leading-relaxed text-faint">{result.notice}</p>
                )}
              </div>
            )}

            {selected && (
              <div
                className={`rounded-xs border p-2.5 ${
                  selected.verified
                    ? 'border-signal/30 bg-signal/[0.04]'
                    : 'border-down/40 bg-down/[0.04]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    {selected.iconUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.iconUrl}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-line object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] text-paper">
                        {selected.symbol ?? 'No symbol'} ·{' '}
                        {selected.name ?? 'Mint-only metadata'}
                      </p>
                      <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {selected.verified
                          ? `${selected.program} · ${selected.decimals} decimals · ${selected.metadataSource}`
                          : `Not resolved on ${selected.cluster}`}
                      </p>
                    </div>
                  </div>
                  {selected.coingeckoId && (
                    <a
                      href={`https://www.coingecko.com/en/coins/${encodeURIComponent(selected.coingeckoId)}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex shrink-0 items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
                    >
                      CoinGecko <ExternalLink size={8} />
                    </a>
                  )}
                </div>

                <a
                  href={explorerLink(selected.mint, selected.cluster)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-1 inline-flex items-center gap-1 break-all font-mono text-[8px] text-faint hover:text-signal"
                >
                  {selected.mint} <ExternalLink size={9} />
                </a>

                {selected.verified && (
                  <div className="mt-2 border-t border-signal/20 pt-2">
                    <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                      Market intelligence
                    </p>
                    {loading === 'markets' ? (
                      <p className="mt-1 text-[9.5px] text-faint">Checking indexed markets…</p>
                    ) : !markets || markets.markets.length === 0 ? (
                      <p className="mt-1 text-[9.5px] leading-relaxed text-faint">
                        {markets?.note ??
                          markets?.error ??
                          'No indexed DEX market found. The mint is still verified on-chain.'}
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {markets.markets.slice(0, 4).map((market) => (
                          <li
                            key={market.pairAddress}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-mono text-[8.5px] text-paper-dim">
                              {market.dexLabel} · {market.baseSymbol ?? ''}/
                              {market.quoteSymbol ?? ''}
                            </span>
                            <a
                              href={market.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex shrink-0 items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
                            >
                              {market.priceUsd !== null
                                ? formatCurrency(market.priceUsd, market.priceUsd < 1 ? 6 : 2)
                                : '—'}
                              {market.change24h !== null
                                ? ` ${formatPercent(market.change24h)}`
                                : ''}
                              <ExternalLink size={9} />
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                    {markets && markets.markets.length > 0 && (
                      <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                        Liquidity ${formatCompact(markets.markets[0]?.liquidityUsd ?? 0)} ·{' '}
                        {markets.source === 'DexScreener' ? 'DexScreener' : 'unavailable'}
                      </p>
                    )}
                  </div>
                )}

                {!selected.verified && (
                  <p className="mt-2 inline-flex items-start gap-1.5 text-[9px] leading-relaxed text-down">
                    <ShieldAlert size={11} className="mt-0.5 shrink-0" />
                    This address did not resolve to an SPL mint on the configured cluster. It
                    cannot be attached. Check the address and cluster.
                  </p>
                )}

                <button
                  type="button"
                  onClick={attach}
                  disabled={loading !== null || !selected.verified || alreadyAttached}
                  className="btn btn-signal mt-2 h-8 w-full text-[9.5px] disabled:opacity-40"
                >
                  <Plus size={11} />
                  {alreadyAttached
                    ? 'Already attached'
                    : loading === 'attach'
                      ? 'Attaching…'
                      : attachLabel}
                </button>
              </div>
            )}

            <p className="text-[9px] leading-relaxed text-faint">
              Link an existing SPL token to add context. It is not an endorsement, a promotion, or a
              price claim. The mint is resolved on-chain before it is stored; a name or ticker
              match alone is never treated as identity. CoinGecko ids are saved only when CoinGecko
              maps the coin to the same Solana mint. DEX discovery is mainnet-only.
            </p>
          </>
        )}

        {error && (
          <p
            role="alert"
            className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10px] text-down"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-up"
          >
            <Check size={10} /> {notice}
          </p>
        )}
      </div>
    </section>
  );
}
