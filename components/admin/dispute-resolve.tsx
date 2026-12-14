'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DisputeStatus, RefundStatus } from '@/lib/monetisation/types';

const decisions: { value: DisputeStatus; label: string }[] = [
  { value: 'under_review', label: 'Under review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

const refunds: RefundStatus[] = ['none', 'requested', 'approved', 'sent', 'declined'];

export function DisputeResolve({ disputeId }: { disputeId: string }) {
  const router = useRouter();
  const [decision, setDecision] = useState<DisputeStatus>('under_review');
  const [refundStatus, setRefundStatus] = useState<RefundStatus>('none');
  const [resolution, setResolution] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/monetisation/disputes/${encodeURIComponent(disputeId)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ decision, resolution, refundStatus }),
        },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not update the dispute.');
      setResolution('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the dispute.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-[220px] space-y-1">
      <div className="flex gap-1.5">
        <select
          value={decision}
          onChange={(event) => setDecision(event.target.value as DisputeStatus)}
          className="h-7 flex-1 rounded-xs border border-line bg-ink px-1 text-[9.5px] text-paper"
        >
          {decisions.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </select>
        <select
          value={refundStatus}
          onChange={(event) => setRefundStatus(event.target.value as RefundStatus)}
          className="h-7 flex-1 rounded-xs border border-line bg-ink px-1 text-[9.5px] text-paper"
        >
          {refunds.map((entry) => (
            <option key={entry} value={entry}>
              Refund: {entry}
            </option>
          ))}
        </select>
      </div>
      <textarea
        value={resolution}
        onChange={(event) => setResolution(event.target.value)}
        rows={2}
        placeholder="Resolution note"
        className="w-full rounded-xs border border-line bg-ink px-1.5 py-1 text-[9.5px] text-paper"
      />
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:text-paper disabled:opacity-40"
      >
        {busy ? 'Recording…' : 'Record decision'}
      </button>
      {error && <p className="text-[9px] leading-snug text-down">{error}</p>}
    </div>
  );
}
