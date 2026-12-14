'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function PaymentReview({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mark = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/monetisation/payments/${encodeURIComponent(paymentId)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ note }),
        },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not mark the payment under review.');
      setNote('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the payment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-[190px] space-y-1">
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={2}
        placeholder="Review note (no on-chain change)"
        className="w-full rounded-xs border border-line bg-ink px-1.5 py-1 text-[9.5px] text-paper"
      />
      <button
        type="button"
        onClick={mark}
        disabled={busy}
        className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:text-paper disabled:opacity-40"
      >
        {busy ? 'Recording…' : 'Mark under review'}
      </button>
      {error && <p className="text-[9px] leading-snug text-down">{error}</p>}
    </div>
  );
}
