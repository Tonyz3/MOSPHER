'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight, BookOpen, Pencil, Save, Search, Trash2, X } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import type { ResearchSession } from '@/lib/ai/types';

type SessionSummary = Pick<
  ResearchSession,
  | 'id'
  | 'title'
  | 'question'
  | 'topic'
  | 'asset'
  | 'depth'
  | 'saved'
  | 'publicationId'
  | 'createdAt'
  | 'updatedAt'
> & {
  mode: ResearchSession['result']['mode'];
  findings: number;
  sources: number;
};

export function ResearchLibrary({ sessions }: { sessions: SessionSummary[] }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = sessions.filter((session) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${session.title} ${session.question} ${session.topic ?? ''} ${session.asset ?? ''}`
      .toLowerCase()
      .includes(needle);
  });

  const patch = async (id: string, body: Record<string, unknown>) => {
    setBusy(id);
    setError(null);
    try {
      const response = await fetch(`/api/ai/research/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not update the session.');
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update the session.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this research session? This cannot be undone.')) return;
    setBusy(id);
    setError(null);
    try {
      const response = await fetch(`/api/ai/research/${id}`, { method: 'DELETE' });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not delete the session.');
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete the session.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
            Private research library
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,3.2vw,2.6rem)] leading-none text-paper">
            Saved questions, kept with their limits.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Only you can read these sessions. Saved research carries its source trail and can be
            reopened or converted into a private, unverified draft. Nothing here is published.
          </p>
        </div>
        <Link
          href="/research"
          className="inline-flex items-center gap-1.5 rounded-xs bg-paper px-3 py-2 font-mono text-[8.5px] uppercase tracking-[0.12em] text-ink"
        >
          <Search size={11} /> New research
        </Link>
      </div>

      <div className="mt-5 flex items-center gap-2 border border-line bg-ink-raised/60 px-3 py-2">
        <Search size={13} className="text-faint" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search saved research by question, topic or asset"
          aria-label="Search saved research"
          className="h-7 w-full bg-transparent text-[12px] text-paper outline-none placeholder:text-faint/60"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-faint hover:text-paper">
            <X size={12} />
          </button>
        )}
        <span className="ml-auto shrink-0 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          {filtered.length}/{sessions.length}
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-3 border border-down/40 bg-down/5 px-3 py-2 text-[11.5px] text-down">
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="mt-6 border border-line px-4 py-10 text-center">
          <BookOpen size={18} className="mx-auto text-faint" />
          <p className="mt-3 font-display text-xl text-paper">No saved research yet.</p>
          <p className="mt-1 text-[11.5px] text-muted">
            Run a question and choose “Save to library” to keep it here.
          </p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line border border-line bg-ink-raised/40">
          {filtered.map((session) => (
            <li key={session.id} className="px-4 py-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {editing === session.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        maxLength={180}
                        aria-label="Research title"
                        className="input h-8 w-full max-w-md"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await patch(session.id, { title });
                          setEditing(null);
                        }}
                        disabled={busy === session.id || title.trim().length < 3}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xs border border-line text-up disabled:opacity-50"
                        aria-label="Save title"
                      >
                        <Save size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xs border border-line text-faint"
                        aria-label="Cancel rename"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <Link
                        href={`/research?session=${session.id}`}
                        className="font-display text-[17px] leading-snug text-paper hover:text-signal"
                      >
                        {session.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(session.id);
                          setTitle(session.title);
                        }}
                        className="mt-1 text-faint hover:text-paper"
                        aria-label="Rename research"
                      >
                        <Pencil size={11} />
                      </button>
                    </div>
                  )}
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted">
                    {session.question}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                    <span
                      className={
                        session.mode === 'ai' ? 'text-signal' : 'text-faint'
                      }
                    >
                      {session.mode === 'ai' ? 'AI-assisted' : 'Source digest'}
                    </span>
                    <span>{session.findings} findings</span>
                    <span>{session.sources} sources</span>
                    {session.topic && <span>{session.topic}</span>}
                    {session.asset && <span>{session.asset}</span>}
                    <span>Updated {formatDateTime(session.updatedAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {session.publicationId && (
                    <Link
                      href={`/studio/new?draft=${session.publicationId}`}
                      className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:text-paper"
                    >
                      Draft <ArrowUpRight size={9} />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => patch(session.id, { saved: false })}
                    disabled={busy === session.id}
                    className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper disabled:opacity-50"
                  >
                    Unsave
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(session.id)}
                    disabled={busy === session.id}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-xs border border-line text-faint hover:border-down/50 hover:text-down disabled:opacity-50"
                    aria-label="Delete research"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
