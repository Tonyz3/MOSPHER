'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { ASSET_META } from '@/lib/content/assets';
import { storyCategories } from '@/lib/content/stories';
import { EventBriefingPanel } from '@/components/studio/event-briefing-panel';
import { TokenAssociation } from '@/components/solana/token-association';
import {
  eventStateMeta,
  eventTimelineKindMeta,
  eventVerificationMeta,
} from '@/lib/events/verification';
import type {
  EventInput,
  EventState,
  EventTimelineInput,
  EventTimelineKind,
  EventVerification,
  PublishingEvent,
} from '@/lib/events/types';
import type { ArticleToken, BackendMode } from '@/lib/publishing/types';
import { formatDateTime } from '@/lib/format';
import type { StoryCategory } from '@/lib/types';

type StoryOption = { slug: string; title: string; category: StoryCategory };

type TimelineDraft = {
  at: string;
  kind: EventTimelineKind;
  title: string;
  note: string;
  publicationSlug: string;
};

const categories = storyCategories.filter((category) => category !== 'All');
const states: EventState[] = ['ongoing', 'completed'];
const verifications: EventVerification[] = [
  'unverified',
  'under_review',
  'verified',
  'disputed',
  'corrected',
];
const timelineKinds: EventTimelineKind[] = ['original', 'follow_up', 'update', 'correction'];

const toInputValue = (iso?: string) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
};

const fromInputValue = (value: string) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

const emptyTimeline = (kind: EventTimelineKind = 'original'): TimelineDraft => ({
  at: toInputValue(new Date().toISOString()),
  kind,
  title: '',
  note: '',
  publicationSlug: '',
});

const apiRequest = async (url: string, init: RequestInit) => {
  const response = await fetch(url, init);
  const payload = (await response.json().catch(() => ({}))) as {
    event?: PublishingEvent;
    error?: string;
    fields?: Record<string, string>;
  };
  return { ok: response.ok, payload };
};

export function EventEditor({
  event,
  stories,
  backend,
}: {
  event?: PublishingEvent;
  stories: StoryOption[];
  backend: BackendMode;
}) {
  const router = useRouter();
  const [eventId, setEventId] = useState(event?.id);
  const [slug, setSlug] = useState(event?.slug ?? '');
  const [title, setTitle] = useState(event?.title ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [category, setCategory] = useState<StoryCategory>(event?.category ?? 'Markets');
  const [state, setState] = useState<EventState>(event?.state ?? 'ongoing');
  const [verification, setVerification] = useState<EventVerification>(
    event?.verification ?? 'unverified',
  );
  const [openedAt, setOpenedAt] = useState(
    toInputValue(event?.openedAt ?? new Date().toISOString()),
  );
  const [closedAt, setClosedAt] = useState(toInputValue(event?.closedAt));
  const [assets, setAssets] = useState<string[]>(event?.assets ?? []);
  const [relatedSlugs, setRelatedSlugs] = useState<string[]>(event?.relatedSlugs ?? []);
  const [tokens, setTokens] = useState<ArticleToken[]>(event?.tokens ?? []);
  const [timeline, setTimeline] = useState(event?.timeline ?? []);

  const [initialTimeline, setInitialTimeline] = useState<TimelineDraft[]>([emptyTimeline()]);
  const [timelineDraft, setTimelineDraft] = useState<TimelineDraft>(emptyTimeline('update'));

  const [busy, setBusy] = useState<'save' | 'timeline' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isEditing = Boolean(eventId);
  const isCompleted = state === 'completed';

  const checklist = useMemo(
    () => [
      { label: 'Title is at least 8 characters', done: title.trim().length >= 8 },
      {
        label: 'Description is at least 30 characters',
        done: description.trim().length >= 30,
      },
      { label: 'Opening date is set', done: Boolean(openedAt) },
      {
        label: 'Completed events carry a closing date',
        done: !isCompleted || Boolean(closedAt),
      },
      {
        label: 'A correction entry backs the corrected state',
        done:
          verification !== 'corrected' ||
          timeline.some((entry) => entry.kind === 'correction') ||
          initialTimeline.some((entry) => entry.kind === 'correction'),
      },
    ],
    [closedAt, description, initialTimeline, isCompleted, openedAt, timeline, title, verification],
  );
  const ready = checklist.every((item) => item.done);

  const setField = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setNotice(null);
    setError(null);
  };

  const toPayload = (): EventInput => ({
    title,
    description,
    category,
    state,
    verification,
    openedAt: fromInputValue(openedAt),
    ...(isCompleted && closedAt ? { closedAt: fromInputValue(closedAt) } : {}),
    assets,
    relatedSlugs,
    timeline: isEditing
      ? []
      : initialTimeline
          .filter((entry) => entry.title.trim())
          .map(
            (entry): EventTimelineInput => ({
              at: fromInputValue(entry.at),
              kind: entry.kind,
              title: entry.title.trim(),
              ...(entry.note.trim() ? { note: entry.note.trim() } : {}),
              ...(entry.publicationSlug.trim()
                ? { publicationSlug: entry.publicationSlug.trim() }
                : {}),
            }),
          ),
  });

  const save = async () => {
    setBusy('save');
    setError(null);
    setFieldErrors({});
    try {
      const { ok, payload } = await apiRequest(
        eventId ? `/api/studio/events/${eventId}` : '/api/studio/events',
        {
          method: eventId ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(toPayload()),
        },
      );
      if (!ok || !payload.event) {
        setError(payload.error ?? 'Could not save the event.');
        setFieldErrors(payload.fields ?? {});
        return;
      }
      const saved = payload.event;
      setEventId(saved.id);
      setSlug(saved.slug);
      setTimeline(saved.timeline);
      setVerification(saved.verification);
      setNotice(
        eventId
          ? 'Event record saved. The public page reflects the update.'
          : 'Event created. Add timeline entries as the record develops.',
      );
      if (!eventId) {
        router.replace(`/studio/events/${saved.id}`, { scroll: false });
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const appendTimeline = async () => {
    if (!eventId) {
      setError('Save the event before adding timeline entries.');
      return;
    }
    setBusy('timeline');
    setError(null);
    setFieldErrors({});
    try {
      const { ok, payload } = await apiRequest(`/api/studio/events/${eventId}/timeline`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          at: fromInputValue(timelineDraft.at),
          kind: timelineDraft.kind,
          title: timelineDraft.title.trim(),
          ...(timelineDraft.note.trim() ? { note: timelineDraft.note.trim() } : {}),
          ...(timelineDraft.publicationSlug.trim()
            ? { publicationSlug: timelineDraft.publicationSlug.trim() }
            : {}),
        }),
      });
      if (!ok || !payload.event) {
        setError(payload.error ?? 'Could not append the timeline entry.');
        setFieldErrors(payload.fields ?? {});
        return;
      }
      setTimeline(payload.event.timeline);
      setVerification(payload.event.verification);
      setTimelineDraft(emptyTimeline('update'));
      setNotice('Timeline entry appended. Earlier entries stay on the record.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const updateInitialTimeline = (index: number, patch: Partial<TimelineDraft>) =>
    setInitialTimeline((current) =>
      current.map((entry, position) =>
        position === index ? { ...entry, ...patch } : entry,
      ),
    );

  const renderTimelineFields = (
    draft: TimelineDraft,
    update: (patch: Partial<TimelineDraft>) => void,
    index?: number,
  ) => (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="label">Date and time (local)</span>
          <input
            type="datetime-local"
            value={draft.at}
            onChange={(event) => update({ at: event.target.value })}
            className="input h-8 py-0 text-[10.5px]"
          />
        </label>
        <label className="block">
          <span className="label">Entry kind</span>
          <select
            value={draft.kind}
            onChange={(event) => update({ kind: event.target.value as EventTimelineKind })}
            className="input h-8 py-0 text-[10.5px]"
          >
            {timelineKinds.map((kind) => (
              <option key={kind} value={kind} className="bg-ink">
                {eventTimelineKindMeta[kind].label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="label">Entry title</span>
        <input
          value={draft.title}
          onChange={(event) => update({ title: event.target.value })}
          placeholder="What changed on this date?"
          className="input h-8 py-0 text-[10.5px]"
        />
      </label>
      <label className="block">
        <span className="label">Note (optional)</span>
        <textarea
          rows={2}
          value={draft.note}
          onChange={(event) => update({ note: event.target.value })}
          placeholder="Context, sources and what to watch next."
          className="input min-h-[56px] py-2 text-[10.5px]"
        />
      </label>
      <label className="block">
        <span className="label">Linked publication slug (optional)</span>
        <input
          value={draft.publicationSlug}
          onChange={(event) => update({ publicationSlug: event.target.value })}
          placeholder="a-published-story-slug"
          className="input h-8 py-0 font-mono text-[10px]"
        />
      </label>
      {index !== undefined && (
        <button
          type="button"
          onClick={() =>
            setInitialTimeline((current) =>
              current.length === 1
                ? [emptyTimeline()]
                : current.filter((_, position) => position !== index),
            )
          }
          className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-down"
        >
          <Trash2 size={10} /> Remove entry
        </button>
      )}
    </div>
  );

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <Link href="/studio/events" className="hover:text-paper">
              Events
            </Link>
            <span>/</span>
            <span className="text-signal">{isEditing ? 'Edit event' : 'New event'}</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.7rem,3vw,2.2rem)] leading-none text-paper">
            {isEditing ? 'Keep the record honest.' : 'Open a new event record.'}
          </h1>
          <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
            {timeline.length} timeline {timeline.length === 1 ? 'entry' : 'entries'} ·{' '}
            {relatedSlugs.length} linked reports · {tokens.length} tokens ·{' '}
            {backend === 'supabase' ? 'MOSPHER cloud' : 'Preview'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {slug && (
            <Link
              href={`/events/${slug}`}
              className="btn btn-outline h-9 px-3 text-[11px]"
              target="_blank"
            >
              View public page <ArrowUpRight size={12} />
            </Link>
          )}
          <button
            type="button"
            onClick={save}
            disabled={busy !== null}
            className="btn btn-signal h-9 px-3 text-[11px] disabled:opacity-50"
            title={ready ? 'Save this event' : 'Complete the checklist first'}
          >
            <Save size={13} /> {busy === 'save' ? 'Saving…' : isEditing ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-5 border border-down/45 bg-down/5 px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-down">Not saved</p>
          <p className="mt-1 text-[12px] leading-relaxed text-paper-dim">{error}</p>
          {Object.keys(fieldErrors).length > 0 && (
            <ul className="mt-2 space-y-1 text-[10.5px] text-down">
              {Object.entries(fieldErrors).map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {notice && (
        <div role="status" className="mt-5 border border-signal/40 bg-signal/[0.06] px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">Saved</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">{notice}</p>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <section className="border border-line bg-panel/20 p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                The record
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                {verification.replace('_', ' ')} · {state}
              </span>
            </div>

            <label htmlFor="event-title" className="sr-only">
              Event title
            </label>
            <textarea
              id="event-title"
              rows={2}
              value={title}
              onChange={(event) => setField(setTitle, event.target.value)}
              placeholder="Event title"
              aria-invalid={Boolean(fieldErrors.title)}
              className="mt-3 w-full resize-none bg-transparent font-display text-[clamp(1.5rem,2.6vw,2.1rem)] leading-[1.1] text-paper outline-none placeholder:text-faint/60"
            />
            {fieldErrors.title && <p className="mt-1 text-[11px] text-down">{fieldErrors.title}</p>}

            <label htmlFor="event-description" className="sr-only">
              Event description
            </label>
            <textarea
              id="event-description"
              rows={3}
              value={description}
              onChange={(event) => setField(setDescription, event.target.value)}
              placeholder="What is this event tracking, and why does it matter?"
              aria-invalid={Boolean(fieldErrors.description)}
              className="mt-2 w-full resize-none border-t border-line bg-transparent pt-3 text-[13px] leading-relaxed text-muted outline-none placeholder:text-faint/60"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-[11px] text-down">{fieldErrors.description}</p>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 border-y border-line py-3 sm:grid-cols-3">
              <label className="block">
                <span className="label">Desk</span>
                <select
                  value={category}
                  onChange={(event) => setField(setCategory, event.target.value as StoryCategory)}
                  className="input h-8 py-0 text-[11px]"
                >
                  {categories.map((item) => (
                    <option key={item} value={item} className="bg-ink">
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">State</span>
                <select
                  value={state}
                  onChange={(event) => setField(setState, event.target.value as EventState)}
                  className="input h-8 py-0 text-[11px]"
                >
                  {states.map((item) => (
                    <option key={item} value={item} className="bg-ink">
                      {eventStateMeta[item].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Verification</span>
                <select
                  value={verification}
                  onChange={(event) =>
                    setField(setVerification, event.target.value as EventVerification)
                  }
                  className="input h-8 py-0 text-[11px]"
                >
                  {verifications.map((item) => (
                    <option key={item} value={item} className="bg-ink">
                      {eventVerificationMeta[item].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Opened</span>
                <input
                  type="datetime-local"
                  value={openedAt}
                  onChange={(event) => setField(setOpenedAt, event.target.value)}
                  className="input h-8 py-0 text-[10.5px]"
                />
                {fieldErrors.openedAt && (
                  <p className="mt-1 text-[10px] text-down">{fieldErrors.openedAt}</p>
                )}
              </label>
              <label className={`block ${isCompleted ? '' : 'opacity-50'}`}>
                <span className="label">Closed</span>
                <input
                  type="datetime-local"
                  value={closedAt}
                  disabled={!isCompleted}
                  onChange={(event) => setField(setClosedAt, event.target.value)}
                  className="input h-8 py-0 text-[10.5px] disabled:cursor-not-allowed"
                />
                {fieldErrors.closedAt && (
                  <p className="mt-1 text-[10px] text-down">{fieldErrors.closedAt}</p>
                )}
              </label>
            </div>

            <div className="mt-4 border-t border-line pt-3">
              <span className="label">Assets in this event</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ASSET_META.map((asset) => {
                  const active = assets.includes(asset.symbol);
                  return (
                    <button
                      key={asset.symbol}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setAssets((current) =>
                          current.includes(asset.symbol)
                            ? current.filter((symbol) => symbol !== asset.symbol)
                            : [...current, asset.symbol],
                        )
                      }
                      className={`rounded-xs border px-2 py-1 font-mono text-[9px] tracking-[0.1em] transition-colors ${
                        active
                          ? 'border-signal/60 bg-signal/10 text-signal'
                          : 'border-line text-muted hover:border-line-strong hover:text-paper'
                      }`}
                    >
                      {asset.symbol}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="border border-line bg-panel/20 p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                Related publications
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                {relatedSlugs.length} selected
              </span>
            </div>
            {stories.length === 0 ? (
              <p className="mt-3 text-[11px] leading-relaxed text-faint">
                No published stories are available yet. Publish a story, then return to link it.
              </p>
            ) : (
              <ul className="mt-2 max-h-64 divide-y divide-line/70 overflow-y-auto">
                {stories.map((story) => {
                  const active = relatedSlugs.includes(story.slug);
                  return (
                    <li key={story.slug}>
                      <label className="flex cursor-pointer items-start gap-2.5 py-2">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() =>
                            setRelatedSlugs((current) =>
                              current.includes(story.slug)
                                ? current.filter((slug) => slug !== story.slug)
                                : [...current, story.slug],
                            )
                          }
                          className="mt-0.5 h-3.5 w-3.5 accent-[#1d3fbf]"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[11.5px] text-paper-dim">
                            {story.title}
                          </span>
                          <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                            {story.category} · {story.slug}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="border border-line bg-panel/20 p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                {isEditing ? 'Timeline — append only' : 'Opening timeline'}
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                {isEditing ? `${timeline.length} entries` : `${initialTimeline.length} drafts`}
              </span>
            </div>

            {isEditing ? (
              <>
                {timeline.length === 0 ? (
                  <p className="mt-3 text-[11px] leading-relaxed text-faint">
                    No entries yet. Add the first dated entry below.
                  </p>
                ) : (
                  <ol className="mt-2 divide-y divide-line/70">
                    {timeline.map((entry) => (
                      <li key={entry.id} className="py-2.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <time className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
                            {formatDateTime(entry.at)}
                          </time>
                          <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                            {eventTimelineKindMeta[entry.kind].label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11.5px] text-paper-dim">{entry.title}</p>
                        {entry.note && (
                          <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                            {entry.note}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}

                <div className="mt-4 border-t border-line pt-3">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                    New entry
                  </p>
                  <div className="mt-2">{renderTimelineFields(timelineDraft, (patch) => setTimelineDraft((current) => ({ ...current, ...patch })))}</div>
                  <button
                    type="button"
                    onClick={appendTimeline}
                    disabled={busy !== null || timelineDraft.title.trim().length < 3}
                    className="btn btn-outline mt-3 h-8 w-full text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus size={11} /> {busy === 'timeline' ? 'Appending…' : 'Append entry'}
                  </button>
                  <p className="mt-1.5 text-[9px] leading-relaxed text-faint">
                    Entries are dated and appended. A correction entry sets the event to the
                    corrected state and preserves the earlier record.
                  </p>
                </div>
              </>
            ) : (
              <div className="mt-3 space-y-3">
                {initialTimeline.map((entry, index) => (
                  <div key={index} className="border border-line/70 p-2.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                        Entry {String(index + 1).padStart(2, '0')}
                      </span>
                    </div>
                    {renderTimelineFields(
                      entry,
                      (patch) => updateInitialTimeline(index, patch),
                      index,
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setInitialTimeline((current) => [...current, emptyTimeline('update')])
                  }
                  className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal hover:text-paper"
                >
                  <Plus size={10} /> Add opening entry
                </button>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="border border-line">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                Ready to save
              </h2>
              <span
                className={`font-mono text-[8px] uppercase tracking-[0.12em] ${ready ? 'text-up' : 'text-faint'}`}
              >
                {checklist.filter((item) => item.done).length}/{checklist.length}
              </span>
            </div>
            <ul className="divide-y divide-line/70">
              {checklist.map((item) => (
                <li key={item.label} className="flex items-start gap-2.5 px-4 py-2.5">
                  <span
                    className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                      item.done ? 'border-up bg-up/15 text-up' : 'border-line text-transparent'
                    }`}
                  >
                    <Check size={9} />
                  </span>
                  <span
                    className={`text-[10.5px] leading-snug ${item.done ? 'text-paper-dim' : 'text-faint'}`}
                  >
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-line p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={13} className="text-signal" />
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                {eventVerificationMeta[verification].label}
              </h2>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              {eventVerificationMeta[verification].description}
            </p>
            <p className="mt-3 border-t border-line pt-2 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              Verification describes the editorial record. Price, volume and market activity never
              change it.
            </p>
          </section>

          {isEditing && eventId && <EventBriefingPanel eventId={eventId} />}

          {isEditing ? (
            <TokenAssociation
              articleId={eventId}
              tokens={tokens}
              onChange={setTokens}
              endpoint={`/api/studio/events/${eventId}/tokens`}
              responseKey="event"
              attachLabel="Attach to event"
              entityLabel="event"
            />
          ) : (
            <section className="border border-line p-4">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                SPL token association
              </h2>
              <p className="mt-2 text-[10.5px] leading-relaxed text-faint">
                Create the event first. Token metadata is resolved from the chain and can only be
                attached to a saved record.
              </p>
            </section>
          )}

          <div className="border border-line bg-panel/30 p-3">
            <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              {backend === 'supabase'
                ? 'Saved to your MOSPHER workspace. Only you can edit this event.'
                : 'Saved to this preview workspace. Only you can edit this event.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
