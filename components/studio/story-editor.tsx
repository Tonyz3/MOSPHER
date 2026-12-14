'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Plus, Save, Send, ShieldCheck, X } from 'lucide-react';
import { ASSET_META } from '@/lib/content/assets';
import { storyCategories } from '@/lib/content/stories';
import { formatDateTime } from '@/lib/format';
import { EditorAiPanel } from '@/components/studio/editor-ai-panel';
import { PublicationFee } from '@/components/solana/publication-fee';
import { TokenAssociation } from '@/components/solana/token-association';
import { TokenLaunchEntry } from '@/components/solana/token-launch-entry';
import type {
  Article,
  ArticleCorrection,
  ArticleInput,
  ArticleRetraction,
  ArticleSource,
  ArticleStatus,
  ArticleToken,
  BackendMode,
  PublicationReview,
  PublicationType,
} from '@/lib/publishing/types';
import { publicationTypeLabels, publicationTypes } from '@/lib/publishing/types';
import type { PublicSolanaConfig } from '@/lib/solana/types';
import { parseArticleBody } from '@/lib/publishing/validation';
import type { StoryCategory, Verification } from '@/lib/types';

type SourceDraft = { publisher: string; title: string; url: string };

const categories = storyCategories.filter((category) => category !== 'All');

const apiRequest = async (url: string, init: RequestInit) => {
  const response = await fetch(url, init);
  const payload = (await response.json().catch(() => ({}))) as {
    article?: Article;
    error?: string;
    fields?: Record<string, string>;
  };
  return { ok: response.ok, payload };
};

const toSourceDraft = (source: ArticleSource): SourceDraft => ({
  publisher: source.publisher,
  title: source.title,
  url: source.url ?? '',
});

const isFilledSource = (source: SourceDraft) =>
  Boolean(source.publisher.trim() || source.title.trim() || source.url.trim());

export function StoryEditor({
  article,
  backend,
  solanaConfig,
  events = [],
}: {
  article?: Article;
  backend: BackendMode;
  solanaConfig: PublicSolanaConfig;
  events?: { slug: string; title: string; state: string }[];
}) {
  const router = useRouter();
  const [articleId, setArticleId] = useState(article?.id);
  const [slug, setSlug] = useState(article?.slug ?? '');
  const [status, setStatus] = useState<ArticleStatus>(article?.status ?? 'draft');
  const [publishedAt, setPublishedAt] = useState(article?.publishedAt);
  const [title, setTitle] = useState(article?.title ?? '');
  const [dek, setDek] = useState(article?.dek ?? '');
  const [category, setCategory] = useState<StoryCategory>(article?.category ?? 'Markets');
  const [verification, setVerification] = useState<Verification>(
    article?.verification ?? 'unverified',
  );
  const [body, setBody] = useState(article?.body ?? '');
  const [eventSlug, setEventSlug] = useState(article?.eventSlug ?? '');
  const [developing, setDeveloping] = useState(article?.developing ?? false);
  const [featured, setFeatured] = useState(article?.featured ?? false);
  const sponsored = false;
  const [sources, setSources] = useState<SourceDraft[]>(
    article?.sources.length
      ? article.sources.map(toSourceDraft)
      : [{ publisher: '', title: '', url: '' }],
  );
  const [assets, setAssets] = useState<string[]>(article?.assets ?? []);
  const [tokens, setTokens] = useState<ArticleToken[]>(article?.tokens ?? []);
  const [corrections, setCorrections] = useState<ArticleCorrection[]>(
    article?.corrections ?? [],
  );
  const [retraction, setRetraction] = useState<ArticleRetraction | undefined>(
    article?.retraction,
  );
  const [publicationType, setPublicationType] = useState<PublicationType>(
    article?.publicationType ?? 'news_report',
  );
  const [tags, setTags] = useState((article?.tags ?? []).join(', '));
  const [featuredImageUrl, setFeaturedImageUrl] = useState(article?.featuredImageUrl ?? '');
  const [seoTitle, setSeoTitle] = useState(article?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(article?.seoDescription ?? '');
  const [authorNotes, setAuthorNotes] = useState(article?.authorNotes ?? '');
  const [reviewNote, setReviewNote] = useState(article?.reviewNote ?? '');
  const [reviews, setReviews] = useState<PublicationReview[]>(article?.reviews ?? []);
  const [submittedAt, setSubmittedAt] = useState(article?.submittedAt);

  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<
    'save' | 'publish' | 'correction' | 'retract' | 'submit' | 'archive' | null
  >(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'unsaved' | 'saving' | 'saved' | 'failed'>(
    'idle',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const lastSavedRef = useRef<string>('');
  const hydratedRef = useRef(false);

  const [correctionSummary, setCorrectionSummary] = useState('');
  const [correctionOriginal, setCorrectionOriginal] = useState('');
  const [correctionCorrected, setCorrectionCorrected] = useState('');
  const [retractionReason, setRetractionReason] = useState('');

  const checklist = useMemo(
    () => [
      { label: 'Headline is at least 15 characters', done: title.trim().length >= 15 },
      { label: 'Standfirst is at least 40 characters', done: dek.trim().length >= 40 },
      { label: 'Body is at least 300 characters', done: body.trim().length >= 300 },
      {
        label: 'Two sources with a publisher and document',
        done:
          sources.filter(
            (source) => source.publisher.trim() && source.title.trim(),
          ).length >= 2,
      },
      { label: 'At least one asset linked', done: assets.length > 0 },
    ],
    [title, dek, body, sources, assets],
  );
  const ready = checklist.every((item) => item.done);
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const isPublished = status === 'published';

  const verificationOptions: { value: Verification; label: string }[] = [
    { value: 'verified', label: 'Verified' },
    { value: 'unverified', label: 'Unverified' },
    { value: 'disputed', label: 'Disputed' },
    ...(verification === 'corrected'
      ? [{ value: 'corrected' as const, label: 'Corrected' }]
      : []),
    ...(verification === 'retracted'
      ? [{ value: 'retracted' as const, label: 'Retracted' }]
      : []),
  ];

  const toPayload = (): ArticleInput => ({
    title,
    dek,
    body,
    category,
    verification,
    publicationType,
    tags: tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    ...(featuredImageUrl.trim() ? { featuredImageUrl: featuredImageUrl.trim() } : {}),
    ...(seoTitle.trim() ? { seoTitle: seoTitle.trim() } : {}),
    ...(seoDescription.trim() ? { seoDescription: seoDescription.trim() } : {}),
    ...(authorNotes.trim() ? { authorNotes: authorNotes.trim() } : {}),
    sources: sources.filter(isFilledSource).map((source) => ({
      publisher: source.publisher,
      title: source.title,
      ...(source.url.trim() ? { url: source.url.trim() } : {}),
    })),
    assets,
    ...(eventSlug.trim() ? { eventSlug: eventSlug.trim() } : {}),
    developing,
    featured,
    sponsored,
  });

  const serialised = JSON.stringify(toPayload());

  const persist = async ({ silent = false }: { silent?: boolean } = {}): Promise<Article | null> => {
    setError(null);
    setFieldErrors({});
    if (!silent) setSaveState('saving');
    const { ok, payload } = await apiRequest(
      articleId ? `/api/studio/articles/${articleId}` : '/api/studio/articles',
      {
        method: articleId ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(toPayload()),
      },
    );
    if (!ok || !payload.article) {
      setSaveState('failed');
      setError(payload.error ?? 'Could not save the draft.');
      setFieldErrors(payload.fields ?? {});
      return null;
    }

    const saved = payload.article;
    setArticleId(saved.id);
    setSlug(saved.slug);
    setStatus(saved.status);
    setPublishedAt(saved.publishedAt);
    setVerification(saved.verification);
    setCorrections(saved.corrections);
    setTokens(saved.tokens);
    setReviews(saved.reviews ?? []);
    setReviewNote(saved.reviewNote ?? '');
    setSubmittedAt(saved.submittedAt);
    if (saved.retraction) setRetraction(saved.retraction);
    lastSavedRef.current = serialised;
    setSaveState('saved');
    setSavedAt(
      new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    );
    if (!articleId) {
      router.replace(`/studio/new?draft=${saved.id}`, { scroll: false });
    }
    return saved;
  };

  const autosave = async () => {
    if (busy !== null) return;
    setSaveState('saving');
    setBusy('save');
    try {
      await persist({ silent: true });
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      lastSavedRef.current = serialised;
      return;
    }
    if (!articleId) return;
    if (serialised === lastSavedRef.current) return;
    setSaveState('unsaved');
    if (status !== 'draft' && status !== 'rejected') return;
    const timer = window.setTimeout(() => {
      void autosave();
    }, 1500);
    return () => window.clearTimeout(timer);
    // Autosave is intentionally keyed on the serialised payload only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialised, articleId, status]);

  useEffect(() => {
    if (!articleId || serialised === lastSavedRef.current) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [serialised, articleId]);

  const save = async () => {
    setBusy('save');
    setNotice(null);
    setSaveState('saving');
    try {
      const saved = await persist();
      if (saved) setNotice('Draft saved. Only you can see it.');
    } finally {
      setBusy(null);
    }
  };

  const publish = async () => {
    setBusy('publish');
    setNotice(null);
    try {
      const saved = await persist();
      if (!saved) return;
      const { ok, payload } = await apiRequest(
        `/api/studio/articles/${saved.id}/publish`,
        { method: 'POST' },
      );
      if (!ok || !payload.article) {
        setError(payload.error ?? 'Could not publish the story.');
        setFieldErrors(payload.fields ?? {});
        return;
      }
      setStatus(payload.article.status);
      setPublishedAt(payload.article.publishedAt);
      setSlug(payload.article.slug);
      setNotice('Published. The story is live on the wire.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const submitForReview = async () => {
    setBusy('submit');
    setNotice(null);
    try {
      const saved = await persist();
      if (!saved) return;
      const { ok, payload } = await apiRequest(
        `/api/studio/articles/${saved.id}/submit`,
        { method: 'POST' },
      );
      if (!ok || !payload.article) {
        setError(payload.error ?? 'Could not submit the publication for review.');
        setFieldErrors(payload.fields ?? {});
        return;
      }
      setStatus(payload.article.status);
      setSubmittedAt(payload.article.submittedAt);
      setNotice('Submitted. An editor can now review the publication.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const archive = async () => {
    if (!articleId) return;
    if (!window.confirm('Archive this publication? It will leave the public wire but stay in your record.')) {
      return;
    }
    setBusy('archive');
    setError(null);
    try {
      const { ok, payload } = await apiRequest(
        `/api/studio/articles/${articleId}/archive`,
        { method: 'POST' },
      );
      if (!ok || !payload.article) {
        setError(payload.error ?? 'Could not archive the publication.');
        return;
      }
      setStatus(payload.article.status);
      setNotice('Archived. The record is retained but no longer public.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const recordCorrection = async () => {
    if (!articleId) {
      setError('Save the draft before recording a correction.');
      return;
    }
    setBusy('correction');
    setError(null);
    try {
      const { ok, payload } = await apiRequest(
        `/api/studio/articles/${articleId}/corrections`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            summary: correctionSummary,
            ...(correctionOriginal.trim() ? { originalText: correctionOriginal } : {}),
            ...(correctionCorrected.trim() ? { correctedText: correctionCorrected } : {}),
          }),
        },
      );
      if (!ok || !payload.article) {
        setError(payload.error ?? 'Could not record the correction.');
        return;
      }
      setCorrections(payload.article.corrections);
      setVerification(payload.article.verification);
      setCorrectionSummary('');
      setCorrectionOriginal('');
      setCorrectionCorrected('');
      setNotice('Correction recorded. The story is now marked corrected.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const retract = async () => {
    if (!articleId) {
      setError('Save the draft before retracting it.');
      return;
    }
    if (!window.confirm('Retract this story? The public record stays online with the reason.')) {
      return;
    }
    setBusy('retract');
    setError(null);
    try {
      const { ok, payload } = await apiRequest(
        `/api/studio/articles/${articleId}/retract`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ reason: retractionReason }),
        },
      );
      if (!ok || !payload.article) {
        setError(payload.error ?? 'Could not retract the story.');
        return;
      }
      setVerification(payload.article.verification);
      setRetraction(payload.article.retraction);
      setRetractionReason('');
      setNotice('Retracted. The reason is now published with the record.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const setField = <T,>(setter: (value: T) => void, value: T) => {
    setter(value);
    setNotice(null);
    setError(null);
  };

  const renderPreview = () =>
    parseArticleBody(body).map((block, index) => {
      if (block.type === 'h2') {
        return (
          <h2 key={index} className="mt-6 font-display text-2xl text-paper">
            {block.text}
          </h2>
        );
      }
      if (block.type === 'quote') {
        return (
          <blockquote
            key={index}
            className="mt-4 border-l-2 border-signal/60 pl-4 font-display text-[1.2rem] leading-snug text-paper"
          >
            {block.text}
            {block.attribution && (
              <cite className="mt-2 block font-mono text-[9px] uppercase not-italic tracking-[0.12em] text-faint">
                — {block.attribution}
              </cite>
            )}
          </blockquote>
        );
      }
      if (block.type === 'list') {
        return (
          <ul key={index} className="mt-3 list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-paper-dim">
            {block.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        );
      }
      return (
        <p key={index} className="mt-3 text-[14px] leading-relaxed text-paper-dim">
          {block.text}
        </p>
      );
    });

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">{articleId ? 'Edit story' : 'New story'}</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.7rem,3vw,2.2rem)] leading-none text-paper">
            {isPublished ? 'Edit the published record.' : articleId ? 'Continue the draft.' : 'Start a new story.'}
          </h1>
          <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'failed'
                ? 'Save failed'
                : saveState === 'unsaved'
                  ? 'Unsaved changes'
                  : savedAt
                    ? `Saved ${savedAt}`
                    : articleId
                      ? 'No changes this session'
                      : 'Unsaved draft'}{' '}
            · {words} words · {sources.filter((source) => source.publisher.trim()).length}{' '}
            sources · {backend === 'supabase' ? 'MOSPHER cloud' : 'Preview'}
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
            onClick={save}
            disabled={busy !== null}
            className="btn btn-outline h-9 px-3 text-[11px] disabled:opacity-50"
          >
            <Save size={13} /> {busy === 'save' ? 'Saving…' : 'Save'}
          </button>
          {(status === 'draft' || status === 'rejected') && (
            <button
              type="button"
              onClick={submitForReview}
              disabled={!ready || busy !== null}
              className="btn btn-outline h-9 px-3 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
              title={ready ? 'Send to an editor for review' : 'Complete the checklist first'}
            >
              <ShieldCheck size={13} /> {busy === 'submit' ? 'Submitting…' : 'Submit for review'}
            </button>
          )}
          {(status === 'draft' || status === 'rejected') && (
            <button
              type="button"
              onClick={publish}
              disabled={!ready || busy !== null}
              className="btn btn-signal h-9 px-3 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
              title={ready ? 'Publish this story' : 'Complete the checklist first'}
            >
              <Send size={13} /> {busy === 'publish' ? 'Publishing…' : 'Publish'}
            </button>
          )}
          {isPublished && (
            <Link href={`/news/${slug}`} className="btn btn-signal h-9 px-3 text-[11px]">
              <Eye size={13} /> View live
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-5 border border-down/45 bg-down/5 px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-down">Not saved</p>
          <p className="mt-1 text-[12px] leading-relaxed text-paper-dim">{error}</p>
        </div>
      )}

      {notice && (
        <div role="status" className="mt-5 border border-signal/40 bg-signal/[0.06] px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
            {isPublished ? 'Published' : 'Saved'}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {notice}
            {isPublished && slug && (
              <>
                {' '}
                <Link href={`/news/${slug}`} className="text-paper underline decoration-signal underline-offset-2">
                  Read it on the wire ↗
                </Link>
              </>
            )}
          </p>
        </div>
      )}

      {isPublished && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-l-2 border-up/50 pl-3 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
          <span className="text-up">Live on the wire</span>
          <span>{publishedAt ? formatDateTime(publishedAt) : 'Published'}</span>
          <span className="text-line-strong">·</span>
          <span>{verification}</span>
          <button
            type="button"
            onClick={archive}
            disabled={busy !== null}
            className="ml-auto text-faint underline decoration-line-strong underline-offset-2 hover:text-down disabled:opacity-50"
          >
            {busy === 'archive' ? 'Archiving…' : 'Archive'}
          </button>
        </div>
      )}

      {status === 'pending_review' && (
        <div className="mt-5 border border-signal/35 bg-signal/[0.05] px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
            In editorial review
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Submitted {submittedAt ? formatDateTime(submittedAt) : 'for review'}. An editor will
            approve, reject or request changes. You cannot approve your own publication.
          </p>
        </div>
      )}

      {status === 'draft' && reviewNote && (
        <div className="mt-5 border border-signal/35 bg-signal/[0.05] px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
            Editor feedback
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-paper-dim">{reviewNote}</p>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-faint">
            Changes were requested. Revise the publication and submit it again when ready.
          </p>
        </div>
      )}

      {status === 'rejected' && (
        <div className="mt-5 border border-down/40 bg-down/5 px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-down">
            Changes required
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-paper-dim">
            {reviewNote || 'An editor rejected this submission. Revise the publication and submit it again.'}
          </p>
        </div>
      )}

      {status === 'archived' && (
        <div className="mt-5 border border-line bg-panel/40 px-4 py-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">Archived</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            This record is retained for the creator and editors but is no longer public.
          </p>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 border border-line bg-panel/20">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              {preview ? 'Reader preview' : isPublished ? 'Story body' : 'Draft body'}
            </span>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {verification} · {category}
            </span>
          </div>

          {preview ? (
            <article className="p-5 sm:p-7">
              {featuredImageUrl.trim() && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={featuredImageUrl.trim()}
                  alt=""
                  className="mb-5 aspect-[16/9] w-full border border-line object-cover"
                />
              )}
              <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-signal">
                {publicationTypeLabels[publicationType]}
              </p>
              <h1 className="mt-2 font-display text-[clamp(1.8rem,3.2vw,2.6rem)] leading-[1.02] text-paper">
                {title || 'Untitled story'}
              </h1>
              <p className="mt-3 border-b border-line pb-4 text-[14px] leading-relaxed text-muted">
                {dek || 'No standfirst yet.'}
              </p>
              <div className="mx-auto mt-5 max-w-[64ch]">{renderPreview()}</div>
              <p className="mt-6 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Preview · {assets.join(' · ') || 'no assets linked'} ·{' '}
                {sources.filter((source) => source.publisher.trim()).length} sources
              </p>
              {tags.trim() && (
                <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {tags}
                </p>
              )}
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
                onChange={(event) => setField(setTitle, event.target.value)}
                placeholder="Headline"
                aria-invalid={Boolean(fieldErrors.title)}
                className="w-full resize-none bg-transparent font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.1] text-paper outline-none placeholder:text-faint/60 focus-visible:outline-none"
              />
              {fieldErrors.title && (
                <p className="mt-1 text-[11px] text-down">{fieldErrors.title}</p>
              )}

              <label htmlFor="story-dek" className="sr-only">
                Standfirst
              </label>
              <textarea
                id="story-dek"
                rows={2}
                value={dek}
                onChange={(event) => setField(setDek, event.target.value)}
                placeholder="A one-sentence standfirst. What does the reader learn?"
                aria-invalid={Boolean(fieldErrors.dek)}
                className="mt-3 w-full resize-none border-t border-line bg-transparent pt-3 text-[13px] leading-relaxed text-muted outline-none placeholder:text-faint/60 focus-visible:outline-none"
              />
              {fieldErrors.dek && <p className="mt-1 text-[11px] text-down">{fieldErrors.dek}</p>}

              <div className="mt-4 grid grid-cols-1 gap-3 border-y border-line py-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="story-category" className="label">
                    Desk
                  </label>
                  <select
                    id="story-category"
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
                </div>
                <div>
                  <label htmlFor="story-verification" className="label">
                    Verification state
                  </label>
                  <select
                    id="story-verification"
                    value={verification}
                    onChange={(event) => setField(setVerification, event.target.value as Verification)}
                    disabled={verification === 'retracted'}
                    className="input h-8 py-0 text-[11px] disabled:opacity-60"
                  >
                    {verificationOptions.map((item) => (
                      <option key={item.value} value={item.value} className="bg-ink">
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="story-type" className="label">
                    Publication type
                  </label>
                  <select
                    id="story-type"
                    value={publicationType}
                    onChange={(event) =>
                      setField(setPublicationType, event.target.value as PublicationType)
                    }
                    className="input h-8 py-0 text-[11px]"
                  >
                    {publicationTypes.map((type) => (
                      <option key={type} value={type} className="bg-ink">
                        {publicationTypeLabels[type]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="story-tags" className="label">
                    Tags
                  </label>
                  <input
                    id="story-tags"
                    value={tags}
                    onChange={(event) => setField(setTags, event.target.value)}
                    placeholder="validators, payments, policy"
                    className="input h-8 py-0 text-[11px]"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label htmlFor="story-image" className="label">
                  Featured image URL
                </label>
                <input
                  id="story-image"
                  value={featuredImageUrl}
                  onChange={(event) => setField(setFeaturedImageUrl, event.target.value)}
                  placeholder="https://… or /api/media/…"
                  aria-invalid={Boolean(fieldErrors.featuredImageUrl)}
                  className="input h-8 py-0 text-[11px]"
                />
                {fieldErrors.featuredImageUrl && (
                  <p className="mt-1 text-[11px] text-down">{fieldErrors.featuredImageUrl}</p>
                )}
              </div>

              <label htmlFor="story-body" className="sr-only">
                Story body
              </label>
              <textarea
                id="story-body"
                value={body}
                onChange={(event) => setField(setBody, event.target.value)}
                placeholder={
                  'Write the story body…\n\nUse a blank line between paragraphs. Start a section with "## " for a subheading. Start a line with "> " for a quote; add "— Attribution" on its own line. Use "- " for a list.'
                }
                aria-invalid={Boolean(fieldErrors.body)}
                className="mt-4 min-h-[460px] w-full resize-y bg-transparent text-[13.5px] leading-[1.75] text-paper-dim outline-none placeholder:text-faint/60 focus-visible:outline-none"
              />
              {fieldErrors.body && <p className="mt-1 text-[11px] text-down">{fieldErrors.body}</p>}

              <details className="mt-4 border-t border-line pt-3">
                <summary className="cursor-pointer font-mono text-[8px] uppercase tracking-[0.14em] text-faint hover:text-paper">
                  SEO and author notes
                </summary>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="story-seo-title" className="label">
                      SEO title
                    </label>
                    <input
                      id="story-seo-title"
                      value={seoTitle}
                      onChange={(event) => setField(setSeoTitle, event.target.value)}
                      placeholder={title || 'Defaults to the headline'}
                      aria-invalid={Boolean(fieldErrors.seoTitle)}
                      className="input h-8 py-0 text-[11px]"
                    />
                    {fieldErrors.seoTitle && (
                      <p className="mt-1 text-[11px] text-down">{fieldErrors.seoTitle}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="story-seo-description" className="label">
                      SEO description
                    </label>
                    <input
                      id="story-seo-description"
                      value={seoDescription}
                      onChange={(event) => setField(setSeoDescription, event.target.value)}
                      placeholder={dek || 'Defaults to the standfirst'}
                      aria-invalid={Boolean(fieldErrors.seoDescription)}
                      className="input h-8 py-0 text-[11px]"
                    />
                    {fieldErrors.seoDescription && (
                      <p className="mt-1 text-[11px] text-down">{fieldErrors.seoDescription}</p>
                    )}
                  </div>
                </div>
                <div className="mt-3">
                  <label htmlFor="story-notes" className="label">
                    Author notes · private
                  </label>
                  <textarea
                    id="story-notes"
                    rows={3}
                    value={authorNotes}
                    onChange={(event) => setField(setAuthorNotes, event.target.value)}
                    placeholder="Working notes for you and the editor. Never shown on the public article."
                    className="input min-h-[72px] py-2 text-[11px]"
                  />
                  {fieldErrors.authorNotes && (
                    <p className="mt-1 text-[11px] text-down">{fieldErrors.authorNotes}</p>
                  )}
                </div>
              </details>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="story-event" className="label">
                    Linked event
                  </label>
                  <select
                    id="story-event"
                    value={eventSlug}
                    onChange={(event) => setField(setEventSlug, event.target.value)}
                    className="input h-8 py-0 text-[11px]"
                  >
                    <option value="" className="bg-ink">
                      Not linked to an event
                    </option>
                    {events.map((event) => (
                      <option key={event.slug} value={event.slug} className="bg-ink">
                        {event.title} · {event.state}
                      </option>
                    ))}
                    {eventSlug && !events.some((event) => event.slug === eventSlug) && (
                      <option value={eventSlug} className="bg-ink">
                        {eventSlug} (not found)
                      </option>
                    )}
                  </select>
                </div>
                <fieldset className="flex flex-wrap items-end gap-x-4 gap-y-2 pb-1">
                  <legend className="sr-only">Story flags</legend>
                  {[
                    { label: 'Developing', checked: developing, set: setDeveloping },
                    { label: 'Featured', checked: featured, set: setFeatured },
                  ].map((flag) => (
                    <label key={flag.label} className="flex items-center gap-1.5 text-[10.5px] text-muted">
                      <input
                        type="checkbox"
                        checked={flag.checked}
                        onChange={(event) => setField(flag.set, event.target.checked)}
                        className="h-3.5 w-3.5 accent-[#1d3fbf]"
                      />
                      {flag.label}
                    </label>
                  ))}
                  <Link
                    href="/studio/payments"
                    className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint hover:text-signal"
                  >
                    Sponsored labels are paid campaigns →
                  </Link>
                </fieldset>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <section className="border border-line">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                Ready to publish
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
            {fieldErrors.sources && (
              <p className="border-t border-down/30 px-4 py-2 text-[10.5px] text-down">
                {fieldErrors.sources}
              </p>
            )}
            {fieldErrors.assets && (
              <p className="border-t border-down/30 px-4 py-2 text-[10.5px] text-down">
                {fieldErrors.assets}
              </p>
            )}
          </section>

          <section className="border border-line">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">Sources</h2>
              <span className="font-mono text-[8px] uppercase text-faint">
                {sources.filter((source) => source.publisher.trim()).length} attached
              </span>
            </div>
            <div className="space-y-3 p-3">
              {sources.map((source, index) => (
                <div key={index} className="rounded-xs border border-line/70 p-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-faint">
                      Source {String(index + 1).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSources((current) =>
                          current.length === 1
                            ? [{ publisher: '', title: '', url: '' }]
                            : current.filter((_, position) => position !== index),
                        )
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-xs text-faint hover:text-down"
                      aria-label={`Remove source ${index + 1}`}
                    >
                      <X size={11} />
                    </button>
                  </div>
                  <input
                    value={source.publisher}
                    onChange={(event) =>
                      setSources((current) =>
                        current.map((value, position) =>
                          position === index ? { ...value, publisher: event.target.value } : value,
                        ),
                      )
                    }
                    placeholder="Publisher"
                    aria-label={`Source ${index + 1} publisher`}
                    className="mt-1.5 h-8 w-full rounded-xs border border-line bg-ink-raised px-2 text-[10.5px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
                  />
                  {fieldErrors[`sources.${index}.publisher`] && (
                    <p className="mt-1 text-[9.5px] text-down">
                      {fieldErrors[`sources.${index}.publisher`]}
                    </p>
                  )}
                  <input
                    value={source.title}
                    onChange={(event) =>
                      setSources((current) =>
                        current.map((value, position) =>
                          position === index ? { ...value, title: event.target.value } : value,
                        ),
                      )
                    }
                    placeholder="Document or dataset"
                    aria-label={`Source ${index + 1} document`}
                    className="mt-1.5 h-8 w-full rounded-xs border border-line bg-ink-raised px-2 text-[10.5px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
                  />
                  {fieldErrors[`sources.${index}.title`] && (
                    <p className="mt-1 text-[9.5px] text-down">
                      {fieldErrors[`sources.${index}.title`]}
                    </p>
                  )}
                  <input
                    value={source.url}
                    onChange={(event) =>
                      setSources((current) =>
                        current.map((value, position) =>
                          position === index ? { ...value, url: event.target.value } : value,
                        ),
                      )
                    }
                    placeholder="https://… (optional)"
                    aria-label={`Source ${index + 1} URL`}
                    className="mt-1.5 h-8 w-full rounded-xs border border-line bg-ink-raised px-2 text-[10.5px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
                  />
                  {fieldErrors[`sources.${index}.url`] && (
                    <p className="mt-1 text-[9.5px] text-down">
                      {fieldErrors[`sources.${index}.url`]}
                    </p>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setSources((current) => [...current, { publisher: '', title: '', url: '' }])
                }
                className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal hover:text-paper"
              >
                <Plus size={10} /> Add source
              </button>
            </div>
          </section>

          <EditorAiPanel
            title={title}
            dek={dek}
            body={body}
            sources={sources
              .filter((source) => source.publisher.trim() || source.title.trim())
              .map((source) => ({
                publisher: source.publisher,
                title: source.title,
                ...(source.url.trim() ? { url: source.url.trim() } : {}),
              }))}
            assets={assets}
            {...(articleId ? { articleId } : {})}
            {...(slug ? { slug } : {})}
            {...(eventSlug ? { eventSlug } : {})}
          />

          <section className="border border-line">
            <div className="border-b border-line px-4 py-2.5">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                Linked assets
              </h2>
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

          <PublicationFee
            articleId={articleId}
            articleStatus={status}
            config={solanaConfig}
          />

          <TokenAssociation articleId={articleId} tokens={tokens} onChange={setTokens} />

          <TokenLaunchEntry />

          {isPublished && (
            <section className="border border-line">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                  Correction history
                </h2>
                <span className="font-mono text-[8px] uppercase text-faint">
                  {corrections.length} {corrections.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              {corrections.length > 0 && (
                <ol className="divide-y divide-line border-b border-line">
                  {corrections.map((correction) => (
                    <li key={correction.id} className="px-4 py-3">
                      <time className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                        {formatDateTime(correction.changedAt)}
                      </time>
                      <p className="mt-1 text-[10.5px] leading-relaxed text-paper-dim">
                        {correction.summary}
                      </p>
                    </li>
                  ))}
                </ol>
              )}

              <div className="space-y-2 p-3">
                <label htmlFor="correction-summary" className="label">
                  New correction
                </label>
                <textarea
                  id="correction-summary"
                  rows={3}
                  value={correctionSummary}
                  onChange={(event) => setCorrectionSummary(event.target.value)}
                  placeholder="What was wrong, and what changed?"
                  className="input min-h-[72px] py-2 text-[11px]"
                />
                <input
                  value={correctionOriginal}
                  onChange={(event) => setCorrectionOriginal(event.target.value)}
                  placeholder="Original wording (optional)"
                  aria-label="Original wording"
                  className="h-8 w-full rounded-xs border border-line bg-ink-raised px-2 text-[10.5px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
                />
                <input
                  value={correctionCorrected}
                  onChange={(event) => setCorrectionCorrected(event.target.value)}
                  placeholder="Corrected wording (optional)"
                  aria-label="Corrected wording"
                  className="h-8 w-full rounded-xs border border-line bg-ink-raised px-2 text-[10.5px] text-paper outline-none placeholder:text-faint/60 focus:border-paper"
                />
                <button
                  type="button"
                  onClick={recordCorrection}
                  disabled={busy !== null || correctionSummary.trim().length < 10}
                  className="btn btn-outline h-8 w-full text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldCheck size={11} />{' '}
                  {busy === 'correction' ? 'Recording…' : 'Record correction'}
                </button>
                <p className="text-[9.5px] leading-relaxed text-faint">
                  Correction entries are appended and dated. They set the story to the corrected
                  state on publication.
                </p>
              </div>
            </section>
          )}

          {isPublished && (
            <section className="border border-down/35">
              <div className="border-b border-down/25 px-4 py-2.5">
                <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-down">
                  Retraction
                </h2>
              </div>
              {retraction ? (
                <div className="p-3">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-down">
                    Retracted {formatDateTime(retraction.date)}
                  </p>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-paper-dim">
                    {retraction.reason}
                  </p>
                </div>
              ) : (
                <div className="space-y-2 p-3">
                  <textarea
                    rows={3}
                    value={retractionReason}
                    onChange={(event) => setRetractionReason(event.target.value)}
                    placeholder="Public reason for withdrawing the story."
                    aria-label="Retraction reason"
                    className="input min-h-[72px] py-2 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={retract}
                    disabled={busy !== null || retractionReason.trim().length < 20}
                    className="btn h-8 w-full border border-down/50 bg-down/10 text-[10px] text-down disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy === 'retract' ? 'Retracting…' : 'Retract story'}
                  </button>
                  <p className="text-[9.5px] leading-relaxed text-faint">
                    The URL and original record stay public. The reason is shown above the body.
                  </p>
                </div>
              )}
            </section>
          )}

          {reviews.length > 0 && (
            <section className="border border-line">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
                  Editorial decisions
                </h2>
                <span className="font-mono text-[8px] uppercase text-faint">
                  {reviews.length}
                </span>
              </div>
              <ol className="divide-y divide-line">
                {reviews.map((review) => (
                  <li key={review.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                        {review.decision.replace('_', ' ')}
                      </span>
                      <time className="font-mono text-[8px] text-faint">
                        {formatDateTime(review.createdAt)}
                      </time>
                    </div>
                    {review.note && (
                      <p className="mt-1.5 text-[10.5px] leading-relaxed text-paper-dim">
                        {review.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="border border-line bg-panel/30 p-3">
            <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              {backend === 'supabase'
                ? 'Saved to your MOSPHER workspace. Only you can edit this article.'
                : 'Saved to this preview workspace. Only you can edit this article.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
