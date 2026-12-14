'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Megaphone } from 'lucide-react';
import type { FeeSchedule, PaymentAsset } from '@/lib/solana/types';
import type { SponsoredPlacement } from '@/lib/monetisation/types';

export type PlacementOption = {
  placement: SponsoredPlacement;
  label: string;
  description: string;
  prices: FeeSchedule[];
  durationDays: number;
};

export function CampaignRequest({
  publications,
  placements,
}: {
  publications: { id: string; title: string; slug: string }[];
  placements: PlacementOption[];
}) {
  const router = useRouter();
  const [publicationId, setPublicationId] = useState(publications[0]?.id ?? '');
  const [placement, setPlacement] = useState<SponsoredPlacement | ''>(
    placements[0]?.placement ?? '',
  );
  const [asset, setAsset] = useState<PaymentAsset>('SOL');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const selected = placements.find((entry) => entry.placement === placement) ?? null;
  const price = selected?.prices.find((entry) => entry.asset === asset) ?? selected?.prices[0];

  const submit = async () => {
    if (!publicationId || !placement || !price) return;
    setBusy(true);
    setError(null);
    setWarning(null);
    try {
      const response = await fetch('/api/monetisation/campaigns', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publicationId, placement, asset: price.asset }),
      });
      const payload = (await response.json()) as {
        intent?: { id: string };
        warning?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? 'Could not request this placement.');
      if (payload.intent) {
        router.push(`/checkout/${payload.intent.id}`);
        return;
      }
      setWarning(
        payload.warning ??
          'The campaign was saved as awaiting payment. Retry the payment from the campaign list.',
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not request this placement.');
    } finally {
      setBusy(false);
    }
  };

  if (publications.length === 0) {
    return (
      <section className="border border-line p-5">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
          Paid placements
        </p>
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
          Publish a story first. Only published publications can carry a paid placement, and the
          label always remains visible.
        </p>
      </section>
    );
  }

  if (placements.length === 0) {
    return (
      <section className="border border-line p-5">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
          Paid placements
        </p>
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
          No placement services are enabled. An administrator must enable one in monetisation
          settings before anything can be requested.
        </p>
      </section>
    );
  }

  return (
    <section className="border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <Megaphone size={14} className="text-signal" />
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Request a paid placement
          </h2>
        </div>
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          Editorial approval is separate
        </span>
      </div>

      <div className="space-y-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Publication
            </span>
            <select
              value={publicationId}
              onChange={(event) => setPublicationId(event.target.value)}
              className="mt-1 h-9 w-full rounded-xs border border-line bg-ink px-2 text-[11px] text-paper"
            >
              {publications.map((publication) => (
                <option key={publication.id} value={publication.id}>
                  {publication.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Placement
            </span>
            <select
              value={placement}
              onChange={(event) => setPlacement(event.target.value as SponsoredPlacement)}
              className="mt-1 h-9 w-full rounded-xs border border-line bg-ink px-2 text-[11px] text-paper"
            >
              {placements.map((option) => (
                <option key={option.placement} value={option.placement}>
                  {option.label} · {option.durationDays} days
                </option>
              ))}
            </select>
          </label>
        </div>

        {selected && (
          <div className="border border-line bg-panel/25 p-3">
            <p className="text-[11px] leading-relaxed text-muted">{selected.description}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {selected.prices.map((entry) => (
                <button
                  key={entry.asset}
                  type="button"
                  onClick={() => setAsset(entry.asset)}
                  aria-pressed={entry.asset === asset}
                  className={`rounded-xs border px-2.5 py-1.5 text-left transition-colors ${
                    entry.asset === asset
                      ? 'border-signal/60 bg-signal/10'
                      : 'border-line hover:border-line-strong'
                  }`}
                >
                  <span className="block font-mono text-[10px] text-paper">
                    {entry.amount} {entry.asset}
                  </span>
                  <span className="font-mono text-[7.5px] uppercase tracking-[0.08em] text-faint">
                    {entry.asset === 'SOL' ? 'Native transfer' : 'SPL USDC'}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              Payment confirms money received. Approval and the SPONSORED label are decided
              editorially.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={busy || !price}
          className="btn btn-signal h-9 w-full text-[10.5px] disabled:opacity-40"
        >
          {busy
            ? 'Creating campaign and payment request…'
            : price
              ? `Continue to checkout · ${price.amount} ${price.asset}`
              : 'Choose a placement'}
        </button>

        {error && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10.5px] text-down">
            {error}
          </p>
        )}
        {warning && (
          <p role="status" className="border-l-2 border-signal/60 bg-signal/5 px-2.5 py-2 text-[10.5px] leading-relaxed text-signal">
            {warning}{' '}
            <a
              href="#campaigns"
              className="inline-flex items-center gap-0.5 underline decoration-signal/40 underline-offset-2"
            >
              View campaigns <ArrowUpRight size={10} />
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
