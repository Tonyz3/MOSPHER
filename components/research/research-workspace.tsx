'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  Loader2,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { researchDepths, type ResearchDepth, type ResearchFindingKind, type ResearchSession } from '@/lib/ai/types';
import { formatDateTime } from '@/lib/format';

type PublicStatus = {
  configured: boolean;
  provider: string;
  model: string;
  dailyRequests: number;
  hourlyRequests: number;
  maxResearchSources: number;
  pricingConfigured: boolean;
  configurationError?: string;
};

type Usage = {
  counts: { lastDay: number; lastHour: number };
  hourlyLimit: number;
  dailyLimit: number;
};

const findingMeta: Record<ResearchFindingKind, { label: string; tone: string; body: string }> = {
  confirmed: {
    label: 'Confirmed in a supplied source',
    tone: 'border-up/40 bg-up/5 text-up',
    body: 'The quoted passage appears in the cited source. This is not independent verification.',
  },
  source_claim: {
    label: 'Single-source claim',
    tone: 'border-signal/40 bg-signal/5 text-signal',
    body: 'One source reports this. It has not been independently corroborated.',
  },
  conflict: {
    label: 'Sources conflict',
    tone: 'border-down/40 bg-down/5 text-down',
    body: 'Supplied sources disagree. Check the primary record.',
  },
  unverified: {
    label: 'Unverified',
    tone: 'border-line-strong bg-panel/60 text-muted',
    body: 'The supplied record does not establish this statement.',
  },
  missing: {
    label: 'Missing information',
    tone: 'border-line-strong bg-panel/60 text-muted',
    body: 'The record does not contain what is needed to answer this part.',
  },
  interpretation: {
    label: 'AI interpretation',
    tone: 'border-signal/30 bg-signal-soft/40 text-paper-dim',
    body: 'A reading of the supplied record, not a reported fact.',
  },
};

const depthLabels: Record<ResearchDepth, string> = {
  brief: 'Brief',
  standard: 'Standard',
  deep: 'Deep',
};

const money = (value: number) =>
  new Intl.NumberFormat('en-US', {
    maximumFractionDigits: value < 1 ? 6 : 2,
  }).format(value);

export function ResearchWorkspace({
  initialSession,
  status,
  usage,
}: {
  initialSession: ResearchSession | null;
  status: PublicStatus;
  usage: Usage;
}) {
  const [question, setQuestion] = useState('');
  const [topic, setTopic] = useState('');
  const [asset, setAsset] = useState('');
  const [depth, setDepth] = useState<ResearchDepth>('standard');
  const [urls, setUrls] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<ResearchSession | null>(initialSession);
  const [selected, setSelected] = useState<Set<number>>(
    new Set(initialSession?.result.findings.map((_, index) => index) ?? []),
  );
  const [draft, setDraft] = useState<{ id: string; title: string } | null>(
    initialSession?.publicationId
      ? { id: initialSession.publicationId, title: initialSession.title }
      : null,
  );
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);

  const sourcesById = useMemo(
    () => new Map(session?.result.sources.map((source) => [source.id, source]) ?? []),
    [session],
  );
  const grouped = useMemo(() => {
    const order: ResearchFindingKind[] = [
      'confirmed',
      'source_claim',
      'conflict',
      'unverified',
      'missing',
      'interpretation',
    ];
    return order
      .map((kind) => ({
        kind,
        findings: (session?.result.findings ?? [])
          .map((finding, index) => ({ finding, index }))
          .filter((entry) => entry.finding.kind === kind),
      }))
      .filter((group) => group.findings.length > 0);
  }, [session]);

  const toggle = (index: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDraft(null);
    try {
      const response = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          question,
          topic,
          asset,
          depth,
          sourceUrls: urls
            .split(/\s+/)
            .map((value) => value.trim())
            .filter(Boolean),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        session?: ResearchSession;
        error?: string;
      };
      if (!response.ok || !payload.session) {
        throw new Error(payload.error ?? 'The research request failed.');
      }
      setSession(payload.session);
      setSelected(new Set(payload.session.result.findings.map((_, index) => index)));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The research request failed.');
    } finally {
      setBusy(false);
    }
  };

  const toggleSaved = async () => {
    if (!session) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/ai/research/${session.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ saved: !session.saved }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        session?: ResearchSession;
        error?: string;
      };
      if (!response.ok || !payload.session) throw new Error(payload.error ?? 'Could not update the session.');
      setSession(payload.session);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update the session.');
    } finally {
      setSaving(false);
    }
  };

  const createDraft = async () => {
    if (!session) return;
    setDrafting(true);
    setError(null);
    try {
      const response = await fetch(`/api/ai/research/${session.id}/draft`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ findingIndexes: [...selected] }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        article?: { id: string; title: string };
        error?: string;
      };
      if (!response.ok || !payload.article) throw new Error(payload.error ?? 'Could not create the draft.');
      setDraft(payload.article);
      setSession((current) => (current ? { ...current, publicationId: payload.article!.id } : current));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not create the draft.');
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
            AI-assisted research · Sources, claims and limits
          </p>
          <h1 className="mt-2 max-w-3xl font-display text-[clamp(2rem,3.4vw,2.8rem)] leading-[1.02] text-paper">
            Ask a question. Read the record. Keep the source trail.
          </h1>
          <p className="mt-3 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            MOSPHER reads only the sources you supply and matching published reporting. It separates
            cited facts, single-source claims, conflicts, missing information and interpretation. It
            never publishes, verifies or invents a source.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/research/library"
            className="inline-flex items-center gap-1.5 rounded-xs border border-line px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted hover:border-line-strong hover:text-paper"
          >
            <BookOpen size={11} /> Library
          </Link>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 rounded-xs border border-line px-2.5 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted hover:border-line-strong hover:text-paper"
          >
            Studio <ArrowUpRight size={11} />
          </Link>
        </div>
      </div>

      <div
        className={`mt-5 border px-3.5 py-3 text-[11px] leading-relaxed ${
          status.configured
            ? 'border-signal/25 bg-signal-soft/40 text-paper-dim'
            : 'border-line-strong bg-panel/70 text-muted'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {status.configured ? <Sparkles size={14} className="mt-0.5 text-signal" /> : <ShieldAlert size={14} className="mt-0.5 text-signal" />}
          <div className="min-w-0">
            <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-paper">
              {status.configured ? 'AI provider configured' : 'Deterministic source digest mode'}
            </p>
            <p className="mt-1">
              {status.configured
                ? `Provider ${status.provider}, model ${status.model}. AI output is validated against the supplied source ids and never changes verification.`
                : status.configurationError ??
                  'No AI provider is configured. Research still works as a source-grounded digest: it extracts claims from the supplied pages and never presents them as AI analysis.'}
            </p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
              {usage.counts.lastHour}/{usage.hourlyLimit} in the last hour · {usage.counts.lastDay}/
              {usage.dailyLimit} in the last 24 hours · max {status.maxResearchSources} supplied sources
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 border border-line bg-ink-raised/60">
        <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_220px]">
          <div>
            <label htmlFor="research-question" className="label">
              Research question
            </label>
            <textarea
              id="research-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              rows={3}
              required
              minLength={12}
              maxLength={1200}
              placeholder="What does the filed proposal change, and which sources disagree?"
              className="mt-2 w-full resize-y rounded-xs border border-line bg-ink px-3 py-2.5 text-[13px] leading-relaxed text-paper outline-none placeholder:text-faint/60 focus:border-paper"
            />
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <label htmlFor="research-topic" className="label">
                  Topic
                </label>
                <input
                  id="research-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  maxLength={160}
                  placeholder="Governance"
                  className="input mt-1.5 h-9 w-full"
                />
              </div>
              <div>
                <label htmlFor="research-asset" className="label">
                  Asset
                </label>
                <input
                  id="research-asset"
                  value={asset}
                  onChange={(event) => setAsset(event.target.value.toUpperCase())}
                  maxLength={12}
                  placeholder="SOL"
                  className="input mt-1.5 h-9 w-full font-mono"
                />
              </div>
              <div>
                <label htmlFor="research-depth" className="label">
                  Depth
                </label>
                <select
                  id="research-depth"
                  value={depth}
                  onChange={(event) => setDepth(event.target.value as ResearchDepth)}
                  className="input mt-1.5 h-9 w-full"
                >
                  {researchDepths.map((value) => (
                    <option key={value} value={value}>
                      {depthLabels[value]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div>
            <label htmlFor="research-urls" className="label">
              Source URLs
            </label>
            <textarea
              id="research-urls"
              value={urls}
              onChange={(event) => setUrls(event.target.value)}
              rows={6}
              placeholder={'https://\nhttps://'}
              className="mt-2 w-full resize-y rounded-xs border border-line bg-ink px-3 py-2.5 font-mono text-[11px] leading-relaxed text-paper outline-none placeholder:text-faint/60 focus:border-paper"
            />
            <p className="mt-1.5 text-[10px] leading-snug text-faint">
              One public http(s) URL per line. Private and local addresses are rejected. Pages are
              treated as untrusted data.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <p className="max-w-xl text-[10.5px] leading-snug text-faint">
            Research is saved to your private library only when you choose. Draft conversion uses
            the findings you select and carries their source links into the existing editor.
          </p>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xs bg-paper px-3 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-ink transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
            {busy ? 'Reading sources' : 'Run research'}
          </button>
        </div>
      </form>

      {error && (
        <p role="alert" className="mt-4 border border-down/40 bg-down/5 px-3 py-2 text-[11.5px] text-down">
          {error}
        </p>
      )}

      {session && (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
          <article className="min-w-0 border border-line bg-ink-raised/50">
            <header className="border-b border-line px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] ${
                    session.result.mode === 'ai'
                      ? 'border-signal/40 bg-signal/5 text-signal'
                      : 'border-line-strong bg-panel text-muted'
                  }`}
                >
                  {session.result.mode === 'ai' ? 'AI-assisted' : 'Source digest'}
                </span>
                {session.result.mode === 'ai' && (
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
                    {session.result.provider} · {session.result.model || 'model'}
                  </span>
                )}
                <span className="ml-auto font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {formatDateTime(session.result.generatedAt)}
                </span>
              </div>
              <h2 className="mt-2 font-display text-[clamp(1.4rem,2.2vw,1.9rem)] leading-tight text-paper">
                {session.title}
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">{session.result.overview}</p>
            </header>

            <div className="divide-y divide-line/70">
              {grouped.map((group) => (
                <section key={group.kind} className="px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] ${findingMeta[group.kind].tone}`}
                    >
                      {findingMeta[group.kind].label}
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      {group.findings.length}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10.5px] leading-snug text-faint">
                    {findingMeta[group.kind].body}
                  </p>
                  <ul className="mt-2 space-y-2.5">
                    {group.findings.map(({ finding, index }) => (
                      <li key={`${group.kind}-${index}`} className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggle(index)}
                          aria-pressed={selected.has(index)}
                          aria-label={selected.has(index) ? 'Remove finding from draft' : 'Include finding in draft'}
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-xs border ${
                            selected.has(index)
                              ? 'border-signal bg-signal text-ink'
                              : 'border-line-strong text-transparent'
                          }`}
                        >
                          <Check size={10} />
                        </button>
                        <div className="min-w-0">
                          <p className="text-[12px] leading-relaxed text-paper-dim">{finding.text}</p>
                          {finding.quote && (
                            <blockquote className="mt-1 border-l-2 border-signal/40 pl-2 text-[11px] italic leading-relaxed text-muted">
                              {finding.quote}
                            </blockquote>
                          )}
                          {finding.note && (
                            <p className="mt-1 text-[10.5px] leading-snug text-faint">{finding.note}</p>
                          )}
                          {finding.sourceIds.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {finding.sourceIds.map((id) => {
                                const source = sourcesById.get(id);
                                if (!source) return null;
                                return (
                                  <a
                                    key={id}
                                    href={source.url}
                                    target={source.url.startsWith('http') ? '_blank' : undefined}
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-xs border border-line px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.08em] text-faint hover:border-line-strong hover:text-paper"
                                  >
                                    {source.publisher}
                                    <ArrowUpRight size={8} />
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {session.result.findings.length === 0 && (
                <p className="px-4 py-5 text-[12px] leading-relaxed text-muted">
                  No finding could be grounded in the supplied record. Add a primary document or a
                  reputable report, then run the question again.
                </p>
              )}
            </div>

            <footer className="border-t border-line px-4 py-3">
              <p className="text-[10px] leading-relaxed text-faint">{session.result.caveat}</p>
            </footer>
          </article>

          <aside className="space-y-4">
            <section className="border border-line">
              <div className="border-b border-line px-3.5 py-2.5">
                <h2 className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-paper">
                  Session
                </h2>
              </div>
              <div className="space-y-2 p-3">
                <button
                  type="button"
                  onClick={toggleSaved}
                  disabled={saving}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xs border px-2.5 py-2 font-mono text-[8.5px] uppercase tracking-[0.1em] disabled:opacity-50 ${
                    session.saved
                      ? 'border-up/40 bg-up/5 text-up'
                      : 'border-line text-muted hover:border-line-strong hover:text-paper'
                  }`}
                >
                  <Save size={11} /> {session.saved ? 'Saved to library' : 'Save to library'}
                </button>
                <button
                  type="button"
                  onClick={createDraft}
                  disabled={drafting || selected.size === 0}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xs bg-paper px-2.5 py-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink disabled:opacity-50"
                >
                  {drafting ? <Loader2 size={11} className="animate-spin" /> : <FileText size={11} />}
                  {drafting ? 'Creating draft' : `Create draft (${selected.size})`}
                </button>
                {draft && (
                  <p className="text-[10.5px] leading-snug text-muted">
                    Draft created. It is unverified and private.{' '}
                    <Link href={`/studio/new?draft=${draft.id}`} className="text-signal hover:text-paper">
                      Open in editor ·
                    </Link>
                  </p>
                )}
                <p className="text-[10px] leading-snug text-faint">
                  Selecting a finding only includes it in a draft. Nothing is published
                  automatically, and verification stays a human decision.
                </p>
              </div>
            </section>

            {session.result.marketContext && (
              <section className="border border-line">
                <div className="border-b border-line px-3.5 py-2.5">
                  <h2 className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-paper">
                    Market context
                  </h2>
                </div>
                <div className="p-3">
                  <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                    {session.result.marketContext.source} · {session.result.marketContext.mode} ·{' '}
                    {session.result.marketContext.updatedAt
                      ? formatDateTime(session.result.marketContext.updatedAt)
                      : 'timestamp unavailable'}
                  </p>
                  {session.result.marketContext.assets.length > 0 ? (
                    <table className="mt-2 w-full text-left">
                      <thead>
                        <tr className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                          <th className="pb-1">Asset</th>
                          <th className="pb-1 text-right">Price</th>
                          <th className="pb-1 text-right">24h</th>
                        </tr>
                      </thead>
                      <tbody>
                        {session.result.marketContext.assets.map((entry) => (
                          <tr key={entry.symbol} className="border-t border-line/60">
                            <td className="py-1 font-mono text-[9px] text-paper">{entry.symbol}</td>
                            <td className="tnum py-1 text-right text-[10.5px] text-paper-dim">
                              ${money(entry.price)}
                            </td>
                            <td
                              className={`tnum py-1 text-right text-[10.5px] ${
                                entry.change24h >= 0 ? 'text-up' : 'text-down'
                              }`}
                            >
                              {entry.change24h >= 0 ? '+' : ''}
                              {entry.change24h.toFixed(2)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="mt-2 text-[10.5px] leading-snug text-muted">
                      {session.result.marketContext.notice ?? 'No live market figure is attached.'}
                    </p>
                  )}
                  <p className="mt-2 text-[9.5px] leading-snug text-faint">
                    {session.result.marketContext.caveat}
                  </p>
                </div>
              </section>
            )}

            <section className="border border-line">
              <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
                <h2 className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-paper">
                  Sources
                </h2>
                <span className="font-mono text-[8px] text-faint">{session.result.sources.length}</span>
              </div>
              <ul className="divide-y divide-line/70">
                {session.result.sources.map((source) => (
                  <li key={source.id} className="px-3.5 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[10.5px] font-medium leading-snug text-paper-dim">
                        {source.title}
                      </p>
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.08em] ${
                          source.state === 'unavailable'
                            ? 'border-down/40 text-down'
                            : source.state === 'fetched'
                              ? 'border-up/40 text-up'
                              : 'border-line-strong text-faint'
                        }`}
                      >
                        {source.state}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.06em] text-faint">
                      {source.publisher}
                      {source.publishedAt ? ` · ${formatDateTime(source.publishedAt)}` : ''}
                    </p>
                    {source.url && (
                      <a
                        href={source.url}
                        target={source.url.startsWith('http') ? '_blank' : undefined}
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 break-all font-mono text-[8.5px] text-signal hover:text-paper"
                      >
                        {source.url} <ArrowUpRight size={9} />
                      </a>
                    )}
                    {source.error && (
                      <p className="mt-1 text-[9.5px] leading-snug text-down">{source.error}</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {session.result.limitations.length > 0 && (
              <section className="border border-line">
                <div className="border-b border-line px-3.5 py-2.5">
                  <h2 className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-paper">
                    Limitations
                  </h2>
                </div>
                <ul className="space-y-2 p-3">
                  {session.result.limitations.map((limitation, index) => (
                    <li key={index} className="text-[10.5px] leading-snug text-muted">
                      {limitation}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
