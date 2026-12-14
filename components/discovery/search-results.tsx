'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { formatDate } from '@/lib/format';
import { buildSearchLocations } from '@/lib/discovery/request';
import { MAX_QUERY_LENGTH } from '@/lib/discovery/search';
import type {
  SearchHit,
  SearchKind,
  SearchKindFilter,
  SearchResult,
  SearchSort,
} from '@/lib/discovery/types';

const kindLabels: Record<SearchKind, string> = {
  story: 'Stories',
  event: 'Events',
  asset: 'Assets',
  creator: 'Creators',
  topic: 'Desks',
  page: 'Pages',
};

const kinds: SearchKind[] = ['story', 'event', 'asset', 'creator', 'topic', 'page'];

const examples = [
  { label: 'Solana', query: 'solana' },
  { label: 'Bitcoin', query: 'bitcoin' },
  { label: 'JUP', query: 'JUP' },
  { label: 'Regulation', query: 'regulation' },
  { label: 'Validator economics', query: 'validator' },
  { label: 'CoinGecko', query: 'coingecko' },
];

function ResultRow({ hit }: { hit: SearchHit }) {
  return (
    <li className="border-b border-line/80 first:border-t">
      <Link
        href={hit.href}
        className="group grid grid-cols-1 gap-3 py-4 transition-colors hover:bg-panel/40 sm:grid-cols-[92px_minmax(0,1fr)_auto] sm:gap-5 sm:px-2"
      >
        <span className="pt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
          {kindLabels[hit.kind]}
        </span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-medium leading-snug text-paper transition-colors group-hover:text-signal">
              {hit.title}
            </span>
            {hit.sponsored && (
              <span className="border border-signal/40 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                Sponsored placement
              </span>
            )}
            {hit.verification && (
              <VerificationBadge status={hit.verification} withTooltip={false} />
            )}
          </span>
          <span className="mt-1 line-clamp-2 block text-[12.5px] leading-relaxed text-muted">
            {hit.description}
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
            <span>{hit.source}</span>
            {hit.meta && <span>{hit.meta}</span>}
            {hit.date && <span>{formatDate(hit.date)}</span>}
          </span>
        </span>
        <span className="hidden items-start pt-1 text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal sm:block">
          <ArrowUpRight size={14} />
        </span>
      </Link>
    </li>
  );
}

export function SearchResults({
  initial,
  topics,
}: {
  initial: SearchResult;
  topics: { slug: string; label: string }[];
}) {
  const [input, setInput] = useState(initial.query);
  const [result, setResult] = useState<SearchResult>(initial);
  const [type, setType] = useState<SearchKindFilter>(initial.kind);
  const [sort, setSort] = useState<SearchSort>(initial.sort);
  const [topic, setTopic] = useState(initial.topic ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const firstRun = useRef(true);

  const run = useCallback(
    async (options: {
      query: string;
      kind: SearchKindFilter;
      sort: SearchSort;
      topic: string;
      page: number;
      append: boolean;
    }) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;

      const { request: requestUrl, shareable } = buildSearchLocations({
        query: options.query,
        kind: options.kind,
        sort: options.sort,
        topic: options.topic,
        page: options.page,
        append: options.append,
      });
      window.history.replaceState(null, '', shareable);

      setLoading(true);
      setError(null);
      try {
        const response = await fetch(requestUrl, {
          signal: current.signal,
          headers: { accept: 'application/json' },
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? 'Search is temporarily unavailable.');
        }
        const data = (await response.json()) as SearchResult;
        setResult((previous) => {
          if (!options.append) return data;
          // Guard against an overlapping page (for example a record inserted
          // between requests) so the list never shows the same hit twice.
          const seen = new Set(previous.items.map((hit) => `${hit.kind}:${hit.id}`));
          const items = [...previous.items];
          for (const hit of data.items) {
            const key = `${hit.kind}:${hit.id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            items.push(hit);
          }
          return { ...data, items };
        });
      } catch (requestError) {
        if ((requestError as Error).name === 'AbortError') return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Search is temporarily unavailable.',
        );
      } finally {
        if (controller.current === current) setLoading(false);
      }
    },
    [],
  );

  // Search-as-you-type from the results page, debounced so a fast typist does
  // not generate a request per keystroke. Filter changes share the same debounce
  // instead of firing a second overlapping request. The server paints the first
  // result, so the initial mount is skipped.
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void run({ query: input, kind: type, sort, topic, page: 1, append: false });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [input, run, type, sort, topic]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const nextQuery = params.get('q') ?? '';
      const nextType = (params.get('type') as SearchKindFilter) ?? 'all';
      const nextSort = (params.get('sort') as SearchSort) ?? 'relevance';
      const nextTopic = params.get('topic') ?? '';
      // The debounced effect above performs the fetch after these updates.
      setInput(nextQuery);
      setType(nextType);
      setSort(nextSort);
      setTopic(nextTopic);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void run({ query: input, kind: type, sort, topic, page: 1, append: false });
  };

  const choose = (nextType: SearchKindFilter) => setType(nextType);

  const totalCount = result.groups.reduce((sum, group) => sum + group.count, 0);
  const activeQuery = result.query.trim();

  return (
    <div>
      <form onSubmit={submit} className="relative">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint"
          aria-hidden="true"
        />
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search stories, events, assets, creators, desks…"
          aria-label="Search MOSPHER"
          autoComplete="off"
          spellCheck={false}
          className="h-14 w-full border border-line bg-panel/50 pl-12 pr-28 text-[15px] text-paper outline-none transition-colors placeholder:text-faint focus:border-line-strong"
        />
        <button
          type="submit"
          className="btn btn-primary absolute right-2 top-1/2 h-10 -translate-y-1/2 px-4 text-[11px]"
        >
          Search
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto max-md:scroll-fade-r">
          <button
            type="button"
            onClick={() => choose('all')}
            className={`shrink-0 border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
              type === 'all'
                ? 'border-signal/50 bg-signal/10 text-signal'
                : 'border-line text-muted hover:border-line-strong hover:text-paper'
            }`}
            aria-pressed={type === 'all'}
          >
            All {totalCount > 0 ? <span className="ml-1 text-faint">{totalCount}</span> : null}
          </button>
          {kinds.map((kind) => {
            const group = result.groups.find((entry) => entry.kind === kind);
            if (!group) return null;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => choose(kind)}
                className={`shrink-0 border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
                  type === kind
                    ? 'border-signal/50 bg-signal/10 text-signal'
                    : 'border-line text-muted hover:border-line-strong hover:text-paper'
                }`}
                aria-pressed={type === kind}
              >
                {kindLabels[kind]} <span className="ml-1 text-faint">{group.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal size={13} className="text-faint" aria-hidden="true" />
          <label className="sr-only" htmlFor="search-topic">
            Filter by desk
          </label>
          <select
            id="search-topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            className="h-9 border border-line bg-ink px-2 text-[11px] text-paper outline-none focus:border-line-strong"
          >
            <option value="">All desks</option>
            {topics.map((entry) => (
              <option key={entry.slug} value={entry.slug}>
                {entry.label}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="search-sort">
            Sort results
          </label>
          <select
            id="search-sort"
            value={sort}
            onChange={(event) => setSort(event.target.value as SearchSort)}
            className="h-9 border border-line bg-ink px-2 text-[11px] text-paper outline-none focus:border-line-strong"
          >
            <option value="relevance">Relevance</option>
            <option value="newest">Newest first</option>
          </select>
          {(input || topic || type !== 'all' || sort !== 'relevance') && (
            <button
              type="button"
              onClick={() => {
                setInput('');
                setTopic('');
                setType('all');
                setSort('relevance');
              }}
              className="flex h-9 w-9 items-center justify-center border border-line text-faint transition-colors hover:border-line-strong hover:text-paper"
              aria-label="Clear search and filters"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="flex min-h-[1.5rem] items-center justify-between gap-3 py-3 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
        <span aria-live="polite">
          {loading
            ? 'Searching the published record…'
            : activeQuery
              ? `${result.total} result${result.total === 1 ? '' : 's'} for “${activeQuery}”`
              : 'Search the published record'}
        </span>
        {loading && <Loader2 size={12} className="animate-spin text-signal" />}
      </div>

      {error ? (
        <div className="border border-down/40 bg-down/5 p-6">
          <p className="font-display text-xl text-paper">Search is temporarily unavailable.</p>
          <p className="mt-2 text-[12.5px] text-muted">{error}</p>
          <button
            type="button"
            onClick={() => void run({ query: input, kind: type, sort, topic, page: 1, append: false })}
            className="btn btn-outline mt-4 h-9 px-4 text-[11px]"
          >
            Try again
          </button>
        </div>
      ) : !activeQuery ? (
        <div className="border border-line bg-panel/30 p-6 sm:p-8">
          <p className="font-display text-2xl leading-snug text-paper">
            Start with a desk, a ticker or a handle.
          </p>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted">
            Search covers every published story, event record, tracked asset, Solana watchlist
            token, public creator profile and editorial desk. Drafts and private notes are never
            indexed.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {examples.map((example) => (
              <button
                key={example.query}
                type="button"
                onClick={() => {
                  setInput(example.query);
                  void run({
                    query: example.query,
                    kind: 'all',
                    sort,
                    topic,
                    page: 1,
                    append: false,
                  });
                }}
                className="border border-line px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted transition-colors hover:border-signal/40 hover:text-signal"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>
      ) : result.items.length === 0 ? (
        <div className="border border-line bg-panel/30 px-6 py-12 text-center">
          <p className="font-display text-2xl text-paper">No published record matched.</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted">
            {result.notice ??
              'Try a ticker, a desk name, an event or a creator handle. Only published records are searchable.'}
          </p>
        </div>
      ) : (
        <>
          <ul aria-label="Search results">
            {result.items.map((hit) => (
              <ResultRow key={`${hit.id}-${hit.kind}`} hit={hit} />
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
              Showing {result.items.length} of {result.total}
            </p>
            {result.page < result.totalPages && (
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void run({
                    query: input,
                    kind: type,
                    sort,
                    topic,
                    page: result.page + 1,
                    append: true,
                  })
                }
                className="btn btn-outline h-10 px-5 text-[11px] disabled:opacity-50"
              >
                {loading ? <Loader2 size={13} className="animate-spin" /> : null}
                Load more results
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
