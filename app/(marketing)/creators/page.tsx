import Link from 'next/link';
import { ArrowUpRight, Check } from 'lucide-react';
import { PageHeader } from '@/components/site/page-header';
import { CreatorDirectory } from '@/components/site/creator-directory';
import { StudioPreview } from '@/components/home/studio-preview';
import { Button } from '@/components/ui/button';
import { getCreatorDirectory } from '@/lib/publishing/creators';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Creators',
  description:
    'Read MOSPHER’s independent reporters and researchers, browse their beats, and apply to publish with a verification workflow and audience data you own.',
  path: '/creators',
});

export const dynamic = 'force-dynamic';

const benefits = [
  {
    title: 'A newsroom workflow',
    body: 'Draft, source, verify and publish with a review trail. Corrections are dated and preserved rather than quietly edited.',
    tag: '01',
  },
  {
    title: 'Payouts with a public record',
    body: 'Revenue splits are agreed before you publish. The Solana payout rail is in build; when it ships, every payment will carry a verifiable receipt.',
    tag: '02',
  },
  {
    title: 'An audience you can take with you',
    body: 'Export subscriber and payment records at any time. Your list is yours; the platform is not a lock-in.',
    tag: '03',
  },
];

const steps = [
  {
    title: 'Apply with three published pieces',
    body: 'We read the work, not the follower count. A short note on your beat and sourcing approach is enough.',
  },
  {
    title: 'Set your terms',
    body: 'Choose a revenue split and payout wallet. Terms are written into the publication record before your first story goes live.',
  },
  {
    title: 'Publish with verification',
    body: 'Every story carries a state and a source trail. Our editors review developing and disputed claims.',
  },
  {
    title: 'Get paid on a schedule',
    body: 'Payout dates are set in advance. On-chain settlement is in build; until it ships the studio tracks what is owed, and nothing is claimed as settled.',
  },
];

export default async function CreatorsPage() {
  const creators = await getCreatorDirectory();

  return (
    <>
      <PageHeader
        eyebrow="Creator programme"
        index="04"
        title={
          <>
            Your reporting.
            <br />
            <em className="italic text-signal">Your signal.</em>
          </>
        }
        description="MOSPHER is built for independent researchers and small desks who want the rigour of a newsroom without giving up ownership of their work or their audience."
        aside={
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:min-w-[220px] lg:flex-col">
            <Button href="/signup?role=creator" variant="signal" className="sm:w-auto">
              Apply to publish
              <ArrowUpRight size={14} />
            </Button>
            <Button href="/studio" variant="outline" className="sm:w-auto">
              Preview the studio
            </Button>
            <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              Applications reviewed weekly · 3 published pieces required
            </p>
          </div>
        }
      />

      <div className="border-b border-line bg-ink-raised/60">
        <div className="shell flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
          <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-signal">
            Build status
          </span>
          <p className="text-[11.5px] leading-relaxed text-muted">
            Applications are open. On-chain payouts and the full publishing backend are in build —
            the studio below is an illustrative workspace, not a live account.
          </p>
        </div>
      </div>

      <section className="shell py-12 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              The directory
            </span>
            <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3.2rem)] leading-[1] text-paper">
              Who reports <em className="italic text-signal">the wire.</em>
            </h2>
            <p className="mt-3 max-w-xl text-[12.5px] leading-relaxed text-muted">
              Every creator here is listed by their published work. Featured and recently active
              creators appear first. Expertise is self-declared unless an editor has verified the
              account.
            </p>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {creators.length} {creators.length === 1 ? 'creator' : 'creators'}
          </span>
        </div>
        <div className="mt-6">
          <CreatorDirectory creators={creators} />
        </div>
      </section>

      <section className="shell py-14 lg:py-20">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {benefits.map((benefit) => (
            <article key={benefit.tag} className="flex flex-col border border-line bg-panel/20 p-5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
                  {benefit.tag}
                </span>
                <span className="h-px w-8 bg-line-strong" aria-hidden="true" />
              </div>
              <h2 className="mt-6 font-display text-[1.5rem] leading-tight text-paper">{benefit.title}</h2>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{benefit.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-ink-raised/40">
        <div className="shell grid grid-cols-1 gap-12 py-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              The studio
            </span>
            <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3.2rem)] leading-[1] text-paper">
              Everything a publication needs. <em className="italic text-signal">Nothing it doesn’t.</em>
            </h2>
            <p className="mt-4 max-w-md text-[13px] leading-relaxed text-muted">
              Creator Studio is the same tool our own desk uses. It handles drafts, verification and
              publication, with payout reporting in build — and stays out of the way of the writing.
            </p>
            <ul className="mt-6 space-y-2.5">
              {[
                'Source notes attached to every claim',
                'Editor review before a developing story publishes',
                'Public correction history on every article',
                'Per-story revenue, subscriber and planned payout reporting',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[12px] text-paper-dim">
                  <Check size={13} className="mt-0.5 shrink-0 text-signal" />
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/studio" className="link-underline mt-6 inline-flex items-center gap-2 text-[12px] text-paper">
              Open the studio <ArrowUpRight size={13} className="text-signal" />
            </Link>
          </div>
          <StudioPreview />
        </div>
      </section>

      <section className="shell py-14 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              How it works
            </span>
            <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3rem)] leading-[1] text-paper">
              Four steps.
              <br />
              <em className="italic text-signal">No exclusivity.</em>
            </h2>
            <p className="mt-4 max-w-sm text-[12.5px] leading-relaxed text-muted">
              You keep the rights to your work and can publish elsewhere. We ask for a short window
              of exclusivity on stories commissioned by the desk.
            </p>
          </div>

          <ol className="border-t border-line">
            {steps.map((step, index) => (
              <li key={step.title} className="grid grid-cols-1 gap-3 border-b border-line py-5 sm:grid-cols-[2.5rem_1fr]">
                <span className="font-mono text-[10px] tracking-[0.14em] text-signal">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="text-[13.5px] font-medium text-paper">{step.title}</h3>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="shell grid grid-cols-1 gap-8 py-14 lg:grid-cols-[1fr_auto] lg:items-center lg:py-16">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              Terms in the open
            </span>
            <h2 className="mt-4 font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-[1.02] text-paper">
              A transparent split, written before you publish.
            </h2>
            <p className="mt-3 max-w-xl text-[12.5px] leading-relaxed text-muted">
              Standard programme terms are an 80/20 split on subscription revenue attributable to
              your work, with tips and one-off payments passed through in full. Commissioned work is
              priced separately and agreed in writing.
            </p>
            <div className="mt-5 max-w-md">
              <div className="flex h-2 w-full overflow-hidden">
                <span className="h-full bg-signal" style={{ width: '80%' }} />
                <span className="h-full bg-line-strong" style={{ width: '20%' }} />
              </div>
              <div className="mt-2 flex justify-between font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                <span>Creator 80%</span>
                <span>Platform 20%</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <Button href="/signup?role=creator" variant="signal">
              Start an application
              <ArrowUpRight size={14} />
            </Button>
            <Button href="/contact" variant="outline">
              Ask a question
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
