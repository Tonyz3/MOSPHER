import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { EventExplorer } from '@/components/events/event-explorer';
import {
  EventStateBadge,
  EventVerificationBadge,
} from '@/components/events/event-badges';
import { PageHeader } from '@/components/site/page-header';
import { Button } from '@/components/ui/button';
import { getEventSummaries } from '@/lib/events/public';
import { eventVerificationMeta } from '@/lib/events/verification';
import { formatDate } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';
import type { EventSummary } from '@/lib/events/types';

export const metadata = buildMetadata({
  title: 'Event tracker',
  description:
    'A dated, sourced record of the events behind the headlines. Every developing story, grouped and kept honest after the news cycle moves on.',
  path: '/events',
});

export const dynamic = 'force-dynamic';

const pickHighlights = (events: EventSummary[]) => {
  const recent = events[0];
  const ongoing = [...events]
    .filter((event) => event.state === 'ongoing')
    .sort(
      (left, right) =>
        new Date(left.openedAt).getTime() - new Date(right.openedAt).getTime(),
    )[0];
  const important = [...events].sort((left, right) => {
    const score = (event: EventSummary) =>
      (event.verification === 'disputed' ? 4 : 0) +
      (event.verification === 'under_review' ? 3 : 0) +
      (event.verification === 'verified' ? 2 : 0) +
      event.sourceCount +
      event.timelineCount;
    return score(right) - score(left);
  })[0];

  const chosen: { label: string; event: EventSummary }[] = [];
  const add = (label: string, event: EventSummary | undefined) => {
    if (!event) return;
    if (chosen.some((candidate) => candidate.event.slug === event.slug)) return;
    chosen.push({ label, event });
  };
  add('Latest update', recent);
  add('Longest running', ongoing);
  add('Desk priority', important);
  return chosen;
};

export default async function EventsPage() {
  const events = await getEventSummaries();
  const ongoing = events.filter((event) => event.state === 'ongoing').length;
  const totalEntries = events.reduce((sum, event) => sum + event.timelineCount, 0);
  const totalSources = events.reduce((sum, event) => sum + event.sourceCount, 0);
  const highlights = pickHighlights(events);

  return (
    <>
      <PageHeader
        eyebrow="Event tracker"
        index="03"
        title={
          <>
            The record,
            <br />
            <em className="italic text-signal">as it develops.</em>
          </>
        }
        description="A story is a moment. An event is the thread. Each record below collects the dated entries, the reporting, the sources and the assets behind a developing situation."
        aside={
          <dl className="grid grid-cols-4 gap-4 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {[
              { term: 'Events', value: events.length },
              { term: 'Ongoing', value: ongoing },
              { term: 'Entries', value: totalEntries },
              { term: 'Sources', value: totalSources },
            ].map((stat) => (
              <div key={stat.term}>
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                  {stat.term}
                </dt>
                <dd className="tnum mt-1.5 font-display text-3xl leading-none text-paper">
                  {String(stat.value).padStart(2, '0')}
                </dd>
              </div>
            ))}
          </dl>
        }
      />

      <div className="shell py-10 lg:py-14">
        {highlights.length > 0 && (
          <section aria-labelledby="highlights-heading">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2
                id="highlights-heading"
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper"
              >
                On the record now
              </h2>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                Recent · ongoing · priority
              </span>
            </div>
            <div
              className={`mt-4 grid grid-cols-1 gap-px bg-line ${
                highlights.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
              }`}
            >
              {highlights.map(({ label, event }) => (
                <Link
                  key={event.slug}
                  href={`/events/${event.slug}`}
                  className="group flex flex-col bg-ink p-5 transition-colors hover:bg-panel/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-signal">
                      {label}
                    </span>
                    <EventStateBadge state={event.state} />
                  </div>
                  <h3 className="mt-3 max-w-[28ch] text-balance font-display text-[1.3rem] leading-[1.08] text-paper group-hover:text-signal">
                    {event.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted">
                    {event.description}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                    <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      Updated {formatDate(event.updatedAt)}
                    </span>
                    <EventVerificationBadge
                      status={event.verification}
                      withTooltip={false}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
          <div>
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper">
                All events
              </h2>
              <Link
                href="/news"
                className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-faint hover:text-signal"
              >
                Browse the wire <ArrowUpRight size={10} />
              </Link>
            </div>
            <div className="mt-4">
              <EventExplorer events={events} />
            </div>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="border border-line bg-panel/30 p-4">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
                How events work
              </h2>
              <ul className="mt-3 space-y-3 text-[11.5px] leading-relaxed text-muted">
                <li>
                  <span className="text-paper">Entries are dated.</span> Each update carries a UTC
                  timestamp and is added to the timeline, not written over it.
                </li>
                <li>
                  <span className="text-paper">State describes the record.</span> Ongoing means new
                  information is still arriving. Completed means the record has a documented
                  conclusion.
                </li>
                <li>
                  <span className="text-paper">Verification is separate.</span> Unverified, under
                  review, verified, disputed and corrected describe the editorial record — never
                  the price.
                </li>
                <li>
                  <span className="text-paper">Sources stay attached.</span> Entries reference the
                  reporting and material behind them.
                </li>
              </ul>
              <Link
                href="/standards"
                className="link-underline mt-4 inline-block text-[11px] text-paper"
              >
                Full editorial standards ↗
              </Link>
            </div>

            <div className="border border-line p-4">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                Verification states
              </h2>
              <dl className="mt-3 divide-y divide-line/70">
                {(
                  Object.keys(eventVerificationMeta) as (keyof typeof eventVerificationMeta)[]
                ).map((key) => (
                  <div key={key} className="py-2.5">
                    <dt>
                      <EventVerificationBadge status={key} withTooltip={false} />
                    </dt>
                    <dd className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                      {eventVerificationMeta[key].description}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="border border-line p-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                Tip us off
              </p>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                Working on a story we should be tracking? Send the material and the date.
              </p>
              <Button href="/contact" variant="outline" className="mt-4 w-full">
                Contact the desk
              </Button>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
