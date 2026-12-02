import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  BarChart3,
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
import { formatRelative } from '@/lib/format';
import { listMyArticles } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import type { Article, ArticleStatus } from '@/lib/publishing/types';

export const dynamic = 'force-dynamic';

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

const statusTone: Record<ArticleStatus, string> = {
  draft: 'text-faint border-line',
  pending_review: 'text-signal border-signal/40',
  published: 'text-up border-up/40',
  removed: 'text-down border-down/40',
};

const statusLabel: Record<ArticleStatus, string> = {
  draft: 'Draft',
  pending_review: 'In review',
  published: 'Published',
  removed: 'Removed',
};

const wordCount = (article: Article) =>
  article.body.trim() ? article.body.trim().split(/\s+/).length : 0;

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'MO';

export default async function StudioPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio');
  const articles = await listMyArticles();
  const backend = publishingBackend();

  const published = articles.filter((article) => article.status === 'published');
  const drafts = articles.filter((article) => article.status !== 'published');
  const openChecks = published.filter(
    (article) =>
      article.verification === 'unverified' ||
      article.verification === 'disputed' ||
      article.sources.length < 2 ||
      article.assets.length === 0,
  );
  const corrections = articles.reduce(
    (sum, article) => sum + article.corrections.length,
    0,
  );
  const latest = published[0];
  const trackedEvent = events[0];

  const kpis = [
    { label: 'Published', value: published.length, meta: 'Public on the wire', icon: FileText },
    { label: 'Drafts', value: drafts.length, meta: 'Not public yet', icon: PenLine },
    { label: 'Open checks', value: openChecks.length, meta: 'Need a second read', icon: ShieldCheck },
    { label: 'Corrections', value: corrections, meta: 'Dated and permanent', icon: Eye },
  ];

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            {backend === 'supabase'
              ? 'Supabase · Postgres · RLS enforced'
              : 'Local development store · Supabase not configured'}
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.8rem)] leading-none text-paper">
            Welcome back, {profile.displayName.split(' ')[0]}.
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            {drafts.length === 0 && published.length === 0
              ? 'No stories yet. Start with a draft; sources and assets are checked before publication.'
              : `${drafts.length} draft${drafts.length === 1 ? '' : 's'} open, ${openChecks.length} published ${
                  openChecks.length === 1 ? 'story needs' : 'stories need'
                } a verification check.`}
          </p>
        </div>
        <Button href="/studio/new" variant="signal">
          <PenLine size={14} />
          New story
        </Button>
      </div>

      {backend === 'local' && (
        <div className="mt-5 border border-signal/30 bg-signal/[0.05] px-4 py-3">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-signal">
            Local development mode
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Articles persist to <code className="text-paper">.data/publishing.json</code> and render
            from there. Set <code className="text-paper">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code className="text-paper">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, then apply the
            migration in <code className="text-paper">supabase/migrations</code>, to use Postgres
            with row-level security. Nothing here claims to be production storage.
          </p>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="border border-line bg-panel/30 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                {kpi.label}
              </span>
              <kpi.icon size={13} className="text-signal/80" />
            </div>
            <p className="tnum mt-3 font-display text-[1.9rem] leading-none text-paper">
              {String(kpi.value).padStart(2, '0')}
            </p>
            <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              {kpi.meta}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section id="audience" className="scroll-mt-20 border border-line bg-panel/20 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Audience</h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Demo data
            </span>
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
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Where readers arrive
            </h2>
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
                  <div className="h-1 bg-signal/70" style={{ width: `${row.share}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Newsletter conversion
            </span>
            <span className="flex items-center gap-1 font-mono text-[9px] text-up">
              <TrendingUp size={10} /> 4.2%
            </span>
          </div>
        </section>
      </div>

      <section id="drafts" className="mt-4 scroll-mt-20 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Your stories
          </h2>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {articles.length} total
            </span>
            <Link
              href="/studio/new"
              className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal hover:text-paper"
            >
              + New
            </Link>
          </div>
        </div>

        {articles.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="font-display text-2xl text-paper">The desk is quiet.</p>
            <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
              Start a draft. Nothing is published until it has a headline, a standfirst, two
              sources and a linked asset.
            </p>
            <Button href="/studio/new" variant="primary" className="mt-5">
              Write the first story
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {['Story', 'Status', 'Verification', 'Updated', 'Words', ''].map((heading) => (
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
                {articles.map((article) => (
                  <tr
                    key={article.id}
                    className="group border-b border-line/70 last:border-0 hover:bg-panel/40"
                  >
                    <td className="max-w-[420px] px-4 py-3">
                      <Link
                        href={`/studio/new?draft=${article.id}`}
                        className="block truncate text-[12px] text-paper group-hover:text-signal"
                      >
                        {article.title}
                      </Link>
                      <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {article.category}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] ${statusTone[article.status]}`}
                      >
                        {statusLabel[article.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={article.verification} withTooltip={false} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[9px] text-faint">
                      {formatRelative(article.updatedAt)}
                    </td>
                    <td className="tnum px-4 py-3 font-mono text-[9px] text-muted">
                      {wordCount(article)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/studio/new?draft=${article.id}`}
                        className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint group-hover:text-signal"
                      >
                        Open <ArrowUpRight size={10} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
        <section id="verification" className="scroll-mt-20 border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Verification queue
            </h2>
            <span className="rounded-full border border-signal/30 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-signal">
              {openChecks.length} open
            </span>
          </div>
          {openChecks.length === 0 ? (
            <p className="px-4 py-8 text-center text-[11.5px] leading-relaxed text-faint">
              No published story is waiting on verification. Drafts are checked before they go
              live.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {openChecks.map((article) => (
                <li key={article.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/studio/new?draft=${article.id}`}
                      className="text-[11.5px] leading-snug text-paper hover:text-signal"
                    >
                      {article.title}
                    </Link>
                    <VerificationBadge status={article.verification} withTooltip={false} />
                  </div>
                  <div className="mt-2 flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    <span>{article.sources.length} sources attached</span>
                    <span>·</span>
                    <span>{article.assets.length} assets linked</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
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
                  <p className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                    {payout.hash}
                  </p>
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
            <Link
              href="/creators"
              className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal"
            >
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
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Latest published
            </h2>
            <Eye size={13} className="text-faint" />
          </div>
          {latest ? (
            <Link href={`/news/${latest.slug}`} className="group mt-3 block">
              <p className="font-display text-[1.25rem] leading-snug text-paper group-hover:text-signal">
                {latest.title}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {latest.verification} · {latest.sources.length} sources
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-up">
                  {latest.publishedAt ? formatRelative(latest.publishedAt) : 'Draft'}
                </span>
              </div>
            </Link>
          ) : (
            <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
              Publish a story and it appears here with its public verification state.
            </p>
          )}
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
          <Avatar author={{ initials: initialsFor(profile.displayName), name: profile.displayName }} size="sm" />
          <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            Signed in as {profile.email ?? `@${profile.username}`} ·{' '}
            {backend === 'supabase' ? 'Supabase' : 'Local dev'}
          </p>
        </div>
        <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          Audience and payout figures are illustrative
        </p>
      </div>
    </div>
  );
}
