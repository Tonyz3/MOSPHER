'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  FileSearch,
  Loader2,
  PenLine,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  ArticleSummaryResult,
  ClaimAnalysisResult,
  DuplicateResult,
  EditorSuggestionResult,
} from '@/lib/ai/types';

type SourceLink = { publisher: string; title: string; url?: string };

type Tab = 'editor' | 'claims' | 'duplicates' | 'summary';

const assessmentTone: Record<string, string> = {
  supported: 'border-up/40 bg-up/5 text-up',
  partially_supported: 'border-signal/40 bg-signal/5 text-signal',
  contradicted: 'border-down/40 bg-down/5 text-down',
  insufficient_evidence: 'border-line-strong bg-panel/60 text-muted',
  opinion_or_prediction: 'border-line-strong bg-panel/60 text-muted',
};

const duplicateLabels: Record<string, string> = {
  exact_duplicate: 'Exact duplicate',
  highly_similar: 'Highly similar',
  related_development: 'Related development',
  follow_up_report: 'Follow-up report',
  independent_analysis: 'Independent analysis',
};

const severityTone: Record<string, string> = {
  high: 'text-down',
  caution: 'text-signal',
  info: 'text-muted',
};

const modeLabel = (mode: string) =>
  mode === 'ai' ? 'AI-assisted' : 'Deterministic review';

export function EditorAiPanel({
  title,
  dek,
  body,
  sources,
  assets,
  articleId,
  eventSlug,
  slug,
}: {
  title: string;
  dek: string;
  body: string;
  sources: SourceLink[];
  assets: string[];
  articleId?: string;
  eventSlug?: string;
  slug?: string;
}) {
  const [tab, setTab] = useState<Tab>('editor');
  const [busy, setBusy] = useState<Tab | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorSuggestionResult | null>(null);
  const [claims, setClaims] = useState<ClaimAnalysisResult | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateResult | null>(null);
  const [summary, setSummary] = useState<ArticleSummaryResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const payload = {
    title,
    dek,
    body,
    sources,
    assets,
    ...(articleId ? { articleId } : {}),
    ...(slug ? { slug } : {}),
    ...(eventSlug ? { eventSlug } : {}),
  };

  const run = async (next: Tab) => {
    setTab(next);
    setBusy(next);
    setError(null);
    try {
      const endpoint =
        next === 'editor'
          ? '/api/ai/editor'
          : next === 'claims'
            ? '/api/ai/claims'
            : next === 'duplicates'
              ? '/api/ai/duplicates'
              : '/api/ai/summarise';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...payload, action: 'all' }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        suggestions?: EditorSuggestionResult;
        claims?: ClaimAnalysisResult;
        duplicates?: DuplicateResult;
        summary?: ArticleSummaryResult;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error ?? 'The review request failed.');
      if (next === 'editor' && result.suggestions) setEditor(result.suggestions);
      if (next === 'claims' && result.claims) setClaims(result.claims);
      if (next === 'duplicates' && result.duplicates) setDuplicates(result.duplicates);
      if (next === 'summary' && result.summary) setSummary(result.summary);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The review request failed.');
    } finally {
      setBusy(null);
    }
  };

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1_500);
    } catch {
      setError('The browser blocked clipboard access. Select the text to copy it manually.');
    }
  };

  const currentMode = editor?.mode ?? claims?.mode ?? duplicates?.mode ?? summary?.mode;
  const currentCaveat = editor?.caveat ?? claims?.caveat ?? summary?.caveat;

  return (
    <section className="border border-line">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2 className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
          <Sparkles size={11} className="text-signal" /> Editorial AI
        </h2>
        {currentMode && (
          <span
            className={`font-mono text-[7.5px] uppercase tracking-[0.1em] ${
              currentMode === 'ai' ? 'text-signal' : 'text-faint'
            }`}
          >
            {modeLabel(currentMode)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        {(
          [
            ['editor', 'Notes', PenLine],
            ['claims', 'Claims & risk', ShieldAlert],
            ['duplicates', 'Duplicates', FileSearch],
            ['summary', 'Summary', Sparkles],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => run(key)}
            disabled={busy !== null || body.trim().length < 80}
            className={`flex items-center justify-center gap-1.5 bg-ink px-2 py-2 font-mono text-[8px] uppercase tracking-[0.08em] transition-colors hover:bg-panel/50 disabled:opacity-40 ${
              tab === key ? 'text-signal' : 'text-muted'
            }`}
          >
            {busy === key ? <Loader2 size={10} className="animate-spin" /> : <Icon size={10} />}
            {label}
          </button>
        ))}
      </div>

      <div className="p-3">
        {body.trim().length < 80 ? (
          <p className="text-[10.5px] leading-relaxed text-faint">
            Add at least 80 characters of draft text to run an editorial review.
          </p>
        ) : error ? (
          <p role="alert" className="text-[10.5px] leading-relaxed text-down">
            {error}
          </p>
        ) : busy ? (
          <p className="flex items-center gap-1.5 text-[10.5px] text-muted">
            <Loader2 size={11} className="animate-spin" /> Reviewing the draft against the attached
            sources.
          </p>
        ) : tab === 'editor' && editor ? (
          <div className="space-y-3">
            {editor.headlineSuggestions.length > 0 && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  Headline proposals — nothing is applied automatically
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {editor.headlineSuggestions.map((headline) => (
                    <li key={headline} className="flex items-start gap-1.5">
                      <p className="flex-1 text-[11px] leading-snug text-paper-dim">{headline}</p>
                      <button
                        type="button"
                        onClick={() => copy(headline, headline)}
                        className="mt-0.5 text-faint hover:text-paper"
                        aria-label="Copy headline"
                      >
                        {copied === headline ? <Check size={10} className="text-up" /> : <Copy size={10} />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {editor.summary && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">Suggested summary</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted">{editor.summary}</p>
              </div>
            )}
            {editor.notes.length > 0 && (
              <ul className="space-y-1">
                {editor.notes.slice(0, 5).map((note) => (
                  <li key={note} className="text-[10.5px] leading-snug text-muted">
                    · {note}
                  </li>
                ))}
              </ul>
            )}
            {editor.unsupportedClaims.length > 0 && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                  Claims needing support
                </p>
                {editor.unsupportedClaims.slice(0, 5).map((claim) => (
                  <p key={claim} className="mt-1 border-l border-signal/40 pl-2 text-[10px] leading-snug text-muted">
                    {claim}
                  </p>
                ))}
              </div>
            )}
            {editor.repetitions.length > 0 && (
              <p className="text-[10px] leading-snug text-faint">
                Repeated phrases: {editor.repetitions.map((entry) => `“${entry.phrase}” ×${entry.count}`).join(', ')}
              </p>
            )}
            {editor.editorialQuestions.length > 0 && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  Questions for the editor
                </p>
                <ul className="mt-1 space-y-1">
                  {editor.editorialQuestions.map((question) => (
                    <li key={question} className="text-[10px] leading-snug text-muted">
                      · {question}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-wrap gap-1">
              {editor.tags.slice(0, 8).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => copy(tag, `tag-${tag}`)}
                  className="inline-flex items-center gap-1 rounded-xs border border-line px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em] text-faint hover:border-line-strong hover:text-paper"
                >
                  {tag}
                  {copied === `tag-${tag}` ? <Check size={8} className="text-up" /> : <Copy size={8} />}
                </button>
              ))}
            </div>
            {editor.eventSlug && (
              <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                Possible related event: {editor.eventSlug}
              </p>
            )}
          </div>
        ) : tab === 'claims' && claims ? (
          <div className="space-y-3">
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Claims ({claims.claims.length})
              </p>
              <ul className="mt-1.5 space-y-2">
                {claims.claims.length === 0 && (
                  <li className="text-[10.5px] text-muted">No checkable claim was detected.</li>
                )}
                {claims.claims.map((claim) => (
                  <li key={claim.id} className="border-b border-line/60 pb-2 last:border-0 last:pb-0">
                    <p className="text-[10.5px] leading-snug text-paper-dim">{claim.text}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <span className="font-mono text-[7px] uppercase tracking-[0.08em] text-faint">
                        {claim.kind}
                      </span>
                      <span
                        className={`rounded-full border px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.06em] ${
                          assessmentTone[claim.assessment] ?? 'border-line text-muted'
                        }`}
                      >
                        {claim.assessment.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono text-[7px] uppercase tracking-[0.06em] text-faint">
                        {claim.supportingSourceIds.length} supporting ·{' '}
                        {claim.contradictingSourceIds.length} disputing
                      </span>
                    </div>
                    {claim.editorialQuestion && (
                      <p className="mt-0.5 text-[9.5px] leading-snug text-faint">{claim.editorialQuestion}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Risk indicators ({claims.risk.indicators.length})
              </p>
              {claims.risk.indicators.length === 0 ? (
                <p className="mt-1 text-[10px] leading-snug text-muted">{claims.risk.summary}</p>
              ) : (
                <ul className="mt-1 space-y-1.5">
                  {claims.risk.indicators.map((indicator) => (
                    <li key={indicator.code}>
                      <p
                        className={`inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.06em] ${
                          severityTone[indicator.severity] ?? 'text-muted'
                        }`}
                      >
                        <AlertTriangle size={9} /> {indicator.label}
                      </p>
                      <p className="text-[9.5px] leading-snug text-faint">{indicator.explanation}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-[9px] leading-snug text-faint">{claims.risk.caveat}</p>
          </div>
        ) : tab === 'duplicates' && duplicates ? (
          <div className="space-y-2">
            <p className="text-[10px] leading-snug text-muted">
              {duplicates.matches.length === 0
                ? `No similar record was found across ${duplicates.candidateCount} checked drafts and published stories.`
                : `${duplicates.matches.length} similar record${duplicates.matches.length === 1 ? '' : 's'} across ${duplicates.candidateCount} checked. This is a signal, never a rejection.`}
            </p>
            {duplicates.matches.map((match) => (
              <div key={match.id} className="border border-line/70 p-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[10.5px] font-medium leading-snug text-paper-dim">{match.title}</p>
                  <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.06em] text-signal">
                    {Math.round(match.score * 100)}%
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[7.5px] uppercase tracking-[0.08em] text-faint">
                  {duplicateLabels[match.classification] ?? match.classification}
                  {match.ownDraft ? ' · your draft' : ''}
                </p>
                <ul className="mt-1 space-y-0.5">
                  {match.reasons.map((reason) => (
                    <li key={reason} className="text-[9.5px] leading-snug text-muted">
                      · {reason}
                    </li>
                  ))}
                </ul>
                <Link
                  href={match.url}
                  className="mt-1 inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-signal hover:text-paper"
                >
                  Open record <ArrowUpRight size={9} />
                </Link>
              </div>
            ))}
            <p className="text-[9px] leading-snug text-faint">{duplicates.caveat}</p>
          </div>
        ) : tab === 'summary' && summary ? (
          <div className="space-y-2.5">
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">Short</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-paper-dim">{summary.short}</p>
            </div>
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">Detailed</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">{summary.detailed}</p>
            </div>
            {summary.keyTakeaways.length > 0 && (
              <ul className="space-y-1">
                {summary.keyTakeaways.slice(0, 5).map((takeaway) => (
                  <li key={takeaway} className="text-[10px] leading-snug text-muted">
                    · {takeaway}
                  </li>
                ))}
              </ul>
            )}
            {summary.importantDates.length > 0 && (
              <p className="text-[9.5px] leading-snug text-faint">
                Dates: {summary.importantDates.map((entry) => entry.date).join(' · ')}
              </p>
            )}
            {summary.assets.length > 0 && (
              <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                Assets: {summary.assets.join(', ')}
              </p>
            )}
            <p className="text-[9.5px] leading-snug text-muted">{summary.marketRelevance}</p>
            {articleId && (
              <Link
                href={`/studio/preview/${articleId}`}
                className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-signal hover:text-paper"
              >
                Original draft <ArrowUpRight size={9} />
              </Link>
            )}
          </div>
        ) : (
          <p className="text-[10.5px] leading-relaxed text-faint">
            Run a review to see editorial notes, claim support, duplicate signals or a summary.
            Proposals never rewrite the saved article and never change verification.
          </p>
        )}
      </div>

      {currentCaveat && !busy && (
        <p className="border-t border-line px-3 py-2 text-[8.5px] leading-snug text-faint">
          {currentCaveat}
        </p>
      )}
    </section>
  );
}
