'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { CopyButton } from '@/components/solana/copy-button';
import { WalletConnect } from '@/components/solana/wallet-connect';
import { useSolanaWallet } from '@/components/solana/wallet-provider';
import type { PaymentAsset, PaymentIntentView, SolanaCluster } from '@/lib/solana/types';
import {
  clusterLabel,
  explorerAddressUrl,
  explorerTransactionUrl,
  shortenAddress,
} from '@/lib/solana/wallet-utils';

type Phase = 'idle' | 'requesting' | 'signing' | 'verifying' | 'confirmed';

const phaseLabel: Record<Phase, string> = {
  idle: 'Ready',
  requesting: 'Building request',
  signing: 'Awaiting wallet approval',
  verifying: 'Verifying on-chain',
  confirmed: 'Confirmed',
};

export function CheckoutPayment({
  intentId,
  amount,
  asset,
  cluster,
  purpose,
  linkedWallet,
  expiresAt,
  reference,
  treasuryAddress,
}: {
  intentId: string;
  amount: string;
  asset: PaymentAsset;
  cluster: SolanaCluster;
  purpose: string;
  linkedWallet: string;
  expiresAt: string;
  reference: string;
  treasuryAddress: string;
}) {
  const router = useRouter();
  const { connected, sendTransaction } = useSolanaWallet();
  const [intent, setIntent] = useState<PaymentIntentView | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);

  const matches = connected?.address === linkedWallet;
  const busy = phase === 'requesting' || phase === 'signing' || phase === 'verifying';
  const status = phase === 'idle' ? (signature ? 'Submitted' : 'Ready') : phaseLabel[phase];

  const request = async () => {
    setPhase('requesting');
    setError(null);
    try {
      const response = await fetch(`/api/solana/payments/${encodeURIComponent(intentId)}`);
      const payload = (await response.json()) as { intent?: PaymentIntentView; error?: string };
      if (!response.ok || !payload.intent) {
        throw new Error(payload.error ?? 'The server could not build this payment request.');
      }
      setIntent(payload.intent);
      setPhase('idle');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not build the payment request.');
      setPhase('idle');
    }
  };

  const verify = async (submitted: string) => {
    setPhase('verifying');
    setError(null);
    try {
      const response = await fetch(`/api/solana/payments/${encodeURIComponent(intentId)}/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ signature: submitted }),
      });
      const payload = (await response.json()) as { payment?: unknown; error?: string };
      if (!response.ok || !payload.payment) {
        throw new Error(payload.error ?? 'The server could not verify this transaction.');
      }
      setPhase('confirmed');
      setSignature(submitted);
      setIntent(null);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The server could not verify this transaction yet.',
      );
      setPhase('idle');
    }
  };

  const pay = async () => {
    if (!intent) return;
    setPhase('signing');
    setError(null);
    try {
      const submitted = await sendTransaction(intent.transaction);
      setSignature(submitted);
      await verify(submitted);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `${caught.message} Nothing has been marked paid.`
          : 'The wallet did not send the transaction.',
      );
      setPhase('idle');
    }
  };

  if (phase === 'confirmed' && signature) {
    return (
      <div className="border border-up/40 bg-up/[0.04] p-5">
        <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-up">
          <Check size={12} /> Confirmed by the server
        </p>
        <p className="mt-2 font-display text-2xl leading-none text-paper">
          {amount} {asset}
        </p>
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
          The landed transaction was re-read and matched to this intent. A wallet success message
          alone was not trusted.
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <a
            href={explorerTransactionUrl(signature, cluster)}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 font-mono text-[9px] text-signal hover:text-paper"
          >
            View transaction <ExternalLink size={10} />
          </a>
          <CopyButton value={signature} label="Copy tx" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-line bg-panel/25 px-3 py-2">
        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          Status
        </span>
        <span
          className={`font-mono text-[8px] uppercase tracking-[0.12em] ${
            status === 'Confirmed'
              ? 'text-up'
              : busy || signature
                ? 'text-signal'
                : 'text-paper-dim'
          }`}
        >
          {status}
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-2 border border-line bg-panel/20 p-3 text-[10px] sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Purpose</dt>
          <dd className="mt-0.5 text-paper">{purpose}</dd>
        </div>
        <div className="min-w-0">
          <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Amount</dt>
          <dd className="mt-0.5 text-paper">
            {amount} {asset}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Network</dt>
          <dd className="mt-0.5 font-mono text-paper-dim">{clusterLabel(cluster)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Expires</dt>
          <dd className="mt-0.5 font-mono text-paper-dim">
            {new Date(expiresAt).toLocaleString('en-GB')}
          </dd>
        </div>
        <div className="min-w-0 sm:col-span-2">
          <dt className="flex items-center justify-between gap-2 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            <span>Recipient</span>
            <CopyButton value={treasuryAddress} label="Copy recipient" />
          </dt>
          <dd className="mt-0.5 break-all font-mono text-[9px] text-paper-dim">{treasuryAddress}</dd>
          <a
            href={explorerAddressUrl(treasuryAddress, cluster)}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-1 inline-flex items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
          >
            View recipient <ExternalLink size={9} />
          </a>
        </div>
        <div className="min-w-0 sm:col-span-2">
          <dt className="flex items-center justify-between gap-2 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            <span>Reference</span>
            <CopyButton value={reference} label="Copy reference" />
          </dt>
          <dd className="mt-0.5 break-all font-mono text-[9px] text-paper-dim">{reference}</dd>
        </div>
      </dl>

      <WalletConnect cluster={cluster} expectedAddress={linkedWallet} />

      {!intent ? (
        <button
          type="button"
          onClick={request}
          disabled={busy || !matches}
          className="btn btn-signal h-10 w-full text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {phase === 'requesting'
            ? 'Building the exact request…'
            : `Build ${amount} ${asset} payment request`}
        </button>
      ) : (
        <div className="border border-signal/30 bg-signal/[0.04] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
              Server-built transaction ready
            </p>
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {clusterLabel(intent.cluster)}
            </span>
          </div>
          <dl className="mt-2 space-y-1.5 text-[10.5px]">
            <div className="flex justify-between gap-2">
              <dt className="text-faint">Amount</dt>
              <dd className="text-paper">
                {intent.amount} {intent.asset}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-faint">Network</dt>
              <dd className="font-mono text-paper-dim">{clusterLabel(intent.cluster)}</dd>
            </div>
            <div className="flex items-start justify-between gap-2">
              <dt className="text-faint">Recipient</dt>
              <dd className="min-w-0 break-all text-right font-mono text-[8.5px] text-paper-dim">
                {intent.treasuryAddress}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-faint">Expires</dt>
              <dd className="font-mono text-paper-dim">
                {new Date(intent.expiresAt).toLocaleString('en-GB')}
              </dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={pay}
            disabled={busy || !matches}
            className="btn btn-signal mt-3 h-10 w-full text-[11px] disabled:opacity-40"
          >
            {phase === 'signing'
              ? 'Waiting for your wallet…'
              : phase === 'verifying'
                ? 'Verifying the landed transaction…'
                : `Sign and send ${intent.amount} ${intent.asset}`}
          </button>
          <button
            type="button"
            onClick={() => setIntent(null)}
            disabled={busy}
            className="mt-1.5 w-full font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper disabled:opacity-40"
          >
            Discard this request
          </button>
        </div>
      )}

      {signature && phase !== 'confirmed' && (
        <div className="border border-line p-3">
          <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            Signature submitted, not yet recorded
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <a
              href={explorerTransactionUrl(signature, cluster)}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex min-w-0 items-center gap-1 break-all font-mono text-[9px] text-paper-dim hover:text-signal"
            >
              {shortenAddress(signature, 8, 8)} <ExternalLink size={9} />
            </a>
            <CopyButton value={signature} label="Copy tx" />
          </div>
          <button
            type="button"
            onClick={() => verify(signature)}
            disabled={busy}
            className="btn btn-outline mt-2 h-8 w-full text-[10px] disabled:opacity-40"
          >
            {phase === 'verifying' ? 'Checking on-chain…' : 'Retry server verification'}
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[10.5px] leading-relaxed text-down"
        >
          {error}
        </p>
      )}

      <p className="flex items-start gap-1.5 text-[9.5px] leading-relaxed text-faint">
        <ShieldCheck size={12} className="mt-0.5 shrink-0 text-signal" />
        Nothing is confirmed from a browser success message. The server re-reads the transaction and
        checks the treasury, exact amount, asset, payer, memo, signature and finality.
      </p>
    </div>
  );
}
