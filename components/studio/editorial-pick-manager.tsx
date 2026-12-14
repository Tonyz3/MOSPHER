'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Loader2, Plus, Trash2 } from 'lucide-react';
import { formatDate } from '@/lib/format';
import type { EditorialPick } from '@/lib/discovery/types';

type Candidate = {
  slug: string;
  title: string;
  category: string;
  publishedAt: string;
};

export function EditorialPickManager({
  initialPicks,
  candidates,
  available,
}: {
  initialPicks: EditorialPick[];
  candidates: Candidate[];
  available: boolean;
}) {
  const [picks, setPicks] = useState(initialPicks);
  const [slug, setSlug] = useState('');
  const [note, setNote] = useState('');
  const [position, setPosition] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const candidateBySlug = new Map(candidates.map((candidate) => [candidate.slug, candidate]));

  const reset = () => {
    setSlug('');
    setNote('');
    setPosition(0);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!available) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/studio/editorial-picks', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, note, position }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        pick?: EditorialPick;
      };
      if (!response.ok || !payload.pick) {
        throw new Error(payload.error ?? 'The pick could not be saved.');
      }
      const saved = payload.pick;
      setPicks((current) => {
        const next = current.filter((pick) => pick.slug !== saved.slug);
        return [...next, saved].sort(
          (left, right) => left.position - right.position || left.slug.localeCompare(right.slug),
        );
      });
      setMessage(`Saved an editorial pick for “${candidateBySlug.get(saved.slug)?.title ?? saved.slug}”.`);
      reset();
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'The pick could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (pick: EditorialPick) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/studio/editorial-picks', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: pick.id }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? 'The pick could not be removed.');
      }
      setPicks((current) => current.filter((entry) => entry.id !== pick.id));
      setMessage('Pick removed from the discovery board.');
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'The pick could not be removed.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:gap-10">
      <section className="border border-line bg-panel/30 p-5">
        <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
          Add or update a pick
        </h2>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          Only a published, non-sponsored story can be picked. The note is shown on the public
          discovery page and must be your own editorial judgement — never a paid placement.
        </p>

        {!available && (
          <p className="mt-4 border border-down/40 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down">
            Editorial picks are unavailable in this environment, so picks cannot be read or
            written right now. Nothing is shown in their place.
          </p>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="pick-slug"
              className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint"
            >
              Published story
            </label>
            <select
              id="pick-slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              disabled={!available || saving}
              className="mt-1.5 h-10 w-full border border-line bg-ink px-2.5 text-[12px] text-paper outline-none focus:border-line-strong disabled:opacity-50"
            >
              <option value="">Choose a published story…</option>
              {candidates.map((candidate) => (
                <option key={candidate.slug} value={candidate.slug}>
                  {candidate.category} · {candidate.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-[1fr_88px] gap-3">
            <div>
              <label
                htmlFor="pick-note"
                className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint"
              >
                Editor&apos;s note (optional)
              </label>
              <input
                id="pick-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={280}
                disabled={!available || saving}
                placeholder="Why this story matters this week"
                className="mt-1.5 h-10 w-full border border-line bg-ink px-2.5 text-[12px] text-paper outline-none placeholder:text-faint focus:border-line-strong disabled:opacity-50"
              />
            </div>
            <div>
              <label
                htmlFor="pick-position"
                className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint"
              >
                Position
              </label>
              <input
                id="pick-position"
                type="number"
                min={0}
                max={999}
                value={position}
                onChange={(event) => setPosition(Number(event.target.value))}
                disabled={!available || saving}
                className="tnum mt-1.5 h-10 w-full border border-line bg-ink px-2.5 text-[12px] text-paper outline-none focus:border-line-strong disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!available || saving || !slug}
              className="btn btn-primary h-10 px-4 text-[11px] disabled:opacity-50"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              Save pick
            </button>
            <Link
              href="/discover"
              target="_blank"
              className="inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-paper"
            >
              View public board <ArrowUpRight size={12} />
            </Link>
          </div>
        </form>

        {error && (
          <p className="mt-4 border border-down/40 bg-down/5 px-3 py-2 text-[11.5px] text-down">
            {error}
          </p>
        )}
        {message && (
          <p className="mt-4 border border-up/30 bg-up/5 px-3 py-2 text-[11.5px] text-up">
            {message}
          </p>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper-dim">
            Active picks
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            {picks.length} total
          </span>
        </div>

        {picks.length === 0 ? (
          <p className="border border-line bg-panel/20 px-4 py-8 text-[12.5px] leading-relaxed text-muted">
            No editorial picks yet. The algorithmic discovery lists work without them; picks are a
            separate, clearly labelled human layer.
          </p>
        ) : (
          <ol className="divide-y divide-line">
            {picks.map((pick) => {
              const story = candidateBySlug.get(pick.slug);
              return (
                <li key={pick.id} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                        Position {String(pick.position).padStart(2, '0')} · {pick.slug}
                      </p>
                      <p className="mt-1 font-display text-[1.15rem] leading-snug text-paper">
                        {story?.title ?? pick.slug}
                      </p>
                      {pick.note && (
                        <p className="mt-1 text-[11.5px] italic leading-relaxed text-muted">
                          “{pick.note}”
                        </p>
                      )}
                      <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        Added {formatDate(pick.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSlug(pick.slug);
                          setNote(pick.note);
                          setPosition(pick.position);
                        }}
                        className="border border-line px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-muted transition-colors hover:border-line-strong hover:text-paper"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(pick)}
                        disabled={saving || !available}
                        className="flex h-7 w-7 items-center justify-center border border-line text-down transition-colors hover:border-down/50 disabled:opacity-50"
                        aria-label={`Remove pick for ${story?.title ?? pick.slug}`}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
