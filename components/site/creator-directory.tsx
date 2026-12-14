'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowUpRight, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { formatRelative } from '@/lib/format';
import type { CreatorPublicProfile } from '@/lib/publishing/types';

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'MO';

const expertiseOf = (creator: CreatorPublicProfile) => {
  if (!creator.expertise) return [];
  return creator.expertise
    .split(/[,·|]/)
    .map((item) => item.trim())
    .filter(Boolean);
};

export function CreatorDirectory({ creators }: { creators: CreatorPublicProfile[] }) {
  const [query, setQuery] = useState('');
  const [beat, setBeat] = useState('all');

  const beats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const creator of creators) {
      for (const item of expertiseOf(creator)) {
        counts.set(item, (counts.get(item) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .slice(0, 12)
      .map(([label]) => label);
  }, [creators]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return creators.filter((creator) => {
      const beatsForCreator = expertiseOf(creator).map((item) => item.toLowerCase());
      if (beat !== 'all' && !beatsForCreator.includes(beat.toLowerCase())) return false;
      if (!needle) return true;
      return (
        creator.displayName.toLowerCase().includes(needle) ||
        creator.username.toLowerCase().includes(needle) ||
        creator.bio.toLowerCase().includes(needle) ||
        beatsForCreator.some((item) => item.includes(needle))
      );
    });
  }, [creators, query, beat]);

  return (
    <div>
      <div className="flex flex-col gap-3 border border-line bg-panel/20 p-3 sm:flex-row sm:items-center">
        <label className="relative flex flex-1 items-center">
          <Search size={14} className="pointer-events-none absolute left-3 text-faint" />
          <span className="sr-only">Search creators</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, handle, beat or bio…"
            className="input h-9 pl-9 text-[12px]"
          />
        </label>
        <select
          value={beat}
          onChange={(event) => setBeat(event.target.value)}
          aria-label="Filter by expertise"
          className="input h-9 py-0 text-[12px] sm:w-[220px]"
        >
          <option value="all" className="bg-ink">
            All expertise
          </option>
          {beats.map((item) => (
            <option key={item} value={item} className="bg-ink">
              {item}
            </option>
          ))}
        </select>
        <span className="shrink-0 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint">
          {visible.length} of {creators.length}
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="border border-t-0 border-line px-4 py-14 text-center">
          <p className="font-display text-2xl text-paper">No creators match that search.</p>
          <p className="mt-2 text-[12px] text-muted">
            Try a different beat or clear the search field.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((creator) => {
            const beatsForCreator = expertiseOf(creator);
            return (
              <li key={creator.id} className="border-b border-r border-line">
                <Link
                  href={`/creators/${creator.username}`}
                  className="group flex h-full flex-col p-5 transition-colors hover:bg-panel/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[12px] tracking-[0.08em] text-paper-dim">
                      {initialsFor(creator.displayName)}
                    </span>
                    <div className="flex flex-col items-end gap-1.5">
                      {creator.featured && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-signal/40 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-signal">
                          <Sparkles size={9} /> Featured
                        </span>
                      )}
                      {creator.verification === 'verified' && (
                        <span className="inline-flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.12em] text-up">
                          <ShieldCheck size={10} /> Verified
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-[1.35rem] leading-tight text-paper group-hover:text-signal">
                    {creator.displayName}
                  </h3>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    @{creator.username} · {creator.role === 'editor' ? 'Editor' : 'Creator'}
                  </p>

                  {beatsForCreator.length > 0 && (
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      {beatsForCreator.slice(0, 3).map((item) => (
                        <span
                          key={item}
                          className="rounded-xs border border-line px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-muted"
                        >
                          {item}
                        </span>
                      ))}
                    </p>
                  )}

                  <p className="mt-3 line-clamp-3 text-[12px] leading-relaxed text-muted">
                    {creator.bio || 'No biography published yet.'}
                  </p>

                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    <span>{creator.publishedCount} published</span>
                    {creator.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={9} /> {creator.location}
                      </span>
                    )}
                    {creator.latestPublishedAt && (
                      <span className="ml-auto inline-flex items-center gap-1 text-signal">
                        {formatRelative(creator.latestPublishedAt)} <ArrowUpRight size={9} />
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
