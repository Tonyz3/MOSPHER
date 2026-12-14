'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CampaignStatus } from '@/lib/monetisation/types';

export function CampaignActions({
  campaignId,
  status,
  paymentIntentId,
}: {
  campaignId: string;
  status: CampaignStatus;
  paymentIntentId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const act = async (action: 'submit' | 'cancel') => {
    setBusy(action);
    setError(null);
    try {
      const response = await fetch(
        `/api/monetisation/campaigns/${encodeURIComponent(campaignId)}/${action}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: action === 'cancel' ? JSON.stringify({ reason: '' }) : '{}',
        },
      );
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Could not ${action} this campaign.`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : `Could not ${action} this campaign.`);
    } finally {
      setBusy(null);
    }
  };

  const startPayment = async (asset: 'SOL' | 'USDC') => {
    setBusy(asset);
    setError(null);
    try {
      const response = await fetch(
        `/api/monetisation/campaigns/${encodeURIComponent(campaignId)}/payment`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ asset }),
        },
      );
      const payload = (await response.json()) as { intent?: { id: string }; error?: string };
      if (!response.ok || !payload.intent) {
        throw new Error(payload.error ?? 'Could not start the campaign payment.');
      }
      router.push(`/checkout/${payload.intent.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not start the campaign payment.');
      setBusy(null);
    }
  };

  return (
    <div className="space-y-1">
      {status === 'awaiting_payment' &&
        (paymentIntentId ? (
          <Link
            href={`/checkout/${paymentIntentId}`}
            className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:text-paper"
          >
            Pay now ↗
          </Link>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {(['SOL', 'USDC'] as const).map((asset) => (
              <button
                key={asset}
                type="button"
                onClick={() => startPayment(asset)}
                disabled={busy !== null}
                className="rounded-xs border border-line px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:border-line-strong hover:text-paper disabled:opacity-40"
              >
                {busy === asset ? 'Starting…' : `Pay ${asset}`}
              </button>
            ))}
          </div>
        ))}

      {status === 'payment_confirmed' && (
        <button
          type="button"
          onClick={() => act('submit')}
          disabled={busy !== null}
          className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:text-paper disabled:opacity-40"
        >
          {busy === 'submit' ? 'Submitting…' : 'Submit for review ↗'}
        </button>
      )}

      {['awaiting_payment', 'payment_confirmed', 'under_review'].includes(status) && (
        <button
          type="button"
          onClick={() => act('cancel')}
          disabled={busy !== null}
          className="block font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-down disabled:opacity-40"
        >
          {busy === 'cancel' ? 'Cancelling…' : 'Cancel'}
        </button>
      )}

      {error && <p className="max-w-[180px] text-[9px] leading-snug text-down">{error}</p>}
    </div>
  );
}
