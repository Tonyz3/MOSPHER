'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Eye, Search, Trash2 } from 'lucide-react';
import { formatRelative } from '@/lib/format';
import type { ArticleStatus, PublicationType } from '@/lib/publishing/types';
import { publicationTypeLabels } from '@/lib/publishing/types';
import type { Verification } from '@/lib/types';

export type PublicationRow = {
  id: string;
  slug: string;
  title: string;
  dek: string;
  category: string;
  publicationType: PublicationType;
  status: ArticleStatus;
  verification: Verification;
  tags: string[];
  updatedAt: string;
  publishedAt?: string;
  sources: number;
  assets: number;
  words: number;
  views: number;
  reviewNote?: string;
};

const statusLabel: Record<ArticleStatus, string> = {
  draft: 'Draft',
  pending_review: 'In review',
  published: 'Published',
  rejected: 'Rejected',
  archived: 'Archived',
  removed: 'Removed',
};

const statusTone: Record<ArticleStatus, string> = {
  draft: 'text-faint border-line',
  pending_review: 'text-signal border-signal/40',
  published: 'text-up border-up/40',
  rejected: 'text-down border-down/40',
  archived: 'text-muted border-line',
  removed: 'text-down border-down/40',
};

const filters: { value: 'all' | ArticleStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'pending_review', label: 'In review' },
  { value: 'published', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'archived', label: 'Archived' },
];

const sorts = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'published', label: 'Recently published' },
  { value: 'views', label: 'Most read' },
  { value: 'title', label: 'Title A–Z' },
] as const;

export function PublicationList({
  rows,
  initialStatus = 'all',
}: {
  rows: PublicationRow[];
  initialStatus?: 'all' | ArticleStatus;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | ArticleStatus>(initialStatus);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<(typeof sorts)[number]['value']>('updated');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categories = useMemo(
    () => ['all', ...new Set(rows.map((row) => row.category))],
    [rows],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (status !== 'all' && row.status !== status) return false;
      if (category !== 'all' && row.category !== category) return false;
      if (!needle) return true;
      return (
        row.title.toLowerCase().includes(needle) ||
        row.dek.toLowerCase().includes(needle) ||
        row.tags.some((tag) => tag.toLowerCase().includes(needle))
      );
    });

    return filtered.sort((left, right) => {
      if (sort === 'title') return left.title.localeCompare(right.title);
      if (sort === 'views') return right.views - left.views;
      if (sort === 'published') {
        return (
          new Date(right.publishedAt ?? 0).getTime() -
          new Date(left.publishedAt ?? 0).getTime()
        );
      }
      return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
    });
  }, [rows, query, status, category, sort]);

  const remove = async (row: PublicationRow) => {
    if (!window.confirm(`Delete “${row.title}”? This removes only the draft.`)) return;
    setBusy(row.id);
    setError(null);
    try {
      const response = await fetch(`/api/studio/articles/${row.id}`, { method: 'DELETE' });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? 'Could not delete the draft.');
        return;
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const archive = async (row: PublicationRow) => {
    if (!window.confirm(`Archive “${row.title}”? It leaves the public wire but stays on record.`)) {
      return;
    }
    setBusy(row.id);
    setError(null);
    try {
      const response = await fetch(`/api/studio/articles/${row.id}/archive`, { method: 'POST' });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? 'Could not archive the publication.');
        return;
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-6 border border-line">
      <div className="grid grid-cols-1 gap-2 border-b border-line p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
        <label className="relative flex items-center">
          <Search size={13} className="pointer-events-none absolute left-2.5 text-faint" />
          <span className="sr-only">Search publications</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, standfirsts, tags…"
            className="input h-8 pl-8 text-[11px]"
          />
        </label>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as 'all' | ArticleStatus)}
          aria-label="Filter by status"
          className="input h-8 py-0 text-[11px]"
        >
          {filters.map((filter) => (
            <option key={filter.value} value={filter.value} className="bg-ink">
              {filter.label}
            </option>
          ))}
        </select>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
          className="input h-8 py-0 text-[11px]"
        >
          {categories.map((item) => (
            <option key={item} value={item} className="bg-ink">
              {item === 'all' ? 'All desks' : item}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as (typeof sorts)[number]['value'])}
          aria-label="Sort publications"
          className="input h-8 py-0 text-[11px]"
        >
          {sorts.map((item) => (
            <option key={item.value} value={item.value} className="bg-ink">
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="border-b border-down/30 bg-down/5 px-4 py-2 text-[11px] text-down">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          {visible.length} of {rows.length} publications
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          Views are deduplicated daily reads
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="px-4 py-12 text-center">
          <p className="font-display text-2xl text-paper">No publications match.</p>
          <p className="mt-2 text-[12px] text-muted">Clear the filters or start a new story.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {visible.map((row) => {
            const deletable = row.status === 'draft' || row.status === 'rejected';
            const archivable = row.status === 'published' || row.status === 'pending_review';
            return (
              <li key={row.id} className="group px-4 py-4 hover:bg-panel/30">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] ${statusTone[row.status]}`}
                      >
                        {statusLabel[row.status]}
                      </span>
                      <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {publicationTypeLabels[row.publicationType]} · {row.category}
                      </span>
                    </div>
                    <Link
                      href={`/studio/new?draft=${row.id}`}
                      className="mt-2 block font-display text-[1.2rem] leading-snug text-paper hover:text-signal"
                    >
                      {row.title || 'Untitled draft'}
                    </Link>
                    <p className="mt-1 line-clamp-2 max-w-2xl text-[11.5px] leading-relaxed text-muted">
                      {row.dek || 'No standfirst yet.'}
                    </p>
                    {row.reviewNote && row.status !== 'pending_review' && (
                      <p className="mt-2 border-l-2 border-signal/50 pl-2 text-[10.5px] leading-relaxed text-muted">
                        <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                          Editor feedback ·{' '}
                        </span>
                        {row.reviewNote}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      <span>{formatRelative(row.updatedAt)}</span>
                      <span>·</span>
                      <span>{row.words} words</span>
                      <span>·</span>
                      <span>{row.sources} sources</span>
                      <span>·</span>
                      <span>{row.assets} assets</span>
                      <span>·</span>
                      <span className="text-muted">{row.views} views</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link
                      href={`/studio/preview/${row.id}`}
                      className="btn btn-outline h-7 px-2 text-[10px]"
                      target="_blank"
                    >
                      <Eye size={11} /> Preview
                    </Link>
                    <Link
                      href={`/studio/new?draft=${row.id}`}
                      className="btn btn-outline h-7 px-2 text-[10px]"
                    >
                      Edit <ArrowUpRight size={11} />
                    </Link>
                    {row.status === 'published' && (
                      <Link
                        href={`/news/${row.slug}`}
                        className="btn btn-outline h-7 px-2 text-[10px]"
                        target="_blank"
                      >
                        Live
                      </Link>
                    )}
                    {archivable && (
                      <button
                        type="button"
                        onClick={() => archive(row)}
                        disabled={busy !== null}
                        className="btn btn-outline h-7 px-2 text-[10px] text-muted disabled:opacity-50"
                      >
                        Archive
                      </button>
                    )}
                    {deletable && (
                      <button
                        type="button"
                        onClick={() => remove(row)}
                        disabled={busy !== null}
                        className="btn h-7 border border-down/40 bg-down/5 px-2 text-[10px] text-down disabled:opacity-50"
                      >
                        <Trash2 size={11} /> {busy === row.id ? 'Working…' : 'Delete'}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
