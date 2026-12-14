import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { CampaignReview } from '@/components/admin/campaign-review';
import { DisputeResolve } from '@/components/admin/dispute-resolve';
import { PaymentReview } from '@/components/admin/payment-review';
import { ServiceConfig } from '@/components/admin/service-config';
import { campaignStatusLabels, placementLabels } from '@/lib/monetisation/config';
import { getAdminMonetisationData } from '@/lib/monetisation/admin';
import { canAdministerMonetisation, getCurrentProfile } from '@/lib/publishing/auth';
import { formatDate } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';
import type { PaymentAsset } from '@/lib/solana/types';

export const metadata = buildMetadata({
  title: 'Monetisation administration',
  path: '/admin/monetisation',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const amountLabel = (amount: string, asset: PaymentAsset) =>
  `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: asset === 'SOL' ? 6 : 2,
  }).format(Number(amount))} ${asset}`;

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-6)}`;

export default async function AdminMonetisationPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/admin/monetisation');
  if (profile.role !== 'editor') redirect('/studio');

  if (!canAdministerMonetisation(profile)) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
          Restricted surface
        </p>
        <h1 className="mt-3 font-display text-3xl text-paper">Monetisation administration</h1>
        <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
          This account is an editor but is not on the monetisation administrator allowlist. Set
          <code className="mx-1 text-paper">MOSPHER_ADMIN_EMAILS</code>
          to authorise specific editor accounts. Nothing was changed.
        </p>
      </div>
    );
  }

  const { services, campaigns, payments, disputes, audit } = await getAdminMonetisationData();
  const pendingCampaigns = campaigns.filter((campaign) =>
    ['under_review', 'payment_confirmed'].includes(campaign.status),
  );
  const activeCampaigns = campaigns.filter((campaign) => campaign.status === 'active');
  const openDisputes = disputes.filter((dispute) =>
    ['open', 'under_review'].includes(dispute.status),
  );
  const confirmed = payments.filter((payment) => payment.displayStatus === 'Confirmed');

  const totals = [
    { label: 'Confirmed payments', value: String(confirmed.length), meta: 'Server-verified receipts' },
    { label: 'Awaiting decision', value: String(pendingCampaigns.length), meta: 'Paid or submitted' },
    { label: 'Active placements', value: String(activeCampaigns.length), meta: 'Inside paid window' },
    { label: 'Open disputes', value: String(openDisputes.length), meta: 'Manual review only' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            Restricted · Editors and administrators
          </p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            Money, labels and decisions, kept apart.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Payment verification is automated and evidence-based. Campaign approval is editorial.
            A manual review can record a decision, but it cannot fabricate an on-chain confirmation
            or reverse a transfer.
          </p>
        </div>
        <Link
          href="/studio/review"
          className="font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
        >
          Editorial queue ↗
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {totals.map((total) => (
          <div key={total.label} className="border border-line bg-panel/30 p-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{total.label}</p>
            <p className="tnum mt-3 font-display text-[1.9rem] leading-none text-paper">
              {total.value}
            </p>
            <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {total.meta}
            </p>
          </div>
        ))}
      </div>

      <section className="mt-6 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Service catalogue
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            Prices are not hardcoded in features
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 p-3 md:grid-cols-2">
          {services.map((service) => (
            <ServiceConfig key={service.key} service={service} />
          ))}
        </div>
      </section>

      <section className="mt-4 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Campaign decisions
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            Approval requires a verified receipt; payment never guarantees approval
          </span>
        </div>
        {campaigns.length === 0 ? (
          <p className="px-4 py-8 text-[11px] text-faint">No campaigns have been requested.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {['Publication', 'Placement', 'Creator', 'Status', 'Price', 'Decision'].map(
                    (heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="px-4 py-2 font-mono text-[8px] font-normal uppercase tracking-[0.14em] text-faint"
                      >
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <tr key={campaign.id} className="border-b border-line/70 last:border-0">
                    <td className="max-w-[230px] px-4 py-3">
                      <Link
                        href={`/news/${campaign.publicationSlug}`}
                        className="block truncate text-[11px] text-paper hover:text-signal"
                      >
                        {campaign.publicationTitle}
                      </Link>
                      <span className="font-mono text-[8px] text-faint">
                        {campaign.paymentIntentId
                          ? `Intent ${short(campaign.paymentIntentId)}`
                          : 'No intent'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[10.5px] text-paper-dim">
                      {placementLabels[campaign.placement]}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8.5px] text-faint">
                      {short(campaign.creatorId)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[9px] uppercase tracking-[0.1em] text-signal">
                      {campaignStatusLabels[campaign.status]}
                      {campaign.startAt && campaign.endAt && (
                        <span className="mt-0.5 block font-sans text-[8.5px] normal-case tracking-normal text-faint">
                          {formatDate(campaign.startAt)} → {formatDate(campaign.endAt)}
                        </span>
                      )}
                    </td>
                    <td className="tnum px-4 py-3 font-mono text-[10px] text-paper">
                      {amountLabel(campaign.priceAmount, campaign.priceAsset)}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <CampaignReview campaignId={campaign.id} status={campaign.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-4 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Payment inspection
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            Receipt writes only come from RPC verification
          </span>
        </div>
        {payments.length === 0 ? (
          <p className="px-4 py-8 text-[11px] text-faint">No payment intents recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {[
                    'Reference',
                    'Purpose',
                    'Amount',
                    'Status',
                    'Payer / Treasury',
                    'Signature',
                    'Created',
                    'Review',
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-2 font-mono text-[8px] font-normal uppercase tracking-[0.14em] text-faint"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payments.map((record) => (
                  <tr key={record.intent.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3">
                      <Link
                        href={record.checkoutUrl}
                        className="break-all font-mono text-[9px] text-paper hover:text-signal"
                      >
                        {short(record.intent.reference)}
                      </Link>
                      <span className="block font-mono text-[8px] text-faint">
                        {record.intent.cluster} · {short(record.intent.creatorId)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[10px] capitalize text-paper-dim">
                      {record.intent.purpose.replace(/_/g, ' ')}
                    </td>
                    <td className="tnum px-4 py-3 font-mono text-[10px] text-paper">
                      {amountLabel(record.intent.amount, record.intent.asset)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal">
                      {record.displayStatus}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8px] text-faint">
                      <span className="block">{short(record.intent.walletAddress)}</span>
                      <span className="block">{short(record.intent.treasuryAddress)}</span>
                    </td>
                    <td className="px-4 py-3">
                      {record.payment ? (
                        <a
                          href={record.explorerUrl ?? '#'}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 font-mono text-[9px] text-signal hover:text-paper"
                        >
                          {short(record.payment.signature)} <ArrowUpRight size={10} />
                        </a>
                      ) : (
                        <span className="font-mono text-[8.5px] text-faint">No receipt</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                      {formatDate(record.intent.createdAt)}
                    </td>
                    <td className="px-4 py-3 align-top">
                      {record.displayStatus === 'Confirmed' ? (
                        <span className="font-mono text-[8px] text-faint">Verified</span>
                      ) : (
                        <PaymentReview paymentId={record.intent.id} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="border border-line">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Disputes and refunds
            </h2>
          </div>
          {disputes.length === 0 ? (
            <p className="px-4 py-6 text-[11px] text-faint">No disputes recorded.</p>
          ) : (
            <ul className="divide-y divide-line">
              {disputes.map((dispute) => (
                <li key={dispute.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                        {dispute.kind.replace(/_/g, ' ')} · {dispute.status.replace(/_/g, ' ')} ·
                        refund {dispute.refundStatus}
                      </p>
                      <p className="mt-1 max-w-xl text-[10.5px] leading-relaxed text-paper-dim">
                        {dispute.note}
                      </p>
                      <p className="mt-1 font-mono text-[8px] text-faint">
                        Intent {short(dispute.paymentIntentId)} · creator{' '}
                        {short(dispute.creatorId)}
                      </p>
                      {dispute.resolution && (
                        <p className="mt-1 text-[10px] text-faint">
                          Resolution: {dispute.resolution}
                        </p>
                      )}
                    </div>
                    <DisputeResolve disputeId={dispute.id} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-line">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Audit history
            </h2>
          </div>
          {audit.length === 0 ? (
            <p className="px-4 py-6 text-[11px] text-faint">No administrative actions yet.</p>
          ) : (
            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
              {audit.map((entry) => (
                <li key={entry.id} className="px-4 py-2.5">
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                    {entry.action} · {entry.entityType}
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-paper-dim">{entry.detail}</p>
                  <p className="mt-0.5 font-mono text-[7.5px] text-faint">
                    {formatDate(entry.createdAt)} · actor {short(entry.actorId)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
