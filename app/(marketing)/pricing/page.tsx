import { Check, Minus } from 'lucide-react';
import { Accordion } from '@/components/site/accordion';
import { PageHeader } from '@/components/site/page-header';
import { PricingTable } from '@/components/site/pricing-table';
import { Button } from '@/components/ui/button';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Membership',
  description:
    'Read the wire for free. MOSPHER Pro adds live market data, alerts and the full source archive. Newsroom adds publishing, verification and planned on-chain payouts.',
  path: '/pricing',
});

const comparison = [
  { feature: 'Every published story', reader: true, pro: true, newsroom: true },
  { feature: 'Market snapshot', reader: 'Delayed', pro: '30–60s cache', newsroom: '30–60s cache' },
  { feature: 'Source archive & exports', reader: false, pro: true, newsroom: true },
  { feature: 'Watchlists', reader: '1 list', pro: 'Unlimited', newsroom: 'Unlimited' },
  { feature: 'Price & event alerts', reader: false, pro: true, newsroom: true },
  { feature: 'Creator publishing tools', reader: false, pro: true, newsroom: true },
  { feature: 'Verification workflow', reader: false, pro: false, newsroom: true },
  { feature: 'On-chain payouts & splits', reader: false, pro: false, newsroom: 'Planned' },
  { feature: 'Seats', reader: '1', pro: '1', newsroom: '5' },
  { feature: 'Publication analytics', reader: false, pro: 'Personal', newsroom: 'Team' },
  { feature: 'Priority support', reader: false, pro: false, newsroom: true },
];

const billingFaqs = [
  {
    question: 'Can I cancel at any time?',
    answer:
      'Yes. Cancel from your account and access continues to the end of the paid period. Annual plans are not auto-renewed without an explicit reminder email.',
  },
  {
    question: 'Is there a student or researcher rate?',
    answer:
      'Yes. Independent researchers and students can apply for a reduced Pro rate through the creator programme. Include an institutional email or two recent publications.',
  },
  {
    question: 'How do newsroom seats work?',
    answer:
      'The Newsroom plan includes five editor seats and unlimited contributor accounts. Contributors can submit drafts; editors control verification and publication. Additional seats are billed monthly.',
  },
  {
    question: 'Do you accept crypto payments?',
    answer:
      'Subscriptions are card-first today. Creator payout rails on Solana are in build, not live; self-serve crypto billing is on the roadmap.',
  },
  {
    question: 'What happens to my data if I leave?',
    answer:
      'You can export reading notes, watchlists and publication records at any time. Creator earnings are yours, and any settled on-chain receipt stays on the public record.',
  },
];

function Cell({ value }: { value: boolean | string }) {
  if (value === true) return <Check size={13} className="mx-auto text-signal" aria-label="Included" />;
  if (value === false)
    return <Minus size={13} className="mx-auto text-line-strong" aria-label="Not included" />;
  return <span className="font-mono text-[10px] text-paper-dim">{value}</span>;
}

export default function PricingPage() {
  return (
    <>
      <PageHeader
        eyebrow="Membership"
        index="05"
        title={
          <>
            Read free.
            <br />
            <em className="italic text-signal">Pay for depth.</em>
          </>
        }
        description="The wire stays open. Membership is planned around deeper data, the full source archive and the tools to publish and get paid for your own work."
        aside={
          <div className="border border-line bg-panel/30 p-4 lg:min-w-[230px]">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">No paid coverage</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Subscriptions fund the desk. They do not buy coverage, verification status or a place
              in the wire.
            </p>
          </div>
        }
      />

      <section className="shell py-10 lg:py-14">
        <PricingTable />
        <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
          Prices in USD · Annual billed yearly · Taxes may apply
        </p>
        <p className="mt-2 max-w-2xl text-[11.5px] leading-relaxed text-muted">
          Billing is not live in this build. Plan entitlements describe the target product and no
          charge is taken; account and payment flows are labelled while they are simulated.
        </p>
      </section>

      <section className="border-y border-line bg-ink-raised/40">
        <div className="shell py-14 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="eyebrow eyebrow-signal">
                <span className="eyebrow-line" />
                Compare
              </span>
              <h2 className="mt-3 font-display text-[clamp(1.8rem,3.4vw,2.6rem)] leading-none text-paper">
                What’s in each plan
              </h2>
            </div>
            <p className="max-w-xs text-[11.5px] leading-relaxed text-muted">
              Every plan includes the full wire, verification labels and the corrections log.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto border border-line">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-panel/40">
                  <th scope="col" className="px-4 py-3 font-mono text-[9px] font-normal uppercase tracking-[0.14em] text-faint">
                    Feature
                  </th>
                  {['Reader', 'Pro', 'Newsroom'].map((name) => (
                    <th
                      key={name}
                      id={name === 'Newsroom' ? 'newsroom' : undefined}
                      scope="col"
                      className="scroll-mt-28 px-4 py-3 text-center font-mono text-[9px] font-normal uppercase tracking-[0.14em] text-paper-dim"
                    >
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.feature} className="border-b border-line/70 last:border-0">
                    <th scope="row" className="px-4 py-3 text-left text-[12px] font-normal text-muted">
                      {row.feature}
                    </th>
                    <td className="px-4 py-3 text-center">
                      <Cell value={row.reader} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Cell value={row.pro} />
                    </td>
                    <td className="bg-signal/[0.03] px-4 py-3 text-center">
                      <Cell value={row.newsroom} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="shell grid grid-cols-1 gap-10 py-14 lg:grid-cols-[0.75fr_1.25fr] lg:py-20">
        <div>
          <span className="eyebrow eyebrow-signal">
            <span className="eyebrow-line" />
            Billing
          </span>
          <h2 className="mt-4 font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-[1.02] text-paper">
            The questions people actually ask.
          </h2>
          <p className="mt-4 max-w-xs text-[12px] leading-relaxed text-muted">
            Something else? The desk answers billing questions within one business day.
          </p>
          <Button href="/contact" variant="outline" className="mt-5">
            Contact the desk
          </Button>
        </div>
        <Accordion items={billingFaqs} defaultOpen={0} />
      </section>
    </>
  );
}
