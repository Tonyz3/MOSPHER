'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import {
  EventStateBadge,
  EventVerificationBadge,
} from '@/components/events/event-badges';
import type {
  EventState,
  EventSummary,
  EventVerification,
} from '@/lib/events/types';
import { formatDate } from '@/lib/format';
import type { StoryCategory } from '@/lib/types';

type StateFilter = 'all' | EventState;
type VerificationFilter = 'all' | EventVerification;
type SortMode = 'recent' | 'oldest' | 'entries';

const verificationOptions: { value: VerificationFilter; label: string }[] = [
  { value: 'all', label: 'Any verification' },
  { value: 'verified', label: 'Verified' },
  { value: 'under_review', label: 'Under review' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'corrected', label: 'Corrected' },
];

const stateOptions: { value: StateFilter; label: string }[] = [
  { value: 'all', label: 'All events' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

export function EventExplorer({ events }: { events: EventSummary[] }) {
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StoryCategory>('all');
  const [sort, setSort] = useState<SortMode>('recent');

  const categories = useMemo(
    () => [...new Set(events.map((event) => event.category))].sort(),
    [events],
  );

  const counts = useMemo(
    () => ({
      all: events.length,
      ongoing: events.filter((event) => event.state === 'ongoing').length,
      completed: events.filter((event) => event.state === 'completed').length,
    }),
    [events],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matches = events.filter((event) => {
      const matchesState = stateFilter === 'all' || event.state === stateFilter;
      const matchesVerification =
        verificationFilter === 'all' || event.verification === verificationFilter;
      const matchesCategory =
        categoryFilter === 'all' || event.category === categoryFilter;
      const matchesQuery =
        !term ||
        `${event.title} ${event.description} ${event.category} ${event.assets.join(' ')}`
          .toLowerCase()
          .includes(term);
      return matchesState && matchesVerification && matchesCategory && matchesQuery;
    });

    return [...matches].sort((left, right) => {
      if (sort === 'entries') return right.timelineCount - left.timelineCount;
      const leftDate = new Date(sort === 'oldest' ? left.openedAt : left.updatedAt).getTime();
      const rightDate = new Date(sort === 'oldest' ? right.openedAt : right.updatedAt).getTime();
      return sort === 'oldest' ? leftDate - rightDate : rightDate - leftDate;
    });
  }, [categoryFilter, events, query, sort, stateFilter, verificationFilter]);

  return (
    <div>
      <div className="border-y border-line py-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <label className="relative block">
            <span className="sr-only">Search events</span>
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the record — title, desk, asset…"
              className="input h-9 pl-9 text-[12px]"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Desk
              <select
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(event.target.value as 'all' | StoryCategory)
                }
                className="input h-8 py-0 text-[10px]"
              >
                <option value="all" className="bg-ink">
                  All
                </option>
                {categories.map((category) => (
                  <option key={category} value={category} className="bg-ink">
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Sort
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortMode)}
                className="input h-8 py-0 text-[10px]"
              >
                <option value="recent" className="bg-ink">
                  Recent
                </option>
                <option value="oldest" className="bg-ink">
                  Oldest
                </option>
                <option value="entries" className="bg-ink">
                  Most entries
                </option>
              </select>
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {stateOptions.map((option) => {
              const active = stateFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStateFilter(option.value)}
                  className={`rounded-full border px-3 py-1 font-mono text-[8.5px] uppercase tracking-[0.12em] transition-colors ${
                    active
                      ? 'border-signal/60 bg-signal/10 text-signal'
                      : 'border-line text-muted hover:border-line-strong hover:text-paper'
                  }`}
                >
                  {option.label}
                  <span className="ml-1.5 text-faint">
                    {option.value === 'all'
                      ? counts.all
                      : option.value === 'ongoing'
                        ? counts.ongoing
                        : counts.completed}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            Verification
            <select
              value={verificationFilter}
              onChange={(event) =>
                setVerificationFilter(event.target.value as VerificationFilter)
              }
              className="input h-8 py-0 text-[10px]"
            >
              {verificationOptions.map((option) => (
                <option key={option.value} value={option.value} className="bg-ink">
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
        <span>
          {filtered.length} {filtered.length === 1 ? 'event' : 'events'}
        </span>
        <span>{query.trim() ? `Query “${query.trim()}”` : 'All desks'}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4 border border-dashed border-line px-4 py-16 text-center">
          <p className="font-display text-2xl text-paper">No event matches that record.</p>
          <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
            Try a different desk, clear the verification filter, or search for an asset symbol.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStateFilter('all');
              setVerificationFilter('all');
              setCategoryFilter('all');
            }}
            className="btn btn-outline mt-5"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-px bg-line md:grid-cols-2">
          {filtered.map((event, index) => (
            <article key={event.slug} className="group relative bg-ink">
              <Link href={`/events/${event.slug}`} className="flex h-full flex-col p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[9px] tracking-[0.16em] text-signal">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <EventStateBadge state={event.state} />
                    <EventVerificationBadge
                      status={event.verification}
                      withTooltip={false}
                    />
                  </span>
                  <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    Updated {formatDate(event.updatedAt)}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-2 font-mono text-[8.5px] uppercase tracking-[0.14em] text-signal">
                  {event.category}
                  {event.source === 'fixture' && (
                    <span className="text-faint">· archive</span>
                  )}
                </div>

                <h3 className="mt-2 max-w-[30ch] text-balance font-display text-[1.55rem] leading-[1.06] tracking-[-0.01em] text-paper group-hover:text-signal">
                  {event.title}
                </h3>
                <p className="mt-2.5 line-clamp-3 max-w-[54ch] text-[13px] leading-relaxed text-muted">
                  {event.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {event.assets.map((asset) => (
                    <span key={asset} className="chip">
                      {asset}
                    </span>
                  ))}
                </div>

                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
                      {event.timelineCount} entries · {event.relatedCount} reports ·{' '}
                      {event.sourceCount} sources
                      {event.tokenCount > 0 ? ` · ${event.tokenCount} tokens` : ''}
                    </span>
                    <ArrowUpRight
                      size={13}
                      className="shrink-0 text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal"
                    />
                  </div>
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
