'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import type { ArticleToken } from '@/lib/publishing/types';
import type { TokenMarketSnapshot, TokenMintInfo } from '@/lib/solana/types';
import { formatCompact, formatCurrency, formatPercent } from '@/lib/format';

const shortMint = (mint: string) => `${mint.slice(0, 5)}…${mint.slice(-5)}`;

const explorerLink = (mint: string, cluster: ArticleToken['cluster']) =>
  `https://explorer.solana.com/address/${mint}${
    cluster === 'mainnet-beta' ? '' : `?cluster=${cluster === 'devnet' ? 'devnet' : 'testnet'}`
  }`;

export function TokenAssociation({
  articleId,
  tokens,
  onChange,
}: {
  articleId?: string;
  tokens: ArticleToken[];
  onChange: (tokens: ArticleToken[]) => void;
}) {
  const router = useRouter();
  const [mint, setMint] = useState('');
  const [lookup, setLookup] = useState<{
    token: TokenMintInfo;
    markets: TokenMarketSnapshot;
  } | null>(null);
  const [loading, setLoading] = useState<'lookup' | 'attach' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const lookupMint = async () => {
    const value = mint.trim();
    if (!value) return;
    setLoading('lookup');
    setError(null);
    setNotice(null);
    setLookup(null);
    try {
      const response = await fetch(`/api/solana/tokens/${encodeURIComponent(value)}`);
      const payload = (await response.json()) as {
        token?: TokenMintInfo;
        markets?: TokenMarketSnapshot;
        error?: string;
      };
      if (!response.ok || !payload.token || !payload.markets) {
        throw new Error(payload.error ?? 'Could not resolve that mint.');
      }
      setLookup({ token: payload.token, markets: payload.markets });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not resolve that mint.');
    } finally {
      setLoading(null);
    }
  };

  const attach = async () => {
    if (!articleId || !lookup) return;
    setLoading('attach');
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/studio/articles/${articleId}/tokens`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mint: lookup.token.mint }),
      });
      const payload = (await response.json()) as {
        article?: { tokens: ArticleToken[] };
        error?: string;
      };
      if (!response.ok || !payload.article) {
        throw new Error(payload.error ?? 'Could not attach the token.');
      }
      onChange(payload.article.tokens);
      setMint('');
      setLookup(null);
      setNotice('SPL mint attached and verified against the configured cluster.');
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
      const response = await fetch(`/api/studio/articles/${articleId}/tokens`, {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mint: token.mint }),
      });
      const payload = (await response.json()) as {
        article?: { tokens: ArticleToken[] };
        error?: string;
      };
      if (!response.ok || !payload.article) {
        throw new Error(payload.error ?? 'Could not remove the token.');
      }
      onChange(payload.article.tokens);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not remove the token.');
    } finally {
      setLoading(null);
    }
  };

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
            Save the draft first. Token association needs an article id so metadata can be stored
            with the publication.
          </p>
        ) : (
          <>
            <label htmlFor="token-mint" className="label">
              Existing SPL mint
            </label>
            <div className="flex gap-1.5">
              <input
                id="token-mint"
                value={mint}
                onChange={(event) => {
                  setMint(event.target.value.trim());
                  setLookup(null);
                  setNotice(null);
                }}
                placeholder="Mint address"
                className="h-8 min-w-0 flex-1 rounded-xs border border-line bg-ink-raised px-2 font-mono text-[10px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
              />
              <button
                type="button"
                onClick={lookupMint}
                disabled={loading !== null || mint.length < 32}
                className="btn btn-outline h-8 px-2.5 text-[9.5px] disabled:opacity-40"
              >
                <Search size={11} /> {loading === 'lookup' ? 'Checking…' : 'Check'}
              </button>
            </div>

            {lookup && (
              <div className="rounded-xs border border-signal/30 bg-signal/[0.04] p-2.5">
                <p className="text-[11px] text-paper">
                  {lookup.token.symbol ?? 'No symbol'} · {lookup.token.name ?? 'Mint-only metadata'}
                </p>
                <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {lookup.token.program} · {lookup.token.decimals} decimals · supply{' '}
                  {lookup.token.supply} · {lookup.token.metadataSource}
                </p>
                <p className="mt-1 font-mono text-[8px] text-faint">
                  {lookup.token.mintAuthority
                    ? 'Mint authority still active'
                    : 'Mint authority revoked'}
                  {' · '}
                  {lookup.token.freezeAuthority ? 'Freeze authority active' : 'Freeze authority revoked'}
                </p>

                <div className="mt-2 border-t border-signal/20 pt-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                    DEX markets
                  </p>
                  {lookup.markets.markets.length === 0 ? (
                    <p className="mt-1 text-[9.5px] leading-relaxed text-faint">
                      {lookup.markets.note ?? lookup.markets.error ?? 'No indexed market found.'}
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {lookup.markets.markets.map((market) => (
                        <li key={market.pairAddress} className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[8.5px] text-paper-dim">
                            {market.dexLabel} · {market.baseSymbol ?? ''}/{market.quoteSymbol ?? ''}
                            {market.supported ? '' : ' · unlisted venue'}
                          </span>
                          <a
                            href={market.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
                          >
                            {market.priceUsd !== null
                              ? formatCurrency(market.priceUsd, market.priceUsd < 1 ? 6 : 2)
                              : '—'}
                            {market.change24h !== null ? ` ${formatPercent(market.change24h)}` : ''}
                            <ExternalLink size={9} />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {lookup.markets.note && lookup.markets.markets.length > 0 && (
                    <p className="mt-1 text-[9px] leading-relaxed text-faint">{lookup.markets.note}</p>
                  )}
                  <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                    Liquidity{' '}
                    {lookup.markets.markets[0]?.liquidityUsd !== null
                      ? `$${formatCompact(lookup.markets.markets[0]?.liquidityUsd ?? 0)}`
                      : '—'}
                    {' · '}
                    {lookup.markets.source === 'DexScreener' ? 'DexScreener' : 'unavailable'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={attach}
                  disabled={loading !== null || tokens.some((token) => token.mint === lookup.token.mint)}
                  className="btn btn-signal mt-2 h-8 w-full text-[9.5px] disabled:opacity-40"
                >
                  <Plus size={11} />
                  {tokens.some((token) => token.mint === lookup.token.mint)
                    ? 'Already attached'
                    : loading === 'attach'
                      ? 'Attaching…'
                      : 'Attach to story'}
                </button>
              </div>
            )}

            <p className="text-[9px] leading-relaxed text-faint">
              Linking an existing SPL token adds context only. It is not an endorsement, a
              promotion, or a claim about price. Metadata is read from the mint and Metaplex
              account on the configured cluster; DEX discovery is mainnet-only.
            </p>
          </>
        )}

        {error && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10px] text-down">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-up">
            <Check size={10} /> {notice}
          </p>
        )}
      </div>
    </section>
  );
}
