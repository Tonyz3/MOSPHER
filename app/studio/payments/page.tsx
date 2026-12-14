import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, CircleDollarSign, ShieldCheck } from 'lucide-react';
import { CampaignActions } from '@/components/monetisation/campaign-actions';
import { CampaignRequest, type PlacementOption } from '@/components/monetisation/campaign-request';
import { DisputeForm } from '@/components/monetisation/dispute-form';
import { Button } from '@/components/ui/button';
import { campaignStatusLabels, placementLabels } from '@/lib/monetisation/config';
import { listMyCampaigns } from '@/lib/monetisation/campaigns';
import { listMyDisputes } from '@/lib/monetisation/admin';
import { listServices } from '@/lib/monetisation/repository';
import { listMyArticles } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { formatDate } from '@/lib/format';
import { listMyPaymentRecords } from '@/lib/solana/payments';
import { buildMetadata } from '@/lib/seo';
import type { PaymentAsset } from '@/lib/solana/types';
import type { PaymentRecord, PaymentDispute } from '@/lib/monetisation/types';

export const metadata = buildMetadata({
  title: 'Payments and placements',
  path: '/studio/payments',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const amountLabel = (amount: string, asset: PaymentAsset) =>
  `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: asset === 'SOL' ? 6 : 2,
  }).format(Number(amount))} ${asset}`;

const statusTone: Record<PaymentRecord['displayStatus'], string> = {
  Pending: 'text-muted',
  Submitted: 'text-signal',
  Confirming: 'text-signal',
  Confirmed: 'text-up',
  Failed: 'text-down',
  Expired: 'text-faint',
  'Under review': 'text-signal',
};

const campaignTone: Record<string, string> = {
  awaiting_payment: 'text-signal',
  payment_confirmed: 'text-signal',
  under_review: 'text-signal',
  approved: 'text-up',
  active: 'text-up',
  rejected: 'text-down',
  cancelled: 'text-faint',
  completed: 'text-faint',
  draft: 'text-faint',
};

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-6)}`;

export default async function StudioPaymentsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/payments');

  const [records, campaigns, disputes, articles, services] = await Promise.all([
    listMyPaymentRecords(),
    listMyCampaigns(),
    listMyDisputes().catch(() => [] as PaymentDispute[]),
    listMyArticles(),
    listServices(),
  ]);

  const confirmed = records.filter((record) => record.displayStatus === 'Confirmed');
  const openRecords = records.filter((record) =>
    ['Pending', 'Submitted', 'Confirming', 'Under review'].includes(record.displayStatus),
  );
  const solTotal = confirmed
    .filter((record) => record.intent.asset === 'SOL')
    .reduce((sum, record) => sum + Number(record.intent.amount), 0);
  const usdcTotal = confirmed
    .filter((record) => record.intent.asset === 'USDC')
    .reduce((sum, record) => sum + Number(record.intent.amount), 0);
  const activeCampaigns = campaigns.filter((campaign) => campaign.status === 'active').length;

  const totals = [
    { label: 'Confirmed SOL', value: amountLabel(String(solTotal), 'SOL'), meta: 'Server-verified receipts' },
    { label: 'Confirmed USDC', value: amountLabel(String(usdcTotal), 'USDC'), meta: 'Configured mint only' },
    { label: 'Open requests', value: String(openRecords.length), meta: 'Pending or in review' },
    { label: 'Active campaigns', value: String(activeCampaigns), meta: 'Inside the paid window' },
  ];

  const published = articles
    .filter((article) => article.status === 'published')
    .map((article) => ({ id: article.id, title: article.title, slug: article.slug }));

  const placements: PlacementOption[] = services
    .filter((service) => service.enabled && service.placement)
    .map((service) => ({
      placement: service.placement!,
      label: placementLabels[service.placement!],
      description: service.description,
      prices: service.prices,
      durationDays: service.durationDays ?? 7,
    }));

  const openDisputeIntents = new Set(
    disputes
      .filter((dispute) => dispute.status === 'open' || dispute.status === 'under_review')
      .map((dispute) => dispute.paymentIntentId),
  );

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">Payments</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            Paid work, recorded plainly.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Publication fees and paid placements share one verified payment ledger. A label is never
            bought implicitly: editorial approval stays separate, and expired campaigns stop
            appearing automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button href="/studio/publications" variant="outline">
            Publications
          </Button>
          <Button href="/studio/new" variant="signal">
            New story
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {totals.map((total) => (
          <div key={total.label} className="border border-line bg-panel/30 p-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{total.label}</p>
            <p className="tnum mt-3 font-display text-[1.55rem] leading-none text-paper">
              {total.value}
            </p>
            <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {total.meta}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <CampaignRequest publications={published} placements={placements} />
      </div>

      <section id="campaigns" className="mt-4 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Campaigns and placements
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            {campaigns.length} total
          </span>
        </div>
        {campaigns.length === 0 ? (
          <p className="px-4 py-10 text-center text-[11.5px] leading-relaxed text-faint">
            No campaigns yet. A paid placement starts above and continues through checkout.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {['Publication', 'Placement', 'Status', 'Price', 'Window', 'Actions'].map(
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
                    <td className="max-w-[240px] px-4 py-3">
                      <Link
                        href={`/news/${campaign.publicationSlug}`}
                        className="block truncate text-[11.5px] text-paper hover:text-signal"
                      >
                        {campaign.publicationTitle}
                      </Link>
                      <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        Created {formatDate(campaign.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[10.5px] text-paper-dim">
                      {placementLabels[campaign.placement]}
                    </td>
                    <td className={`px-4 py-3 font-mono text-[9px] uppercase tracking-[0.1em] ${campaignTone[campaign.status]}`}>
                      {campaignStatusLabels[campaign.status]}
                      {campaign.rejectionReason && (
                        <span className="mt-1 block max-w-[200px] font-sans text-[9px] normal-case tracking-normal text-down">
                          {campaign.rejectionReason}
                        </span>
                      )}
                      {campaign.cancellationReason && (
                        <span className="mt-1 block max-w-[200px] font-sans text-[9px] normal-case tracking-normal text-faint">
                          {campaign.cancellationReason}
                        </span>
                      )}
                    </td>
                    <td className="tnum px-4 py-3 font-mono text-[10px] text-paper">
                      {amountLabel(campaign.priceAmount, campaign.priceAsset)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-faint">
                      {campaign.startAt && campaign.endAt
                        ? `${formatDate(campaign.startAt)} → ${formatDate(campaign.endAt)}`
                        : `${campaign.durationDays} days after approval`}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <CampaignActions
                        campaignId={campaign.id}
                        status={campaign.status}
                        {...(campaign.paymentIntentId
                          ? { paymentIntentId: campaign.paymentIntentId }
                          : {})}
                      />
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
            Payment history
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            {records.length} requests
          </span>
        </div>
        {records.length === 0 ? (
          <p className="px-4 py-10 text-center text-[11.5px] leading-relaxed text-faint">
            No payment requests yet. Publication fees appear here after a draft is saved.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {['Reference', 'Purpose', 'Amount', 'Status', 'Transaction', 'Created', 'Issue'].map(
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
                {records.map((record) => (
                  <tr key={record.intent.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3">
                      <Link
                        href={record.checkoutUrl}
                        className="break-all font-mono text-[9px] text-paper hover:text-signal"
                      >
                        {short(record.intent.reference)}
                      </Link>
                      {record.publicationTitle && (
                        <span className="mt-0.5 block max-w-[220px] truncate text-[10px] text-faint">
                          {record.publicationTitle}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[10.5px] capitalize text-paper-dim">
                      {record.intent.purpose.replace(/_/g, ' ')}
                    </td>
                    <td className="tnum px-4 py-3 font-mono text-[10px] text-paper">
                      {amountLabel(record.intent.amount, record.intent.asset)}
                    </td>
                    <td className={`px-4 py-3 font-mono text-[9px] uppercase tracking-[0.1em] ${statusTone[record.displayStatus]}`}>
                      {record.displayStatus}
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
                        <span className="font-mono text-[9px] text-faint">{record.intent.cluster}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-faint">
                      {formatDate(record.intent.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {record.displayStatus === 'Confirmed' &&
                      !openDisputeIntents.has(record.intent.id) ? (
                        <DisputeForm paymentIntentId={record.intent.id} />
                      ) : openDisputeIntents.has(record.intent.id) ? (
                        <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                          Under review
                        </span>
                      ) : (
                        <span className="font-mono text-[8px] text-faint">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="border border-line">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Disputes
            </h2>
          </div>
          {disputes.length === 0 ? (
            <p className="px-4 py-6 text-[11px] leading-relaxed text-faint">
              No disputes filed. An issue is reviewed manually and tracked separately from on-chain
              confirmation.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {disputes.map((dispute) => (
                <li key={dispute.id} className="px-4 py-3">
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                    {dispute.status.replace(/_/g, ' ')} · refund {dispute.refundStatus}
                  </p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-paper-dim">{dispute.note}</p>
                  {dispute.resolution && (
                    <p className="mt-1 text-[10px] leading-relaxed text-faint">
                      Resolution: {dispute.resolution}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-line bg-panel/20 p-4">
          <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            <ShieldCheck size={12} className="text-signal" /> What payment does and does not buy
          </h2>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            A verified payment records that the exact amount reached the treasury on the configured
            network. It does not guarantee editorial approval, does not change verification badges
            and does not allow a creator to add a sponsored label directly.
          </p>
          <p className="mt-2 text-[10.5px] leading-relaxed text-faint">
            On-chain transfers are irreversible. Refund tracking exists, but no refund is promised
            unless the desk records one explicitly.
          </p>
          <p className="mt-3 inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            <CircleDollarSign size={11} /> All amounts are server-priced
          </p>
        </section>
      </div>
    </div>
  );
}
