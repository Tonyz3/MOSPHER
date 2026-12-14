'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Coins, Rocket } from 'lucide-react';
import type { DbcStatus } from '@/lib/solana/dbc';
import { launchReadiness } from '@/lib/solana/launch-readiness';

/**
 * Editor-side entry point for the optional Meteora launch workspace.
 *
 * This is deliberately a link and a status summary, not a second launch form.
 * The real form, fee terms and claim history live at /studio/tokens. If the
 * status call fails, the panel still links to the workspace and never claims
 * that launching is enabled.
 */
export function TokenLaunchEntry() {
  const [status, setStatus] = useState<DbcStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/solana/dbc/status', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const payload = (await response.json()) as DbcStatus & { error?: string };
        if (!response.ok) throw new Error(payload.error ?? 'Launch readiness is unavailable.');
        setStatus(payload);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught instanceof Error ? caught.message : 'Launch readiness is unavailable.');
      });
    return () => controller.abort();
  }, []);

  const readiness = launchReadiness(status);
  const pending = !status && !error;

  return (
    <section className="border border-line">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
          <Rocket size={11} className="text-signal" /> Meteora token launch
        </h2>
        <span
          className={`font-mono text-[8px] uppercase tracking-[0.1em] ${
            readiness.state === 'launch-enabled'
              ? 'text-up'
              : readiness.state === 'configuration-ready'
                ? 'text-signal'
                : 'text-faint'
          }`}
        >
          {pending ? 'Checking…' : readiness.label}
        </span>
      </div>
      <div className="space-y-2 px-4 py-3">
        {pending ? (
          <p className="text-[10px] leading-relaxed text-faint">Checking launch readiness…</p>
        ) : (
          <>
            <p className="text-[10.5px] leading-relaxed text-paper-dim">{readiness.headline}</p>
            <p className="text-[9.5px] leading-relaxed text-faint">{readiness.detail}</p>
          </>
        )}
        {error && <p className="text-[9.5px] leading-relaxed text-down">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/studio/tokens"
            className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal hover:text-paper"
          >
            Open token workspace <ArrowUpRight size={9} />
          </Link>
          <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            <Coins size={9} /> Optional · publishing never requires a token
          </span>
        </div>
      </div>
    </section>
  );
}
