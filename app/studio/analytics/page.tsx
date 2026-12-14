import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AudienceChart } from '@/components/studio/audience-chart';
import { getCreatorAnalytics } from '@/lib/publishing/analytics';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { formatRelative } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Creator analytics',
  path: '/studio/analytics',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });

const weekLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });

export default async function StudioAnalyticsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/analytics');

  const analytics = await getCreatorAnalytics();
  const maxFrequency = Math.max(1, ...analytics.frequency.map((week) => week.count));
  const mostRead = analytics.articles.filter((article) => article.views > 0);

  const totals = [
    { label: 'Views', value: analytics.totalViews, meta: 'Deduplicated daily reads' },
    { label: 'Unique readers', value: analytics.uniqueReaders, meta: 'Distinct daily hashes' },
    { label: 'Articles read', value: analytics.trackedArticles, meta: 'With at least one view' },
    { label: 'Event records', value: analytics.eventContributions, meta: 'Created by you' },
  ];

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">Analytics</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            Measured, not estimated.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Every figure below comes from recorded reading events. There are no modelled audiences,
            inferred payouts or popularity scores.
          </p>
        </div>
        <Link
          href="/studio/publications"
          className="font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
        >
          Manage publications ↗
        </Link>
      </div>

      {analytics.tracking === 'unavailable' && (
        <div className="mt-5 border border-signal/30 bg-signal/[0.05] px-4 py-3">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-signal">
            Tracking unavailable
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Read tracking is not available in this environment. Analytics stay empty rather than
            illustrative, and no audience figures are estimated.
          </p>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {totals.map((total) => (
          <div key={total.label} className="border border-line bg-panel/30 p-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              {total.label}
            </p>
            <p className="tnum mt-3 font-display text-[1.9rem] leading-none text-paper">
              {new Intl.NumberFormat('en-US').format(total.value)}
            </p>
            <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
              {total.meta}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <section className="border border-line bg-panel/20 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Recent performance
            </h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Last 14 UTC days
            </span>
          </div>
          <div className="mt-4">
            <AudienceChart
              values={analytics.daily.map((day) => day.views)}
              labels={analytics.daily.map((day) => dayLabel(day.date))}
            />
          </div>
          {!analytics.hasData && (
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-faint">
              No views recorded yet. Counts appear after readers open a published article.
            </p>
          )}
        </section>

        <section className="border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Publishing frequency
            </h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              8 weeks
            </span>
          </div>
          <div className="p-4">
            <div className="flex h-28 items-end gap-1.5">
              {analytics.frequency.map((week) => (
                <div
                  key={week.weekStart}
                  className="flex flex-1 flex-col justify-end"
                  title={`Week of ${weekLabel(week.weekStart)}: ${week.count}`}
                >
                  <div
                    className="w-full bg-signal/60"
                    style={{ height: `${Math.max(4, (week.count / maxFrequency) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              <span>{analytics.frequency[0] ? weekLabel(analytics.frequency[0].weekStart) : '—'}</span>
              <span>This week</span>
            </div>
            <p className="mt-3 border-t border-line pt-3 text-[10.5px] leading-relaxed text-faint">
              Published articles per week. Drafts are excluded.
            </p>
          </div>
        </section>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <section className="border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Views per publication
            </h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {analytics.articles.length} published
            </span>
          </div>
          {analytics.articles.length === 0 ? (
            <p className="px-4 py-10 text-center text-[11.5px] leading-relaxed text-faint">
              Nothing published yet, so there is nothing to measure.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line">
                    {['Publication', 'Views', 'Readers', 'Last read'].map((heading) => (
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
                  {analytics.articles.map((article) => (
                    <tr key={article.articleId} className="border-b border-line/70 last:border-0">
                      <td className="max-w-[340px] px-4 py-3">
                        <Link
                          href={`/news/${article.slug}`}
                          className="block truncate text-[11.5px] text-paper hover:text-signal"
                        >
                          {article.title}
                        </Link>
                      </td>
                      <td className="tnum px-4 py-3 font-mono text-[10px] text-paper">
                        {article.views}
                      </td>
                      <td className="tnum px-4 py-3 font-mono text-[10px] text-muted">
                        {article.uniqueReaders}
                      </td>
                      <td className="px-4 py-3 font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint">
                        {article.lastViewedAt ? formatRelative(article.lastViewedAt) : 'Never'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="border border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Most read
            </h2>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              By measured views
            </span>
          </div>
          {mostRead.length === 0 ? (
            <p className="px-4 py-8 text-[11.5px] leading-relaxed text-faint">
              No views recorded yet.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {mostRead.slice(0, 5).map((article, index) => (
                <li key={article.articleId} className="flex items-start gap-3 px-4 py-3">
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

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="border border-line">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Categories
            </h2>
          </div>
          {analytics.categories.length === 0 ? (
            <p className="px-4 py-8 text-[11.5px] text-faint">No published categories yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {analytics.categories.map((category) => (
                <li
                  key={category.category}
                  className="flex items-center justify-between px-4 py-2.5"
                >
                  <span className="text-[11.5px] text-paper-dim">{category.category}</span>
                  <span className="tnum font-mono text-[9px] text-faint">{category.count}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-line bg-panel/20 p-4">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            How views are counted
          </h2>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            The server stores a salted hash of the reader&apos;s IP address and user agent for one
            UTC day. Raw addresses are never stored. A repeat visit from the same reader on the
            same day is one view; unique readers are distinct hashes.
          </p>
          <p className="mt-3 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            Automated agents and preview crawlers are ignored
          </p>
        </section>
      </div>
    </div>
  );
}
