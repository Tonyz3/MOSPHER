'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { searchIndex, type SearchEntry } from '@/lib/search-index';

const kindOrder: SearchEntry['kind'][] = ['Story', 'Event', 'Asset', 'Page'];

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    const pool = term
      ? searchIndex.filter((entry) =>
          `${entry.title} ${entry.description} ${entry.kind} ${entry.meta ?? ''}`
            .toLowerCase()
            .includes(term),
        )
      : searchIndex.filter((entry) => entry.kind !== 'Page').slice(0, 7);

    return [...pool].sort((a, b) => kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind)).slice(0, 10);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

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
        setActive((current) => (results.length ? (current + 1) % results.length : 0));
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((current) => (results.length ? (current - 1 + results.length) % results.length : 0));
      }
      if (event.key === 'Enter' && results[active]) {
        event.preventDefault();
        router.push(results[active].href);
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
  }, [open, onClose, results, active, router]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh] sm:pt-[16vh]">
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
        className="relative w-full max-w-xl animate-rise border border-line-strong bg-ink-raised shadow-[0_30px_120px_-20px_rgba(0,0,0,0.9)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-faint" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder="Search stories, events, assets…"
            aria-label="Search query"
            className="h-14 w-full bg-transparent text-sm text-paper outline-none placeholder:text-faint"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-mono text-[9px] text-faint sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="font-display text-xl text-paper">No signal found.</p>
              <p className="mt-2 text-xs text-muted">
                Try a ticker (SOL), a topic (regulation) or an event.
              </p>
            </div>
          ) : (
            <ul role="listbox" aria-label="Search results">
              {results.map((entry, index) => (
                <li key={entry.id} role="option" aria-selected={index === active}>
                  <Link
                    href={entry.href}
                    onClick={onClose}
                    onMouseEnter={() => setActive(index)}
                    className={`flex items-start gap-3 rounded-xs px-3 py-3 transition-colors ${
                      index === active ? 'bg-panel-2' : ''
                    }`}
                  >
                    <span className="mt-0.5 w-12 shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                      {entry.kind}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-paper">{entry.title}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">{entry.description}</span>
                    </span>
                    {entry.meta && (
                      <span className="ml-auto hidden shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-faint sm:block">
                        {entry.meta}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
          <span>↑↓ navigate · ↵ open</span>
          <span>{results.length} results</span>
        </div>
      </div>
    </div>
  );
}
