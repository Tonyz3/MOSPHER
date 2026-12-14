import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  BarChart3,
  Coins,
  Eye,
  FileText,
  PenLine,
  ShieldCheck,
} from 'lucide-react';
import { AudienceChart } from '@/components/studio/audience-chart';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { listMyEvents } from '@/lib/events/repository';
import { formatRelative } from '@/lib/format';
import { getCreatorAnalytics } from '@/lib/publishing/analytics';
import { listMyArticles } from '@/lib/publishing/articles';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { publishingBackend } from '@/lib/publishing/config';
import type { Article, ArticleStatus } from '@/lib/publishing/types';

export const dynamic = 'force-dynamic';

const statusTone: Record<ArticleStatus, string> = {
  draft: 'text-faint border-line',
  pending_review: 'text-signal border-signal/40',
  published: 'text-up border-up/40',
  rejected: 'text-down border-down/40',
  archived: 'text-muted border-line',
  removed: 'text-down border-down/40',
};

const statusLabel: Record<ArticleStatus, string> = {
  draft: 'Draft',
  pending_review: 'In review',
  published: 'Published',
  rejected: 'Rejected',
  archived: 'Archived',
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

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });

const byPublished = (left: Article, right: Article) =>
  new Date(right.publishedAt ?? right.createdAt).getTime() -
  new Date(left.publishedAt ?? left.createdAt).getTime();

const byUpdated = (left: Article, right: Article) =>
  new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();

export default async function StudioPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio');

  const [articles, analytics, events] = await Promise.all([
    listMyArticles(),
    getCreatorAnalytics(),
    listMyEvents(),
  ]);
  const backend = publishingBackend();

  const published = articles.filter((article) => article.status === 'published').sort(byPublished);
  const drafts = articles
    .filter((article) => article.status === 'draft' || article.status === 'rejected')
    .sort(byUpdated);
  const inReview = articles.filter((article) => article.status === 'pending_review');
  const openChecks = published.filter(
    (article) =>
      article.verification === 'unverified' ||
      article.verification === 'disputed' ||
      article.sources.length < 2 ||
      article.assets.length === 0,
  );
  const corrections = articles.reduce((sum, article) => sum + article.corrections.length, 0);
  const trackedEvent = [...events].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  )[0];
  const recentDrafts = drafts.slice(0, 4);
  const mostRead = analytics.articles.filter((article) => article.views > 0).slice(0, 5);

  const firstWeek = analytics.daily.slice(0, 7).reduce((sum, day) => sum + day.views, 0);
  const secondWeek = analytics.daily.slice(7).reduce((sum, day) => sum + day.views, 0);
  const delta = firstWeek > 0 ? ((secondWeek - firstWeek) / firstWeek) * 100 : null;

  const kpis = [
    { label: 'Published', value: published.length, meta: 'Public on the wire', icon: FileText },
    { label: 'Drafts', value: drafts.length, meta: 'Private working copies', icon: PenLine },
    { label: 'Views · 14 days', value: analytics.totalViews, meta: 'Deduplicated daily reads', icon: Eye },
    { label: 'Events', value: events.length, meta: 'Records you contributed', icon: ShieldCheck },
  ];

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            {backend === 'supabase'
              ? 'MOSPHER cloud · secure storage'
              : 'Preview workspace · local storage'}
          </p>
          <h1 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.8rem)] leading-none text-paper">
            Welcome back, {profile.displayName.split(' ')[0]}.
          </h1>
          <p className="mt-2 text-[12.5px] text-muted">
            {articles.length === 0
              ? 'No publications yet. Start with a draft; sources and assets are checked before submission.'
              : `${published.length} published, ${drafts.length} draft${drafts.length === 1 ? '' : 's'}, ${inReview.length} in review. ${
                  analytics.tracking === 'unavailable'
                    ? 'Reader view tracking is not available right now.'
                    : analytics.hasData
                      ? `${analytics.uniqueReaders} unique readers recorded in the last 14 days.`
                      : 'No views recorded yet.'
                }`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button href="/studio/tokens" variant="outline">
            <Coins size={14} />
            Tokens &amp; launches
          </Button>
          {profile.role === 'editor' && (
            <Button href="/studio/review" variant="outline">
              <ShieldCheck size={14} />
              Review queue
            </Button>
          )}
          <Button href="/studio/new" variant="signal">
            <PenLine size={14} />
            New story
          </Button>
        </div>
      </div>

      {backend === 'local' && (
        <div className="mt-5 flex flex-col gap-1 border border-line bg-panel/25 px-3 py-2.5 text-[11px] leading-relaxed text-muted sm:flex-row sm:items-baseline sm:gap-3">
          <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.14em] text-signal">
            Preview
          </span>
          <p>
            This workspace keeps drafts, publications and view counts on this server. Nothing
            here is presented as production data. A MOSPHER cloud workspace keeps the same
            records across devices.
          </p>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="border border-line bg-panel/30 p-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                {kpi.label}
              </span>
              <kpi.icon size={13} className="text-signal/80" />
            </div>
            <p className="tnum mt-3 font-display text-[1.9rem] leading-none text-paper">
              {new Intl.NumberFormat('en-US').format(kpi.value)}
            </p>
            <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              {kpi.meta}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section id="audience" className="scroll-mt-20 border border-line bg-panel/20 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Audience</h2>
            <Link
              href="/studio/analytics"
              className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-faint hover:text-signal"
            >
              Full analytics <ArrowUpRight size={10} />
            </Link>
          </div>
          <div className="mt-4">
            <AudienceChart
              values={analytics.daily.map((day) => day.views)}
              labels={analytics.daily.map((day) => dayLabel(day.date))}
              delta={delta}
            />
          </div>
          {!analytics.hasData && (
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-faint">
              {analytics.tracking === 'unavailable'
                ? 'Reader view tracking is not available in this environment.'
                : 'No reader views have been recorded yet. Counts appear here once published articles are read.'}
            </p>
          )}
        </section>

        <section className="border border-line bg-panel/20 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Most read</h2>
            <BarChart3 size={13} className="text-faint" />
          </div>
          {mostRead.length === 0 ? (
            <p className="mt-5 text-[11.5px] leading-relaxed text-faint">
              No views recorded. This list is ordered by measured reads, never by an invented
              popularity score.
            </p>
          ) : (
            <ol className="mt-4 divide-y divide-line">
              {mostRead.map((article, index) => (
                <li key={article.articleId} className="flex items-start gap-3 py-3 first:pt-0">
                  <span className="tnum mt-0.5 font-mono text-[9px] text-faint">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <Link
                    href={`/news/${article.slug}`}
                    className="min-w-0 flex-1 text-[11.5px] leading-snug text-paper hover:text-signal"
                  >
                    {article.title}
                  </Link>
                  <span className="tnum font-mono text-[9px] text-muted">{article.views}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section id="drafts" className="scroll-mt-20 border border-line">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Recent publications
            </h2>
            <Link
              href="/studio/publications"
              className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal hover:text-paper"
            >
              Manage all
            </Link>
          </div>
          {published.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="font-display text-2xl text-paper">Nothing on the wire yet.</p>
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
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line">
                    {['Story', 'Type', 'Views', 'Published', ''].map((heading) => (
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
                  {published.slice(0, 6).map((article) => {
                    const stats = analytics.articles.find(
                      (entry) => entry.articleId === article.id,
                    );
                    return (
                      <tr
                        key={article.id}
                        className="group border-b border-line/70 last:border-0 hover:bg-panel/40"
                      >
                        <td className="max-w-[360px] px-4 py-3">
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
                        <td className="px-4 py-3 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                          {article.publicationType.replace('_', ' ')}
                        </td>
                        <td className="tnum px-4 py-3 font-mono text-[9px] text-muted">
                          {stats?.views ?? 0}
                        </td>
                        <td className="px-4 py-3 font-mono text-[9px] text-faint">
                          {formatRelative(article.publishedAt ?? article.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/news/${article.slug}`}
                            className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint group-hover:text-signal"
                          >
                            Read <ArrowUpRight size={10} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Recently edited
            </h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {drafts.length} draft{drafts.length === 1 ? '' : 's'}
            </span>
          </div>
          {recentDrafts.length === 0 ? (
            <p className="px-4 py-8 text-[11.5px] leading-relaxed text-faint">
              No drafts. New work starts in the editor and stays private until you submit it.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {recentDrafts.map((article) => (
                <li key={article.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/studio/new?draft=${article.id}`}
                      className="text-[11.5px] leading-snug text-paper hover:text-signal"
                    >
                      {article.title || 'Untitled draft'}
                    </Link>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] ${statusTone[article.status]}`}
                    >
                      {statusLabel[article.status]}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    <span>{formatRelative(article.updatedAt)}</span>
                    <span>·</span>
                    <span>{wordCount(article)} words</span>
                    <span>·</span>
                    <span>{article.sources.length} sources</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line px-4 py-2.5">
            <Link
              href="/studio/publications?status=draft"
              className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal"
            >
              All drafts <ArrowUpRight size={10} />
            </Link>
          </div>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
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
              {openChecks.slice(0, 4).map((article) => (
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

        <section className="border border-line bg-panel/20 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Latest event record
            </h2>
            <span className="h-1 w-1 animate-blink rounded-full bg-signal" />
          </div>
          {trackedEvent ? (
            <Link href={`/events/${trackedEvent.slug}`} className="group mt-3 block">
              <p className="font-display text-[1.25rem] leading-snug text-paper group-hover:text-signal">
                {trackedEvent.title}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {trackedEvent.timeline.length} entries · {trackedEvent.verification}
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal">
                  {trackedEvent.state}
                </span>
              </div>
            </Link>
          ) : (
            <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
              No event record is open. Create one from the event desk.
            </p>
          )}
          <Link
            href="/studio/events"
            className="mt-3 inline-flex items-center gap-1.5 border-t border-line pt-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-signal"
          >
            Event desk <ArrowUpRight size={10} />
          </Link>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex items-center gap-2">
          <Avatar
            author={{ initials: initialsFor(profile.displayName), name: profile.displayName }}
            size="sm"
          />
          <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            Signed in as {profile.email ?? `@${profile.username}`} ·{' '}
            {backend === 'supabase' ? 'MOSPHER cloud' : 'Preview'}
          </p>
        </div>
        <div className="flex items-center gap-4 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          <span>{corrections} corrections</span>
          <Link href={`/creators/${profile.username}`} className="hover:text-signal">
            Public profile ↗
          </Link>
        </div>
      </div>
    </div>
  );
}
