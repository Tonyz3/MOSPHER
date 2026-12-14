'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Clock, Loader2, Search, X } from 'lucide-react';
import type {
  SearchKind,
  SearchResult,
  SearchSuggestion,
} from '@/lib/discovery/types';
import { MAX_QUERY_LENGTH } from '@/lib/discovery/search';

const kindLabel: Record<SearchKind, string> = {
  story: 'Story',
  event: 'Event',
  asset: 'Asset',
  creator: 'Creator',
  topic: 'Desk',
  page: 'Page',
};

const kindOrder: SearchKind[] = ['story', 'event', 'asset', 'creator', 'topic', 'page'];

const RECENTS_KEY = 'mospher:recent-searches';
const MAX_RECENTS = 6;

const quickLinks = [
  { label: 'Discovery centre', href: '/discover', description: 'Trending, with the method shown' },
  { label: 'Market snapshot', href: '/markets', description: 'CoinGecko assets and the Solana watchlist' },
  { label: 'Event tracker', href: '/events', description: 'Developing and completed records' },
  { label: 'Creator directory', href: '/creators', description: 'Public profiles and beats' },
];

const readRecents = (): string[] => {
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is string => typeof entry === 'string' && Boolean(entry.trim()))
      .slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
};

const writeRecents = (entries: string[]) => {
  try {
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(entries.slice(0, MAX_RECENTS)));
  } catch {
    // Recent searches are a convenience; storage may be disabled.
  }
};

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [groups, setGroups] = useState<SearchResult['groups']>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [recents, setRecents] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);

  const grouped = useMemo(() => {
    let index = 0;
    return kindOrder
      .map((kind) => {
        const items = suggestions
          .filter((suggestion) => suggestion.kind === kind)
          .map((suggestion) => ({ suggestion, index: index++ }));
        return { kind, items };
      })
      .filter((group) => group.items.length > 0);
  }, [suggestions]);

  // Keyboard order follows the rendered order, not the raw relevance order.
  const flat = useMemo(
    () => grouped.flatMap((group) => group.items.map((item) => item.suggestion)),
    [grouped],
  );

  const remember = useCallback((value: string) => {
    const term = value.trim();
    if (!term) return;
    setRecents((current) => {
      const next = [term, ...current.filter((entry) => entry.toLowerCase() !== term.toLowerCase())].slice(
        0,
        MAX_RECENTS,
      );
      writeRecents(next);
      return next;
    });
  }, []);

  const search = useCallback(
    async (value: string) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      const term = value.trim();
      if (!term) {
        setSuggestions([]);
        setGroups([]);
        setTotal(0);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ q: term, limit: '8' });
        const response = await fetch(`/api/search?${params.toString()}`, {
          signal: current.signal,
          headers: { accept: 'application/json' },
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? 'Search is temporarily unavailable.');
        }
        const data = (await response.json()) as SearchResult;
        setSuggestions(data.suggestions);
        setGroups(data.groups);
        setTotal(data.total);
        setActive(0);
      } catch (requestError) {
        if ((requestError as Error).name === 'AbortError') return;
        setSuggestions([]);
        setGroups([]);
        setTotal(0);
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

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSuggestions([]);
    setGroups([]);
    setTotal(0);
    setActive(0);
    setError(null);
    setRecents(readRecents());
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (!term) {
      setSuggestions([]);
      setGroups([]);
      setTotal(0);
      setLoading(false);
      setError(null);
      return;
    }
    // Mark the debounce window as loading so the empty state never flashes
    // between the first keystroke and the request.
    setLoading(true);
    const timer = window.setTimeout(() => {
      void search(query);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [open, query, search]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((current) =>
          flat.length ? (current + 1) % flat.length : 0,
        );
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((current) =>
          flat.length
            ? (current - 1 + flat.length) % flat.length
            : 0,
        );
      }
      if (event.key === 'Enter' && flat[active]) {
        event.preventDefault();
        remember(query);
        router.push(flat[active].href);
        onClose();
      }
      if (event.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, flat, active, router, query, remember]);

  if (!open) return null;

  const searchAll = () => {
    const term = query.trim();
    if (!term) return;
    remember(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
    onClose();
  };

  const removeRecent = (term: string) => {
    setRecents((current) => {
      const next = current.filter((entry) => entry !== term);
      writeRecents(next);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[10vh] sm:pt-[14vh]">
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/80 backdrop-blur-sm"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search MOSPHER"
        className="relative w-full max-w-2xl animate-rise border border-line-strong bg-ink-raised shadow-[0_30px_120px_-20px_rgba(0,0,0,0.9)]"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            searchAll();
          }}
          className="flex items-center gap-3 border-b border-line px-4"
        >
          <Search size={16} className="shrink-0 text-faint" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            maxLength={MAX_QUERY_LENGTH}
            placeholder="Search stories, events, assets, creators, desks…"
            aria-label="Search query"
            className="h-14 w-full bg-transparent text-sm text-paper outline-none placeholder:text-faint"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={suggestions.length > 0}
            aria-controls="search-suggestions"
            aria-autocomplete="list"
            aria-activedescendant={
              flat[active] ? `suggestion-${flat[active].id}` : undefined
            }
          />
          {loading ? (
            <Loader2 size={14} className="shrink-0 animate-spin text-signal" aria-label="Searching" />
          ) : (
            <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-faint sm:block">
              ESC
            </kbd>
          )}
        </form>

        <div className="max-h-[56vh] overflow-y-auto p-2">
          {error ? (
            <div className="px-4 py-10 text-center">
              <p className="font-display text-xl text-paper">Search is temporarily unavailable.</p>
              <p className="mt-2 text-xs text-muted">{error}</p>
              <button
                type="button"
                onClick={() => void search(query)}
                className="mt-4 border border-line px-4 py-2 text-[11px] text-paper transition-colors hover:border-line-strong"
              >
                Try again
              </button>
            </div>
          ) : !query.trim() ? (
            <div className="p-2">
              {recents.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <span className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
                      <Clock size={10} /> Recent searches
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecents([]);
                        writeRecents([]);
                      }}
                      className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint transition-colors hover:text-paper"
                    >
                      Clear
                    </button>
                  </div>
                  <ul>
                    {recents.map((term) => (
                      <li key={term} className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setQuery(term)}
                          className="min-w-0 flex-1 truncate rounded-xs px-2 py-2 text-left text-[12.5px] text-paper-dim transition-colors hover:bg-panel-2 hover:text-paper"
                        >
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeRecent(term)}
                          aria-label={`Remove ${term} from recent searches`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center text-faint transition-colors hover:text-paper"
                        >
                          <X size={11} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="px-2 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
                Explore
              </p>
              <ul>
                {quickLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={onClose}
                      className="group flex items-start justify-between gap-3 rounded-xs px-2 py-2.5 transition-colors hover:bg-panel-2"
                    >
                      <span>
                        <span className="block text-[13px] text-paper group-hover:text-signal">
                          {link.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted">
                          {link.description}
                        </span>
                      </span>
                      <ArrowUpRight size={12} className="mt-1 shrink-0 text-faint" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : loading && suggestions.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-4 py-12 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
              <Loader2 size={13} className="animate-spin text-signal" />
              Searching the published record…
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="font-display text-xl text-paper">No published record matched.</p>
              <p className="mt-2 text-xs text-muted">
                Try a ticker (SOL), a desk (regulation) or an event. Drafts are never searchable.
              </p>
            </div>
          ) : (
            <ul id="search-suggestions" role="listbox" aria-label="Search suggestions">
              {grouped.map((group) => (
                <li key={group.kind}>
                  <p className="px-3 pb-1 pt-2 font-mono text-[8px] uppercase tracking-[0.16em] text-faint">
                    {kindLabel[group.kind]}
                    {group.items.length > 1 ? 's' : ''}
                  </p>
                  <ul>
                    {group.items.map(({ suggestion, index }) => (
                      <li
                        key={`${suggestion.kind}-${suggestion.id}`}
                        id={`suggestion-${suggestion.id}`}
                        role="option"
                        aria-selected={index === active}
                      >
                        <Link
                          href={suggestion.href}
                          onClick={() => {
                            remember(query);
                            onClose();
                          }}
                          onMouseEnter={() => setActive(index)}
                          className={`flex items-start gap-3 rounded-xs px-3 py-2.5 transition-colors ${
                            index === active ? 'bg-panel-2' : ''
                          }`}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-paper">
                              {suggestion.title}
                            </span>
                            {suggestion.meta && (
                              <span className="mt-0.5 block truncate text-[11px] text-muted">
                                {suggestion.meta}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                            {kindLabel[suggestion.kind]}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
          <span>↑↓ navigate · ↵ open</span>
          <div className="flex items-center gap-3">
            {groups.length > 1 && <span>{groups.length} kinds</span>}
            <span>{total} results</span>
            <button
              type="button"
              onClick={searchAll}
              disabled={!query.trim()}
              className="inline-flex items-center gap-1 text-signal transition-colors hover:text-paper disabled:text-faint"
            >
              Search all <ArrowUpRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
