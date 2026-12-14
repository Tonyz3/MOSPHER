'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { CopyButton } from '@/components/solana/copy-button';
import { WalletConnect } from '@/components/solana/wallet-connect';
import { useSolanaWallet } from '@/components/solana/wallet-provider';
import type { ArticleStatus } from '@/lib/publishing/types';
import { paymentPurposeLabels } from '@/lib/monetisation/config';
import type {
  PaymentAsset,
  PaymentIntentView,
  PublicSolanaConfig,
  VerifiedPayment,
} from '@/lib/solana/types';
import {
  clusterLabel,
  explorerAddressUrl,
  explorerTransactionUrl,
  shortenSignature,
} from '@/lib/solana/wallet-utils';

const statusLabel = (
  payment: VerifiedPayment | null,
  intent: PaymentIntentView | null,
  signature: string | null,
) => {
  if (payment) return 'Confirmed';
  if (signature) return 'Submitted';
  if (intent) return 'Awaiting wallet approval';
  return 'Not started';
};

export function PublicationFee({
  articleId,
  articleStatus,
  config,
}: {
  articleId?: string;
  articleStatus: ArticleStatus;
  config: PublicSolanaConfig;
}) {
  const router = useRouter();
  const { connected, sendTransaction } = useSolanaWallet();
  const [asset, setAsset] = useState<PaymentAsset>('SOL');
  const [payment, setPayment] = useState<VerifiedPayment | null>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [intent, setIntent] = useState<PaymentIntentView | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [loading, setLoading] = useState<'status' | 'create' | 'pay' | 'verify' | null>(
    articleId ? 'status' : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fee = config.fees.find((entry) => entry.asset === asset) ?? config.fees[0];
  const matches = Boolean(connected && walletAddress === connected.address);

  const loadStatus = useCallback(async () => {
    if (!articleId) return;
    setLoading('status');
    setError(null);
    try {
      const response = await fetch(
        `/api/solana/payments?articleId=${encodeURIComponent(articleId)}`,
      );
      const payload = (await response.json()) as {
        payment?: VerifiedPayment | null;
        walletAddress?: string | null;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? 'Could not read the payment state.');
      setPayment(payload.payment ?? null);
      setWalletAddress(payload.walletAddress ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not read the payment state.');
    } finally {
      setLoading(null);
    }
  }, [articleId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const create = async () => {
    if (!articleId) return;
    setLoading('create');
    setError(null);
    setNotice(null);
    setSignature(null);
    try {
      const response = await fetch('/api/solana/payments', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ articleId, asset }),
      });
      const payload = (await response.json()) as {
        intent?: PaymentIntentView;
        error?: string;
      };
      if (!response.ok || !payload.intent) {
        throw new Error(payload.error ?? 'Could not create a payment request.');
      }
      setIntent(payload.intent);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create a payment request.');
    } finally {
      setLoading(null);
    }
  };

  const verify = async (submitted: string) => {
    if (!intent) return;
    setLoading('verify');
    setError(null);
    try {
      const response = await fetch(`/api/solana/payments/${intent.id}/verify`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ signature: submitted }),
      });
      const payload = (await response.json()) as {
        payment?: VerifiedPayment;
        error?: string;
      };
      if (!response.ok || !payload.payment) {
        throw new Error(payload.error ?? 'The server could not verify the payment.');
      }
      setPayment(payload.payment);
      setIntent(null);
      setSignature(null);
      setNotice(
        `Payment verified on-chain. ${payload.payment.amount} ${payload.payment.asset} recorded against this draft.`,
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The payment was not verified.');
    } finally {
      setLoading(null);
    }
  };

  const pay = async () => {
    if (!intent) return;
    setLoading('pay');
    setError(null);
    try {
      const submitted = await sendTransaction(intent.transaction);
      setSignature(submitted);
      await verify(submitted);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? `${caught.message} Nothing was recorded as paid.`
          : 'The wallet did not send the transaction.',
      );
    } finally {
      setLoading(null);
    }
  };

  if (!articleId) {
    return (
      <section className="border border-line">
        <div className="border-b border-line px-4 py-2.5">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
            Publication fee
          </h2>
        </div>
        <p className="p-3 text-[10px] leading-relaxed text-faint">
          Save the draft first. A payment intent is bound to the article and your verified wallet.
        </p>
      </section>
    );
  }

  return (
    <section className="border border-line">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
          Publication fee
        </h2>
        <span className="flex items-center gap-2 font-mono text-[8px] uppercase text-faint">
          <span
            className={
              payment ? 'text-up' : signature ? 'text-signal' : intent ? 'text-signal' : 'text-faint'
            }
          >
            {statusLabel(payment, intent, signature)}
          </span>
          · {clusterLabel(config.cluster)}
        </span>
      </div>

      <div className="space-y-3 p-3">
        {payment ? (
          <div className="border border-up/30 bg-up/[0.04] p-3">
            <p className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-up">
              <Check size={11} /> Server-verified payment
            </p>
            <p className="mt-1 font-display text-lg leading-none text-paper">
              {payment.amount} {payment.asset}
            </p>
            <dl className="mt-2 space-y-1 text-[9px]">
              <div className="flex justify-between gap-2">
                <dt className="text-faint">Purpose</dt>
                <dd className="text-paper-dim">{paymentPurposeLabels[payment.purpose]}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-faint">Network</dt>
                <dd className="font-mono text-paper-dim">{clusterLabel(payment.cluster)}</dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-faint">Recipient</dt>
                <dd className="min-w-0 break-all text-right font-mono text-[8px] text-paper-dim">
                  {config.treasuryAddress ?? 'Not configured'}
                </dd>
              </div>
            </dl>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <a
                href={explorerTransactionUrl(payment.signature, config.cluster)}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
              >
                {shortenSignature(payment.signature)} <ExternalLink size={9} />
              </a>
              <CopyButton value={payment.signature} label="Copy tx" />
            </div>
            <p className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
              Payer {payment.payerAddress.slice(0, 4)}…{payment.payerAddress.slice(-4)} ·{' '}
              {new Date(payment.verifiedAt).toLocaleString('en-GB')}
            </p>
          </div>
        ) : articleStatus !== 'draft' ? (
          <p className="text-[10px] leading-relaxed text-faint">
            This story is not a draft. Publication fees are collected before publication.
          </p>
        ) : !config.paymentsAvailable ? (
          <div className="border border-signal/30 bg-signal/[0.04] p-2.5">
            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
              Payments unavailable
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">
              {config.unavailableReason ??
                'The treasury or USDC mint is not configured on this environment.'}
            </p>
          </div>
        ) : !walletAddress ? (
          <p className="text-[10px] leading-relaxed text-muted">
            Link a wallet in <span className="text-paper">Studio → Profile</span> before paying. The
            server records a fee only from the verified wallet.
          </p>
        ) : (
          <>
            <WalletConnect cluster={config.cluster} expectedAddress={walletAddress} />

            <div className="grid grid-cols-2 gap-1.5">
              {config.fees.map((entry) => {
                const unavailable = entry.asset === 'USDC' && !config.usdcConfigured;
                return (
                  <button
                    key={entry.asset}
                    type="button"
                    disabled={unavailable}
                    aria-pressed={asset === entry.asset}
                    onClick={() => {
                      if (unavailable) return;
                      setAsset(entry.asset);
                      setIntent(null);
                      setSignature(null);
                      setError(null);
                    }}
                    className={`rounded-xs border px-2 py-1.5 text-left transition-colors ${
                      asset === entry.asset
                        ? 'border-signal/60 bg-signal/10'
                        : 'border-line hover:border-line-strong'
                    } ${unavailable ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span className="block font-mono text-[9px] uppercase tracking-[0.1em] text-paper">
                      {entry.amount} {entry.asset}
                    </span>
                    <span className="font-mono text-[7.5px] uppercase tracking-[0.08em] text-faint">
                      {unavailable
                        ? 'Mint not configured'
                        : entry.asset === 'SOL'
                          ? 'Native transfer'
                          : 'SPL transferChecked'}
                    </span>
                  </button>
                );
              })}
            </div>

            {!intent && (
              <button
                type="button"
                onClick={create}
                disabled={loading !== null || !matches}
                className="btn btn-signal h-8 w-full text-[10px] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading === 'create' ? 'Building request…' : `Request ${fee.amount} ${fee.asset} payment`}
              </button>
            )}

            {intent && (
              <div className="border border-signal/30 bg-signal/[0.04] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                    Unsigned request ready
                  </p>
                  <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {clusterLabel(intent.cluster)}
                  </span>
                </div>
                <dl className="mt-1.5 space-y-1 text-[9.5px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-faint">Purpose</dt>
                    <dd className="text-paper">{paymentPurposeLabels[intent.purpose]}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-faint">Amount</dt>
                    <dd className="text-paper">
                      {intent.amount} {intent.asset}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-faint">Recipient</dt>
                    <dd className="min-w-0 break-all text-right font-mono text-[8px] text-paper-dim">
                      {intent.treasuryAddress}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-faint">Expires</dt>
                    <dd className="font-mono text-paper-dim">
                      {new Date(intent.expiresAt).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </dd>
                  </div>
                </dl>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <a
                    href={explorerAddressUrl(intent.treasuryAddress, config.cluster)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
                  >
                    View recipient <ExternalLink size={9} />
                  </a>
                  <CopyButton value={intent.treasuryAddress} label="Copy recipient" />
                </div>
                <button
                  type="button"
                  onClick={pay}
                  disabled={loading !== null || !matches}
                  className="btn btn-signal mt-2 h-8 w-full text-[10px] disabled:opacity-40"
                >
                  {loading === 'pay' || loading === 'verify'
                    ? 'Waiting for confirmation…'
                    : `Pay ${intent.amount} ${intent.asset} with wallet`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIntent(null);
                    setSignature(null);
                  }}
                  className="mt-1 w-full font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper"
                >
                  Cancel request
                </button>
              </div>
            )}

            {signature && (
              <div className="border border-line p-2.5">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Signature submitted, not yet recorded
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <a
                    href={explorerTransactionUrl(signature, config.cluster)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-w-0 items-center gap-1 break-all font-mono text-[8px] text-paper-dim hover:text-signal"
                  >
                    {shortenSignature(signature)} <ExternalLink size={9} />
                  </a>
                  <CopyButton value={signature} label="Copy tx" />
                </div>
                <button
                  type="button"
                  onClick={() => verify(signature)}
                  disabled={loading !== null}
                  className="btn btn-outline mt-2 h-8 w-full text-[9.5px] disabled:opacity-40"
                >
                  {loading === 'verify' ? 'Verifying on-chain…' : 'Retry server verification'}
                </button>
                <p className="mt-1 text-[9px] leading-relaxed text-faint">
                  Nothing is marked paid until the server re-reads the transaction and checks the
                  treasury, amount, payer and memo.
                </p>
              </div>
            )}

            <p className="flex items-start gap-1.5 text-[9px] leading-relaxed text-faint">
              <ShieldCheck size={11} className="mt-0.5 shrink-0 text-signal" />
              {config.feeRequired
                ? 'A server-verified payment is required before Publish will succeed in this environment.'
                : 'Fee enforcement is off in this environment. You can test the full verification flow; publishing does not require payment here.'}
            </p>
          </>
        )}

        {error && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10px] leading-relaxed text-down">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="border-l-2 border-up/60 bg-up/5 px-2.5 py-2 text-[10px] text-up">
            {notice}
          </p>
        )}
      </div>
    </section>
  );
}
