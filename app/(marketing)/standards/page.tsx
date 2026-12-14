import Link from 'next/link';
import { PageHeader } from '@/components/site/page-header';
import { StandardsLadder } from '@/components/home/standards-ladder';
import { formatDate } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Editorial standards',
  description:
    'How MOSPHER verifies claims, labels sponsorship, handles corrections and discloses AI use. The rules that govern the wire.',
  path: '/standards',
});

const sections = [
  {
    id: 'verification',
    title: 'Verification states',
    body: [
      'Every story carries one of five states: Verified, Unverified, Disputed, Corrected or Retracted. The state describes the factual record at publication — what has been checked, against how many independent sources, and what remains open. It is not a quality score and it is not permanent.',
      'A story can move from Unverified to Verified. It can also move backwards: if a source recants or new evidence contradicts a verified claim, the state changes to Disputed and the change is recorded in the corrections log. A story withdrawn because its central claim cannot be supported is marked Retracted, with the reason published.',
    ],
  },
  {
    id: 'independence',
    title: 'Independence and sponsorship',
    body: [
      'Coverage cannot be bought. MOSPHER does not accept payment in exchange for a story, a verification state, a place in the wire or a favourable market read. There is no MOSPHER token and no plan to launch one.',
      'Sponsored placements are permitted in clearly marked commercial positions. They are labelled “Sponsored”, excluded from the wire and the event tracker, and have no effect on verification. Commercial relationships never grant pre-publication review of editorial work.',
    ],
  },
  {
    id: 'corrections',
    title: 'Corrections policy',
    body: [
      'When a material claim is wrong, we correct it in the story, add a dated entry to the corrections log below, and preserve the original wording in the record. We do not silently edit published work.',
      'Send the specific claim and a source to the desk. We aim to respond within one business day and to publish a correction within two. Minor typos and formatting fixes are made without a log entry; anything that changes the meaning of a sentence is logged.',
    ],
  },
  {
    id: 'markets',
    title: 'Markets and token coverage',
    body: [
      'Market data is context, not advice. MOSPHER does not publish price targets, trading signals or “buy” recommendations. Assets are tracked because our reporting or market coverage touches them, not because of a commercial relationship.',
      'Token associations are verified on-chain and shown with their contract address. We do not create tokens, sell tokens or accept tokens as payment for coverage. Sponsored token content is not accepted.',
    ],
  },
  {
    id: 'ai',
    title: 'AI use',
    body: [
      'AI tools may assist with transcription, data extraction and copy editing. They do not write bylined reporting, assign verification states or make correction decisions. Any AI-assisted element that materially shapes a story is disclosed at the foot of that story.',
      'Generated imagery is labelled. We do not publish synthetic images of real people or events as if they were photographs.',
    ],
  },
  {
    id: 'privacy',
    title: 'Sources and privacy',
    body: [
      'We protect sources. Material shared on background is used only as described in the conversation that established it, and identifying details are removed where publication would expose the source to harm.',
      'Reader data is described in the privacy notice. We do not sell subscriber lists, and creators can export their audience records at any time.',
    ],
  },
];

const corrections = [
  {
    date: '2026-12-02T07:30:00Z',
    story: 'What the digital-asset disclosure draft actually says',
    change:
      'Corrected the description of the correction duty: it survived the second reading but was narrowed to material errors. Original wording preserved in the story record.',
  },
  {
    date: '2026-11-28T12:10:00Z',
    story: 'Liquidity, not narrative, is driving this cycle’s winners',
    change: 'Clarified that venue concentration figures refer to spot volume only.',
  },
  {
    date: '2026-11-21T09:45:00Z',
    story: 'On-chain lending desks are rebuilding risk controls',
    change: 'Corrected the number of venues whose governance archives were reviewed, from five to four.',
  },
  {
    date: '2026-12-01T21:10:00Z',
    story: 'What the digital-asset disclosure draft actually says',
    change:
      'Clarified that the disclosure trigger applies to public distribution, not to the technology used to produce the content.',
  },
];

export default function StandardsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Editorial standards"
        index="06"
        title={
          <>
            The rules we
            <br />
            <em className="italic text-signal">publish under.</em>
          </>
        }
        description="Verification, independence, corrections, AI and privacy. These are the standards we apply to our own work — and the ones we will be held to."
        aside={
          <div className="border border-line bg-panel/30 p-4 lg:min-w-[230px]">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">Last reviewed</p>
            <p className="mt-1.5 font-mono text-[11px] text-paper">02 December 2026</p>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
              Report an error to{' '}
              <a href="mailto:desk@mospher.news" className="text-paper underline decoration-signal underline-offset-4">
                desk@mospher.news
              </a>
              .
            </p>
          </div>
        }
      />

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14 lg:py-14">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">On this page</p>
          <nav aria-label="Standards sections" className="mt-3 border-t border-line">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="block border-b border-line py-2.5 text-[11.5px] text-muted transition-colors hover:text-signal"
              >
                {section.title}
              </a>
            ))}
          </nav>
          <Link href="/contact" className="btn btn-outline mt-5 w-full">
            Contact the desk
          </Link>
        </aside>

        <div className="min-w-0">
          <section id="verification" className="scroll-mt-28">
            <h2 className="font-display text-[clamp(1.7rem,3vw,2.3rem)] leading-tight text-paper">
              Verification states
            </h2>
            <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-muted">
              The five labels used across the wire. Hover any badge on a story to see its definition.
            </p>
            <div className="mt-6">
              <StandardsLadder />
            </div>
            <div className="article-body mt-6 max-w-2xl">
              {sections[0].body.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </div>
          </section>

          {sections.slice(1).map((section) => (
            <section key={section.id} id={section.id} className="mt-12 scroll-mt-28 border-t border-line pt-10">
              <h2 className="font-display text-[clamp(1.7rem,3vw,2.3rem)] leading-tight text-paper">
                {section.title}
              </h2>
              <div className="article-body mt-4 max-w-2xl">
                {section.body.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
              </div>

              {section.id === 'corrections' && (
                <div id="corrections" className="mt-8 scroll-mt-28 border border-line">
                  <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                    <h3 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Corrections log</h3>
                    <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                      {corrections.length} entries
                    </span>
                  </div>
                  <ul className="divide-y divide-line">
                    {corrections.map((entry) => (
                      <li key={entry.date} className="px-4 py-3.5">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <time dateTime={entry.date} className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-signal">
                            {formatDate(entry.date)}
                          </time>
                          <span className="text-[12px] text-paper">{entry.story}</span>
                        </div>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{entry.change}</p>
                      </li>
                    ))}
                  </ul>
                  <p className="border-t border-line px-4 py-2.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    Preview build · entries are illustrative
                  </p>
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
