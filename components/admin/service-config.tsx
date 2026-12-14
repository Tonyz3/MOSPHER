'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MonetisationService } from '@/lib/monetisation/types';

const amountFor = (service: MonetisationService, asset: 'SOL' | 'USDC') =>
  service.prices.find((entry) => entry.asset === asset)?.amount ?? '';

export function ServiceConfig({ service }: { service: MonetisationService }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(service.enabled);
  const [mandatory, setMandatory] = useState(service.mandatory);
  const [sol, setSol] = useState(amountFor(service, 'SOL'));
  const [usdc, setUsdc] = useState(amountFor(service, 'USDC'));
  const [duration, setDuration] = useState(String(service.durationDays ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const prices = [
        ...(sol.trim() ? [{ asset: 'SOL' as const, amount: sol.trim() }] : []),
        ...(usdc.trim() ? [{ asset: 'USDC' as const, amount: usdc.trim() }] : []),
      ];
      const response = await fetch(
        `/api/admin/monetisation/services/${encodeURIComponent(service.key)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: service.name,
            description: service.description,
            enabled,
            mandatory,
            prices,
            publicationTypes: service.publicationTypes,
            ...(service.placement ? { placement: service.placement } : {}),
            ...(service.durationDays ? { durationDays: Number(duration) } : {}),
          }),
        },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not save the service.');
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the service.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border border-line p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-paper">{service.name}</p>
          <p className="mt-0.5 font-mono text-[8px] text-faint">{service.key}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1 text-[10px] text-muted">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              className="h-3 w-3 accent-[#1d3fbf]"
            />
            Enabled
          </label>
          <label className="flex items-center gap-1 text-[10px] text-muted">
            <input
              type="checkbox"
              checked={mandatory}
              onChange={(event) => setMandatory(event.target.checked)}
              disabled={service.key !== 'publication_fee'}
              className="h-3 w-3 accent-[#1d3fbf] disabled:opacity-40"
            />
            Mandatory
          </label>
        </div>
      </div>

      <p className="mt-1 text-[10px] leading-relaxed text-faint">{service.description}</p>

      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">SOL</span>
          <input
            value={sol}
            onChange={(event) => setSol(event.target.value)}
            inputMode="decimal"
            className="mt-0.5 h-7 w-24 rounded-xs border border-line bg-ink px-1.5 font-mono text-[10px] text-paper"
          />
        </label>
        <label className="block">
          <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">USDC</span>
          <input
            value={usdc}
            onChange={(event) => setUsdc(event.target.value)}
            inputMode="decimal"
            className="mt-0.5 h-7 w-24 rounded-xs border border-line bg-ink px-1.5 font-mono text-[10px] text-paper"
          />
        </label>
        {service.placement && (
          <label className="block">
            <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">Days</span>
            <input
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              inputMode="numeric"
              className="mt-0.5 h-7 w-16 rounded-xs border border-line bg-ink px-1.5 font-mono text-[10px] text-paper"
            />
          </label>
        )}
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="btn btn-outline h-7 px-2.5 text-[9px] disabled:opacity-40"
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
        {saved && <span className="font-mono text-[8px] uppercase text-up">Saved</span>}
      </div>
      {error && <p className="mt-1 text-[9px] leading-snug text-down">{error}</p>}
    </div>
  );
}
