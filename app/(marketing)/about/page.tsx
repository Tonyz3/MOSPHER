import Link from 'next/link';
import { PageHeader } from '@/components/site/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { stories } from '@/lib/content/stories';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'About',
  description:
    'MOSPHER is a Solana-native publication and market-intelligence platform. Reporting, market context and on-chain verification in one record.',
  path: '/about',
});

const desk = Array.from(new Map(stories.map((story) => [story.author.handle, story.author])).values());

const roadmap = [
  {
    status: 'Shipped',
    tone: 'text-up border-up/40',
    title: 'The publication',
    body: 'The wire, event tracker, asset pages, creator programme, membership and this frontend.',
  },
  {
    status: 'In progress',
    tone: 'text-signal border-signal/40',
    title: 'Live accounts & publishing',
    body: 'Email and password authentication, publication CRUD, verification workflow and the editor review queue.',
  },
  {
    status: 'In build',
    tone: 'text-signal border-signal/40',
    title: 'On-chain payouts',
    body: 'Verified Solana payment receipts, revenue splits and public payout records. Not live yet; no payment is claimed until it settles.',
  },
  {
    status: 'Shipped',
    tone: 'text-up border-up/40',
    title: 'Token discovery',
    body: 'A read-only Solana watchlist with contract addresses, liquidity and venue data from DexScreener. Reputation is not derived from token popularity.',
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        index="—"
        title={
          <>
            A publication
            <br />
            built like <em className="italic text-signal">an instrument.</em>
          </>
        }
        description="MOSPHER exists because the two halves of crypto information — reporting and market data — are usually sold separately, sourced differently and never linked."
        aside={
          <dl className="grid grid-cols-2 gap-6 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {[
              { term: 'Founded', value: '2026' },
              { term: 'Base', value: 'Remote' },
              { term: 'Focus', value: 'Solana' },
              { term: 'Model', value: 'Reader-funded' },
            ].map((item) => (
              <div key={item.term}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">{item.term}</dt>
                <dd className="mt-1 font-mono text-[11px] text-paper">{item.value}</dd>
              </div>
            ))}
          </dl>
        }
      />

      <section className="shell grid grid-cols-1 gap-10 py-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:py-20">
        <div>
          <span className="eyebrow eyebrow-signal">
            <span className="eyebrow-line" />
            Why we exist
          </span>
          <h2 className="mt-4 font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-[1.02] text-paper">
            Newsrooms ignore the tape.
            <br />
            <em className="italic text-signal">Terminals ignore the story.</em>
          </h2>
        </div>
        <div className="article-body max-w-xl">
          <p>
            A market move without a story is a chart with no cause. A story without market context
            is a claim with no weight behind it. Readers are left to reconstruct the link themselves,
            usually from a screenshot and a rumour.
          </p>
          <p>
            MOSPHER links them at the level of the record. Every story is attached to the assets it
            touches and the event it belongs to. Every asset page shows the reporting that cites it.
            Every event keeps a dated timeline, including the corrections.
          </p>
          <p>
            We are Solana-first because that is where the consumer and creator rails are being built
            in public. We cover Ethereum and Bitcoin as market reference points, and we do not
            pretend the three are the same thing.
          </p>
        </div>
      </section>

      <section className="border-y border-line bg-ink-raised/40">
        <div className="shell py-14 lg:py-16">
          <span className="eyebrow eyebrow-signal">
            <span className="eyebrow-line" />
            Principles
          </span>
          <div className="mt-8 grid grid-cols-1 gap-0 border-t border-line md:grid-cols-3">
            {[
              {
                title: 'Independence is structural',
                body: 'Coverage cannot be bought. Sponsorship is labelled, kept out of the wire and has no effect on verification status. There is no token and no plan to launch one.',
              },
              {
                title: 'Verification is a record',
                body: 'A label describes what has been checked and what has not. It is not a quality score, and it can move backwards when new evidence arrives.',
              },
              {
                title: 'Ownership is not a lock-in',
                body: 'Creators keep the rights to their work and can export their audience and payment history at any time. Readers can export their notes and watchlists.',
              },
            ].map((principle, index) => (
              <article
                key={principle.title}
                className="border-b border-line py-6 md:border-b-0 md:border-r md:px-6 md:last:border-r-0 md:first:pl-0"
              >
                <span className="font-mono text-[9px] text-faint">0{index + 1}</span>
                <h3 className="mt-3 font-display text-[1.4rem] leading-tight text-paper">{principle.title}</h3>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">{principle.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="shell py-14 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              The desk
            </span>
            <h2 className="mt-4 font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-[1.02] text-paper">
              Small by design.
            </h2>
            <p className="mt-4 max-w-xs text-[12.5px] leading-relaxed text-muted">
              A compact desk with named bylines and accountable sourcing. No anonymous market
              commentary dressed up as reporting.
            </p>
            <Link href="/contact" className="link-underline mt-5 inline-block text-[12px] text-paper">
              Work with the desk ↗
            </Link>
          </div>

          <ul className="border-t border-line">
            {desk.map((author) => (
              <li key={author.handle} className="flex items-center justify-between gap-4 border-b border-line py-4">
                <div className="flex items-center gap-3">
                  <Avatar author={author} size="lg" />
                  <div>
                    <p className="text-[13px] text-paper">{author.name}</p>
                    <p className="text-[11px] text-muted">{author.role}</p>
                  </div>
                </div>
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                  @{author.handle}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="shell py-14 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="eyebrow eyebrow-signal">
                <span className="eyebrow-line" />
                Status
              </span>
              <h2 className="mt-3 font-display text-[clamp(1.8rem,3.4vw,2.6rem)] leading-none text-paper">
                Built in the open
              </h2>
            </div>
            <p className="max-w-sm text-[11.5px] leading-relaxed text-muted">
              This is an early build. Sample editorial content is labelled; market data is labelled
              at the source. The roadmap below is the honest version.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {roadmap.map((item) => (
              <article key={item.title} className="border border-line bg-panel/20 p-4">
                <span className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] ${item.tone}`}>
                  {item.status}
                </span>
                <h3 className="mt-4 text-[13px] font-medium text-paper">{item.title}</h3>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{item.body}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/news">Read the wire</Button>
            <Button href="/contact" variant="outline">
              Contact the desk
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
