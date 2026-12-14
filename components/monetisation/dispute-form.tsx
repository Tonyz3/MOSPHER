'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { disputeKindLabels } from '@/lib/monetisation/config';
import type { DisputeKind } from '@/lib/monetisation/types';

const kinds = Object.entries(disputeKindLabels) as [DisputeKind, string][];

export function DisputeForm({ paymentIntentId }: { paymentIntentId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<DisputeKind>('other');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/monetisation/disputes', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paymentIntentId, kind, note }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not open the dispute.');
      setMessage('Dispute recorded. A manual review does not alter the on-chain payment.');
      setNote('');
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open the dispute.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper"
        >
          Report an issue
        </button>
        {message && <p className="mt-1 max-w-[200px] text-[9px] leading-snug text-up">{message}</p>}
      </div>
    );
  }

  return (
    <div className="w-[220px] border border-line bg-ink p-2">
      <select
        value={kind}
        onChange={(event) => setKind(event.target.value as DisputeKind)}
        className="h-7 w-full rounded-xs border border-line bg-ink px-1 text-[10px] text-paper"
      >
        {kinds.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={3}
        placeholder="What happened?"
        className="mt-1 w-full rounded-xs border border-line bg-ink px-1.5 py-1 text-[10px] text-paper"
      />
      <div className="mt-1 flex gap-1.5">
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="btn btn-signal h-7 flex-1 text-[9px] disabled:opacity-40"
        >
          {busy ? 'Sending…' : 'Submit'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper"
        >
          Close
        </button>
      </div>
      {error && <p className="mt-1 text-[9px] leading-snug text-down">{error}</p>}
    </div>
  );
}
