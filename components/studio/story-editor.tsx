'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, Plus, Save, Send, X } from 'lucide-react';
import { ASSET_META } from '@/lib/content/assets';
import { storyCategories } from '@/lib/content/stories';
import type { Verification } from '@/lib/types';

type Seed = {
  title: string;
  dek: string;
  category: string;
  verification: Verification;
  body: string;
  sources: string[];
  assets: string[];
};

const STORAGE_KEY = 'mospher:studio:draft';
const categories = storyCategories.filter((category) => category !== 'All');
const verifications: { value: Verification; label: string }[] = [
  { value: 'verified', label: 'Verified' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'corrected', label: 'Corrected' },
  { value: 'retracted', label: 'Retracted' },
];

export function StoryEditor({ seed, draftSlug }: { seed?: Seed; draftSlug?: string }) {
  const [title, setTitle] = useState(seed?.title ?? '');
  const [dek, setDek] = useState(seed?.dek ?? '');
  const [category, setCategory] = useState(seed?.category ?? 'Markets');
  const [verification, setVerification] = useState<Verification>(seed?.verification ?? 'unverified');
  const [body, setBody] = useState(seed?.body ?? '');
  const [sources, setSources] = useState<string[]>(seed?.sources?.length ? seed.sources : ['']);
  const [assets, setAssets] = useState<string[]>(seed?.assets ?? []);
  const [preview, setPreview] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [published, setPublished] = useState(false);

  const checklist = useMemo(
    () => [
      { label: 'Headline is at least 15 characters', done: title.trim().length >= 15 },
      { label: 'Standfirst is at least 40 characters', done: dek.trim().length >= 40 },
      { label: 'Body is at least 300 characters', done: body.trim().length >= 300 },
      { label: 'Two sources attached', done: sources.filter((source) => source.trim()).length >= 2 },
      { label: 'At least one asset linked', done: assets.length > 0 },
    ],
    [title, dek, body, sources, assets],
  );
  const ready = checklist.every((item) => item.done);
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  // Debounced local autosave. This preview build has no publishing backend.
  useEffect(() => {
    if (!title && !body) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ title, dek, category, verification, body, sources, assets, seed: draftSlug ?? null }),
        );
        setSavedAt(
          new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        );
      } catch {
        /* storage unavailable — editing still works in memory */
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [title, dek, category, verification, body, sources, assets, draftSlug]);

  const publish = () => {
    setPublished(true);
  };

  const renderPreview = () =>
    body
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean)
      .map((block, index) =>
        block.startsWith('## ') ? (
          <h2 key={index} className="mt-6 font-display text-2xl text-paper">
            {block.replace(/^##\s*/, '')}
          </h2>
        ) : (
          <p key={index} className="mt-3 text-[14px] leading-relaxed text-paper-dim">
            {block}
          </p>
        ),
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
            <span className="text-signal">{draftSlug ? 'Edit draft' : 'New story'}</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.7rem,3vw,2.2rem)] leading-none text-paper">
            {draftSlug ? 'Continue the draft.' : 'Start a new story.'}
          </h1>
          <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
            {savedAt ? `Saved locally ${savedAt}` : 'Autosaves to this browser'} · {words} words ·{' '}
            {sources.filter((source) => source.trim()).length} sources
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreview((current) => !current)}
            className={`btn btn-outline h-9 px-3 text-[11px] ${preview ? 'border-paper text-paper' : ''}`}
            aria-pressed={preview}
          >
            <Eye size={13} />
            {preview ? 'Editing' : 'Preview'}
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                window.localStorage.setItem(
                  STORAGE_KEY,
                  JSON.stringify({ title, dek, category, verification, body, sources, assets }),
                );
                setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
              } catch {
                /* ignore */
              }
            }}
            className="btn btn-outline h-9 px-3 text-[11px]"
          >
            <Save size={13} /> Save
          </button>
          <button
            type="button"
            onClick={publish}
            disabled={!ready}
            className="btn btn-signal h-9 px-3 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
            title={ready ? 'Publish' : 'Complete the checklist first'}
          >
            <Send size={13} /> Publish
          </button>
        </div>
      </div>

      {published && (
        <div role="status" className="mt-5 border border-signal/40 bg-signal/[0.06] px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">Preview build</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Publishing is not connected. The draft passed every check and was saved in this browser —
            no public story was created.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 border border-line bg-panel/20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              {preview ? 'Reader preview' : 'Draft body'}
            </span>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {verification} · {category}
            </span>
          </div>

          {preview ? (
            <article className="p-5 sm:p-7">
              <h1 className="font-display text-[clamp(1.8rem,3.2vw,2.6rem)] leading-[1.02] text-paper">
                {title || 'Untitled story'}
              </h1>
              <p className="mt-3 border-b border-line pb-4 text-[14px] leading-relaxed text-muted">
                {dek || 'No standfirst yet.'}
              </p>
              <div className="mx-auto mt-5 max-w-[64ch]">{renderPreview()}</div>
              <p className="mt-6 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Preview · {assets.join(' · ') || 'no assets linked'}
              </p>
            </article>
          ) : (
            <div className="p-4 sm:p-5">
              <label htmlFor="story-title" className="sr-only">
                Headline
              </label>
              <textarea
                id="story-title"
                rows={2}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Headline"
                className="w-full resize-none bg-transparent font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.1] text-paper outline-none placeholder:text-faint/60 focus-visible:outline-none"
              />

              <label htmlFor="story-dek" className="sr-only">
                Standfirst
              </label>
              <textarea
                id="story-dek"
                rows={2}
                value={dek}
                onChange={(event) => setDek(event.target.value)}
                placeholder="A one-sentence standfirst. What does the reader learn?"
                className="mt-3 w-full resize-none border-t border-line bg-transparent pt-3 text-[13px] leading-relaxed text-muted outline-none placeholder:text-faint/60 focus-visible:outline-none"
              />

              <div className="mt-4 grid gap-3 border-y border-line py-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="story-category" className="label">
                    Desk
                  </label>
                  <select
                    id="story-category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="input h-8 py-0 text-[11px]"
                  >
                    {categories.map((item) => (
                      <option key={item} value={item} className="bg-ink">
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="story-verification" className="label">
                    Verification state
                  </label>
                  <select
                    id="story-verification"
                    value={verification}
                    onChange={(event) => setVerification(event.target.value as Verification)}
                    className="input h-8 py-0 text-[11px]"
                  >
                    {verifications.map((item) => (
                      <option key={item.value} value={item.value} className="bg-ink">
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label htmlFor="story-body" className="sr-only">
                Story body
              </label>
              <textarea
                id="story-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder={
                  'Write the story body…\n\nUse a blank line between paragraphs. Start a section with "## " for a subheading.'
                }
                className="mt-4 min-h-[420px] w-full resize-y bg-transparent text-[13.5px] leading-[1.75] text-paper-dim outline-none placeholder:text-faint/60 focus-visible:outline-none"
              />
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <section className="border border-line">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">Ready to publish</h2>
              <span className={`font-mono text-[8px] uppercase tracking-[0.12em] ${ready ? 'text-up' : 'text-faint'}`}>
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
                  <span className={`text-[10.5px] leading-snug ${item.done ? 'text-paper-dim' : 'text-faint'}`}>
                    {item.label}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border border-line">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">Sources</h2>
              <span className="font-mono text-[8px] uppercase text-faint">
                {sources.filter((source) => source.trim()).length} attached
              </span>
            </div>
            <div className="space-y-2 p-3">
              {sources.map((source, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <input
                    value={source}
                    onChange={(event) =>
                      setSources((current) => current.map((value, position) => (position === index ? event.target.value : value)))
                    }
                    placeholder="Publisher — document"
                    aria-label={`Source ${index + 1}`}
                    className="h-8 w-full rounded-xs border border-line bg-ink-raised px-2 text-[10.5px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
                  />
                  <button
                    type="button"
                    onClick={() => setSources((current) => current.filter((_, position) => position !== index))}
                    className="flex h-8 w-7 shrink-0 items-center justify-center rounded-xs border border-line text-faint hover:text-down"
                    aria-label={`Remove source ${index + 1}`}
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setSources((current) => [...current, ''])}
                className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal hover:text-paper"
              >
                <Plus size={10} /> Add source
              </button>
            </div>
          </section>

          <section className="border border-line">
            <div className="border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">Linked assets</h2>
            </div>
            <div className="flex flex-wrap gap-1.5 p-3">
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
          </section>

          <div className="border border-line bg-panel/30 p-3">
            <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              Preview build · drafts save to this browser only. Publishing, review and payouts will
              connect to Supabase and Solana in the next milestone.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
