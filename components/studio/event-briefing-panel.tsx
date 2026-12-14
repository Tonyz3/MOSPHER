'use client';

import { useState } from 'react';
import { ArrowUpRight, Clock3, Loader2, Sparkles } from 'lucide-react';
import type { EventBriefingResult } from '@/lib/ai/types';
import { formatDateTime } from '@/lib/format';

export function EventBriefingPanel({ eventId }: { eventId: string }) {
  const [briefing, setBriefing] = useState<EventBriefingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/ai/events/${eventId}/briefing`, { method: 'POST' });
      const payload = (await response.json().catch(() => ({}))) as {
        briefing?: EventBriefingResult;
        error?: string;
      };
      if (!response.ok || !payload.briefing) {
        throw new Error(payload.error ?? 'The event briefing failed.');
      }
      setBriefing(payload.briefing);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The event briefing failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border border-line">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2 className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
          <Sparkles size={11} className="text-signal" /> Event briefing
        </h2>
        {briefing && (
          <span
            className={`font-mono text-[7.5px] uppercase tracking-[0.1em] ${
              briefing.mode === 'ai' ? 'text-signal' : 'text-faint'
            }`}
          >
            {briefing.mode === 'ai' ? 'AI-assisted' : 'Record digest'}
          </span>
        )}
      </div>
      <div className="p-3">
        {!briefing ? (
          <>
            <p className="text-[10.5px] leading-relaxed text-muted">
              Build a chronological briefing from the recorded timeline and linked reporting. It
              cannot add an event, change a date or alter verification.
            </p>
            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xs border border-line px-2 py-2 font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:border-line-strong hover:text-paper disabled:opacity-50"
            >
              {busy ? <Loader2 size={10} className="animate-spin" /> : <Clock3 size={10} />}
              {busy ? 'Reading the record' : 'Generate briefing'}
            </button>
          </>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Recorded chronology — unchanged
              </p>
              <ol className="mt-1.5 space-y-1.5">
                {briefing.chronology.map((entry) => (
                  <li key={`${entry.at}-${entry.title}`}>
                    <p className="font-mono text-[7.5px] uppercase tracking-[0.08em] text-faint">
                      {formatDateTime(entry.at)}
                    </p>
                    <p className="text-[10.5px] leading-snug text-paper-dim">{entry.title}</p>
                    {entry.note && (
                      <p className="text-[9.5px] leading-snug text-muted">{entry.note}</p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
            {briefing.developments.length > 0 && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">Developments</p>
                <ul className="mt-1 space-y-1">
                  {briefing.developments.map((item) => (
                    <li key={item} className="text-[10px] leading-snug text-muted">
                      · {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {briefing.conflicts.length > 0 && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                  Corrections and conflicts
                </p>
                <ul className="mt-1 space-y-1">
                  {briefing.conflicts.map((item) => (
                    <li key={item} className="text-[10px] leading-snug text-muted">
                      · {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {briefing.suggestedSources.length > 0 && (
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  Source gaps
                </p>
                <ul className="mt-1 space-y-1">
                  {briefing.suggestedSources.map((item) => (
                    <li key={item} className="text-[10px] leading-snug text-muted">
                      · {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {briefing.entities.length > 0 && (
              <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.08em] text-faint">
                Entities: {briefing.entities.slice(0, 8).join(' · ')}
              </p>
            )}
            {briefing.assets.length > 0 && (
              <p className="font-mono text-[8px] uppercase leading-relaxed tracking-[0.08em] text-faint">
                Assets: {briefing.assets.join(' · ')}
              </p>
            )}
            <p className="text-[8.5px] leading-snug text-faint">{briefing.caveat}</p>
            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.08em] text-signal hover:text-paper disabled:opacity-50"
            >
              {busy ? <Loader2 size={9} className="animate-spin" /> : <ArrowUpRight size={9} />}
              Refresh from the record
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-2 text-[10px] leading-snug text-down">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
