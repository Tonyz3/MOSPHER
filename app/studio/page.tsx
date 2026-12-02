import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  Coins,
  Eye,
  FileText,
  PenLine,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { AudienceChart } from '@/components/studio/audience-chart';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { events } from '@/lib/content/events';
import { featuredStory, stories } from '@/lib/content/stories';
import { formatRelative } from '@/lib/format';

const kpis = [
  { label: 'Published', value: '24', meta: '+3 this month', icon: FileText },
  { label: 'Drafts', value: '03', meta: '2 edited this week', icon: PenLine },
  { label: 'In review', value: '01', meta: 'Waiting on sources', icon: ShieldCheck },
  { label: 'Paid out', value: '$4,120', meta: '12.40 SOL pending', icon: Coins },
];

const drafts = [
  {
    slug: 'validator-economics-after-the-latest-network-upgrade',
    status: 'Draft',
    words: 1240,
    tone: 'text-faint border-line',
    updated: '2026-12-02T09:15:00Z',
  },
  {
    slug: 'stablecoin-float-hits-a-high-as-treasury-yields-drift',
    status: 'In review',
    words: 860,
    tone: 'text-signal border-signal/40',
    updated: '2026-12-01T17:40:00Z',
  },
  {
    slug: 'the-creator-economy-is-learning-to-price-trust',
    status: 'Published',
    words: 1510,
    tone: 'text-up border-up/40',
    updated: '2026-11-29T10:20:00Z',
  },
];

const traffic = [
  { source: 'MOSPHER wire', share: 46 },
  { source: 'Search', share: 24 },
  { source: 'Newsletter', share: 18 },
  { source: 'Social & referrals', share: 12 },
];

const payouts = [
  { date: '2026-11-28', amount: '4.80 SOL', status: 'Example', hash: '4xRk…9pQe' },
  { date: '2026-11-21', amount: '3.95 SOL', status: 'Example', hash: '7mHb…2fLs' },
  { date: '2026-11-14', amount: '3.65 SOL', status: 'Example', hash: '9dSw…5tVn' },
];

export default function StudioPage() {
  const queue = drafts.filter((draft) => draft.status !== 'Published');
  const bestStory = stories.find((story) => story.slug === featuredStory.slug) ?? stories[0];
  const trackedEvent = events[0];

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            Tuesday, 02 December 2026 · Demo workspace
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.8rem)] leading-none text-paper">
            Good evening, Ada.
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            Three drafts open, one waiting on source review. Payout figures are illustrative.
          </p>
        </div>
        <Button href="/studio/new" variant="signal">
          <PenLine size={14} />
          New story
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="border border-line bg-panel/30 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{kpi.label}</span>
              <kpi.icon size={13} className="text-signal/80" />
            </div>
            <p className="tnum mt-3 font-display text-[1.9rem] leading-none text-paper">{kpi.value}</p>
            <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">{kpi.meta}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section id="audience" className="scroll-mt-20 border border-line bg-panel/20 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Audience</h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Demo data</span>
          </div>
          <div className="mt-4">
            <AudienceChart
              values={[820, 910, 860, 1120, 1040, 1280, 1190, 1420, 1360, 1610, 1520, 1780, 1690, 1940]}
              labels={[
                '19 Nov',
                '20 Nov',
                '21 Nov',
                '22 Nov',
                '23 Nov',
                '24 Nov',
                '25 Nov',
                '26 Nov',
                '27 Nov',
                '28 Nov',
                '29 Nov',
                '30 Nov',
                '01 Dec',
                '02 Dec',
              ]}
            />
          </div>
        </section>

        <section className="border border-line bg-panel/20 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Where readers arrive</h2>
            <BarChart3 size={13} className="text-faint" />
          </div>
          <ul className="mt-5 space-y-3.5">
            {traffic.map((row) => (
              <li key={row.source}>
                <div className="flex items-baseline justify-between">
                  <span className="text-[11.5px] text-paper-dim">{row.source}</span>
                  <span className="tnum font-mono text-[9px] text-faint">{row.share}%</span>
                </div>
                <div className="mt-1.5 h-1 bg-line">
                  <div
                    className="h-1 bg-signal/70"
                    style={{ width: `${row.share}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Newsletter conversion</span>
            <span className="flex items-center gap-1 font-mono text-[9px] text-up">
              <TrendingUp size={10} /> 4.2%
            </span>
          </div>
        </section>
      </div>

      <section id="drafts" className="mt-4 scroll-mt-20 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Your drafts</h2>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">3 active</span>
            <Link href="/studio/new" className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal hover:text-paper">
              + New
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line">
                {['Story', 'Status', 'Updated', 'Words', ''].map((heading) => (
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
              {drafts.map((draft) => {
                const story = stories.find((entry) => entry.slug === draft.slug);
                return (
                  <tr key={draft.slug} className="group border-b border-line/70 last:border-0 hover:bg-panel/40">
                    <td className="max-w-[420px] px-4 py-3">
                      <Link
                        href={`/studio/new?draft=${draft.slug}`}
                        className="block truncate text-[12px] text-paper group-hover:text-signal"
                      >
                        {story?.title ?? draft.slug}
                      </Link>
                      <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {story?.category ?? 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] ${draft.tone}`}>
                        {draft.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[9px] text-faint">{formatRelative(draft.updated)}</td>
                    <td className="tnum px-4 py-3 font-mono text-[9px] text-muted">{draft.words}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/studio/new?draft=${draft.slug}`}
                        className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint group-hover:text-signal"
                      >
                        Open <ArrowUpRight size={10} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
        <section id="verification" className="scroll-mt-20 border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Verification queue</h2>
            <span className="rounded-full border border-signal/30 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-signal">
              {queue.length} open
            </span>
          </div>
          <ul className="divide-y divide-line">
            {queue.map((draft) => {
              const story = stories.find((entry) => entry.slug === draft.slug);
              if (!story) return null;
              const openClaim = story.blocks.find((block) => block.type === 'p');
              return (
                <li key={draft.slug} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/studio/new?draft=${draft.slug}`}
                      className="text-[11.5px] leading-snug text-paper hover:text-signal"
                    >
                      {story.title}
                    </Link>
                    <VerificationBadge status={story.verification} withTooltip={false} />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[10.5px] leading-relaxed text-faint">
                    {openClaim?.type === 'p' ? openClaim.text : ''}
                  </p>
                  <div className="mt-2 flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    <span>{story.sources.length} sources attached</span>
                    <span>·</span>
                    <span>Needs second read</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="payouts" className="scroll-mt-20 border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Payouts</h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Illustrative
            </span>
          </div>
          <div className="flex items-end justify-between gap-4 border-b border-line px-4 py-4">
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Balance</p>
              <p className="tnum mt-1 font-display text-[2rem] leading-none text-paper">$4,120.00</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Pending</p>
              <p className="tnum mt-1 font-mono text-[11px] text-signal">12.40 SOL</p>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {payouts.map((payout) => (
              <li key={payout.hash} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div>
                  <p className="font-mono text-[9px] text-paper-dim">{payout.date}</p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">{payout.hash}</p>
                </div>
                <div className="text-right">
                  <p className="tnum font-mono text-[10px] text-paper">{payout.amount}</p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    {payout.status}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5">
            <Link href="/creators" className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal">
              Creator payout terms <ArrowUpRight size={10} />
            </Link>
            <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
              No payment has settled
            </span>
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <section className="border border-line bg-panel/20 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Best performing</h2>
            <Eye size={13} className="text-faint" />
          </div>
          <Link href={`/news/${bestStory.slug}`} className="group mt-3 block">
            <p className="font-display text-[1.25rem] leading-snug text-paper group-hover:text-signal">
              {bestStory.title}
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">4,281 reads · 6 min avg</span>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-up">+22%</span>
            </div>
          </Link>
        </section>

        <section className="border border-line bg-panel/20 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Tracking</h2>
            <span className="h-1 w-1 animate-blink rounded-full bg-signal" />
          </div>
          <Link href={`/events#${trackedEvent.slug}`} className="group mt-3 block">
            <p className="font-display text-[1.25rem] leading-snug text-paper group-hover:text-signal">
              {trackedEvent.title}
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                {trackedEvent.timeline.length} entries · {trackedEvent.sourceCount} sources
              </span>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                {trackedEvent.status}
              </span>
            </div>
          </Link>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex items-center gap-2">
          <Avatar author={{ initials: 'AN', name: 'Ada Nwosu' }} size="sm" />
          <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            Signed in as ada@mospher.news · Demo workspace
          </p>
        </div>
        <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          All figures in this workspace are illustrative
        </p>
      </div>
    </div>
  );
}
