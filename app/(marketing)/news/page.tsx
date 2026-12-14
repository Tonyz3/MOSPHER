import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { NewsExplorer } from '@/components/news/news-explorer';
import { NewsletterForm } from '@/components/site/newsletter-form';
import { PageHeader } from '@/components/site/page-header';
import { Button } from '@/components/ui/button';
import { getEventSummaries } from '@/lib/events/public';
import { getPublishedStories } from '@/lib/publishing/public';
import { sponsoredFirst } from '@/lib/monetisation/public';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'The Wire',
  description:
    'Independent crypto reporting from the MOSPHER desk. Every story carries a verification state, a source trail and the market context attached.',
  path: '/news',
});

export const dynamic = 'force-dynamic';

export default async function NewsPage() {
  const [stories, eventSummaries] = await Promise.all([
    getPublishedStories(),
    getEventSummaries(),
  ]);
  const totalSources = stories.reduce((sum, story) => sum + story.sources.length, 0);
  const orderedStories = sponsoredFirst(stories, 'newsroom_featured');

  return (
    <>
      <PageHeader
        eyebrow="The Wire"
        index="01"
        title={
          <>
            Every story.
            <br />
            <em className="italic text-signal">With its receipts.</em>
          </>
        }
        description="Reports, briefs and analysis from the MOSPHER desk. Filter by desk, search the archive, or follow the events behind the headlines."
        aside={
          <dl className="grid grid-cols-3 gap-6 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {[
              { term: 'Stories', value: stories.length },
              { term: 'Events', value: eventSummaries.length },
              { term: 'Sources', value: totalSources },
            ].map((stat) => (
              <div key={stat.term}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">{stat.term}</dt>
                <dd className="tnum mt-1.5 font-display text-3xl leading-none text-paper">
                  {String(stat.value).padStart(2, '0')}
                </dd>
              </div>
            ))}
          </dl>
        }
      />

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-12 lg:py-14">
        <NewsExplorer stories={orderedStories} />

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="border border-line bg-panel/30 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Open events</h2>
              <Link href="/events" className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint hover:text-signal">
                All ↗
              </Link>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {eventSummaries.slice(0, 3).map((event) => (
                <li key={event.slug}>
                  <Link href={`/events/${event.slug}`} className="group block py-3">
                    <p className="text-[12px] leading-snug text-paper-dim group-hover:text-signal">
                      {event.title}
                    </p>
                    <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      {event.state} · {event.timelineCount} entries
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-line bg-panel/30 p-4">
            <NewsletterForm compact />
          </div>

          <div className="border border-line p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">How we verify</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Every report carries a state — verified, unverified, disputed, corrected or retracted
              — plus the sources behind it.
            </p>
            <Link href="/standards" className="link-underline mt-3 inline-flex items-center gap-1.5 text-[11px] text-paper">
              Editorial standards <ArrowUpRight size={12} className="text-signal" />
            </Link>
          </div>

          <Button href="/studio" variant="outline" className="w-full">
            Publish with MOSPHER
          </Button>
        </aside>
      </div>
    </>
  );
}
