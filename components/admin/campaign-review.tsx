'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CampaignStatus } from '@/lib/monetisation/types';

export function CampaignReview({
  campaignId,
  status,
}: {
  campaignId: string;
  status: CampaignStatus;
}) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (action: 'approve' | 'reject' | 'suspend') => {
    setBusy(action);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/monetisation/campaigns/${encodeURIComponent(campaignId)}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action, note }),
        },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not update the campaign.');
      setNote('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the campaign.');
    } finally {
      setBusy(null);
    }
  };

  const reviewable = status === 'under_review' || status === 'payment_confirmed';
  if (!reviewable && status !== 'active') return null;

  return (
    <div className="w-[210px] space-y-1">
      {reviewable && (
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder={status === 'under_review' ? 'Decision note' : 'Approval note'}
          className="w-full rounded-xs border border-line bg-ink px-1.5 py-1 text-[9.5px] text-paper"
        />
      )}
      <div className="flex flex-wrap gap-1.5">
        {reviewable && (
          <button
            type="button"
            onClick={() => act('approve')}
            disabled={busy !== null}
            className="rounded-xs border border-up/40 bg-up/5 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-up disabled:opacity-40"
          >
            {busy === 'approve' ? 'Approving…' : 'Approve'}
          </button>
        )}
        {reviewable && (
          <button
            type="button"
            onClick={() => act('reject')}
            disabled={busy !== null}
            className="rounded-xs border border-down/40 bg-down/5 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-down disabled:opacity-40"
          >
            {busy === 'reject' ? 'Rejecting…' : 'Reject'}
          </button>
        )}
        {status === 'active' && (
          <button
            type="button"
            onClick={() => act('suspend')}
            disabled={busy !== null}
            className="rounded-xs border border-down/40 bg-down/5 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-down disabled:opacity-40"
          >
            {busy === 'suspend' ? 'Suspending…' : 'Suspend placement'}
          </button>
        )}
      </div>
      {status === 'active' && (
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder="Suspension reason"
          className="w-full rounded-xs border border-line bg-ink px-1.5 py-1 text-[9.5px] text-paper"
        />
      )}
      {error && <p className="text-[9px] leading-snug text-down">{error}</p>}
    </div>
  );
}
