import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, ExternalLink, ShieldCheck } from 'lucide-react';
import { CheckoutPayment } from '@/components/monetisation/checkout-payment';
import { PageHeader } from '@/components/site/page-header';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { PublishingError } from '@/lib/publishing/errors';
import { formatDate } from '@/lib/format';
import {
  campaignStatusLabels,
  paymentPurposeLabels,
  placementLabels,
} from '@/lib/monetisation/config';
import { getCheckoutSummary } from '@/lib/solana/payments';
import type { CheckoutSummary, PaymentRecord } from '@/lib/monetisation/types';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Payment checkout',
  description: 'Server-verified SOL or USDC settlement for a MOSPHER paid service.',
  path: '/checkout',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const statusTone: Record<PaymentRecord['displayStatus'], string> = {
  Pending: 'border-line text-muted',
  Submitted: 'border-signal/40 bg-signal/5 text-signal',
  Confirming: 'border-signal/40 bg-signal/5 text-signal',
  Confirmed: 'border-up/40 bg-up/5 text-up',
  Failed: 'border-down/40 bg-down/5 text-down',
  Expired: 'border-line text-faint',
  'Under review': 'border-signal/40 bg-signal/5 text-signal',
};

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-6)}`;

const loadSummary = async (paymentId: string): Promise<CheckoutSummary> => {
  try {
    return await getCheckoutSummary(paymentId);
  } catch (error) {
    if (error instanceof PublishingError && error.code === 'NOT_FOUND') notFound();
    throw error;
  }
};

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/payments');

  const { paymentId } = await params;
  const summary = await loadSummary(paymentId);
  const { intent, payment, campaign } = summary;
  const purpose = paymentPurposeLabels[intent.purpose];
  const payAttemptable = ['Pending', 'Submitted', 'Confirming'].includes(summary.displayStatus);
  const expired = new Date(intent.expiresAt).getTime() < Date.now();

  return (
    <>
      <PageHeader
        eyebrow="Checkout"
        index="Settlement"
        title={purpose}
        description={
          <>
            {summary.publicationTitle}
            {campaign ? ` · ${placementLabels[campaign.placement]}` : ''}
          </>
        }
        aside={
          <div className="border border-line bg-panel/30 p-4 text-right">
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">Amount due</p>
            <p className="mt-1 font-display text-3xl leading-none text-paper">
              {intent.amount} <span className="text-signal">{intent.asset}</span>
            </p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {intent.cluster}
            </p>
          </div>
        }
      >
        <Link
          href="/studio/payments"
          className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint hover:text-paper"
        >
          <ArrowLeft size={11} /> Back to payments
        </Link>
      </PageHeader>

      <div className="shell grid grid-cols-1 gap-6 py-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:py-12">
        <div className="space-y-5">
          <section className="border border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                Payment request
              </h2>
              <span
                className={`rounded-full border px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.12em] ${statusTone[summary.displayStatus]}`}
              >
                {summary.displayStatus}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-2">
              {[
                ['Reference', intent.reference],
                ['Asset', intent.asset],
                ['Network', intent.cluster],
                ['Purpose', purpose],
                ['Treasury', intent.treasuryAddress],
                ['Payer wallet', intent.walletAddress],
                ['Created', formatDate(intent.createdAt)],
                ['Expires', formatDate(intent.expiresAt)],
                ...(campaign ? [['Campaign', campaignStatusLabels[campaign.status]]] : []),
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                    {label}
                  </dt>
                  <dd className="mt-0.5 break-all font-mono text-[10px] text-paper-dim">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-line px-4 py-3">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Memo</p>
              <p className="mt-1 break-all font-mono text-[9.5px] text-paper-dim">{intent.memo}</p>
            </div>
          </section>

          {payment ? (
            <section className="border border-up/40 bg-up/[0.04] p-5">
              <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-up">
                <ShieldCheck size={12} /> Confirmed on-chain by the server
              </p>
              <p className="mt-2 font-display text-3xl leading-none text-paper">
                {payment.amount} <span className="text-up">{payment.asset}</span>
              </p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                Payer {short(payment.payerAddress)} · verified{' '}
                {new Date(payment.verifiedAt).toLocaleString('en-GB')}
              </p>
              <a
                href={summary.explorerUrl ?? '#'}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-3 inline-flex items-center gap-1.5 break-all font-mono text-[9px] text-signal hover:text-paper"
              >
                {short(payment.signature)} <ExternalLink size={10} />
              </a>
            </section>
          ) : expired ? (
            <section className="border border-line bg-panel/25 p-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                This request has expired
              </p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                Nothing was charged. Return to{' '}
                <Link href="/studio/payments" className="text-signal hover:text-paper">
                  Payments
                </Link>{' '}
                to create a fresh request; the server never accepts an expired intent.
              </p>
            </section>
          ) : payAttemptable ? (
            <section className="border border-line p-4 sm:p-5">
              <CheckoutPayment
                intentId={intent.id}
                amount={intent.amount}
                asset={intent.asset}
                cluster={intent.cluster}
                purpose={purpose}
                linkedWallet={intent.walletAddress}
                expiresAt={intent.expiresAt}
                reference={intent.reference}
                treasuryAddress={intent.treasuryAddress}
              />
            </section>
          ) : (
            <section className="border border-signal/30 bg-signal/[0.05] p-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
                {summary.displayStatus}
              </p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                This payment cannot be settled from this page. Open a dispute or contact the desk
                from your payments dashboard. No browser action can rewrite its state.
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="border border-line bg-panel/20 p-4">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              How verification works
            </h2>
            <ol className="mt-3 space-y-2 text-[10.5px] leading-relaxed text-muted">
              <li>1. The server builds the exact payer, treasury, asset and amount.</li>
              <li>2. Your wallet signs and sends it; the signature is only a claim.</li>
              <li>3. The server re-reads the landed transaction from the RPC.</li>
              <li>4. Treasury delta, mint, payer, memo, signature and finality must all match.</li>
              <li>5. Only then is a receipt written. Editorial approval is still separate.</li>
            </ol>
          </section>

          <section className="border border-line p-4">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Limits</h2>
            <p className="mt-2 text-[10.5px] leading-relaxed text-faint">
              On-chain transfers are final. This system records payments and can track refunds, but
              it does not claim that a confirmed transfer is reversible and does not promise a
              refund unless one is explicitly recorded.
            </p>
          </section>

          <section className="border border-line p-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Service
            </p>
            <p className="mt-1 text-[12px] text-paper">{summary.service.name}</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
              {summary.service.description}
            </p>
            {campaign && (
              <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Editorial status is tracked separately from payment.
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
