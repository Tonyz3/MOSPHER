import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { PageHeader } from '@/components/site/page-header';
import { Button } from '@/components/ui/button';
import { eventStatusMeta } from '@/lib/verification';
import { events } from '@/lib/content/events';
import { storyBySlug } from '@/lib/content/stories';
import { formatDate, formatDateTime } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Event tracker',
  description:
    'A dated, sourced record of the events behind the headlines. Every developing story, grouped and kept honest after the news cycle moves on.',
  path: '/events',
});

const statusTone = {
  developing: 'border-signal/40 text-signal',
  confirmed: 'border-up/40 text-up',
  resolved: 'border-line-strong text-paper',
  disputed: 'border-down/40 text-down',
} as const;

export default function EventsPage() {
  const totalEntries = events.reduce((sum, event) => sum + event.timeline.length, 0);
  const totalSources = events.reduce((sum, event) => sum + event.sourceCount, 0);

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
        description="A story is a moment. An event is the thread. Each record below collects the dated entries, the reporting and the sources behind a developing situation."
        aside={
          <dl className="grid grid-cols-3 gap-6 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {[
              { term: 'Events', value: events.length },
              { term: 'Entries', value: totalEntries },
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

      <div className="shell grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12 lg:py-14">
        <div className="space-y-8">
          {events.map((event, index) => {
            const meta = eventStatusMeta[event.status];
            const linkedStories = event.stories
              .map((slug) => storyBySlug(slug))
              .filter((story): story is NonNullable<typeof story> => Boolean(story));

            return (
              <article
                key={event.slug}
                id={event.slug}
                className="scroll-mt-28 border border-line bg-panel/20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] ${statusTone[event.status]}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                      {String(index + 1).padStart(2, '0')} / {event.timeline.length} entries
                    </span>
                  </div>
                  <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                    Opened {formatDate(event.openedAt)}
                  </span>
                </div>

                <div className="px-5 py-5">
                  <h2 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] leading-[1.05] text-paper">
                    {event.title}
                  </h2>
                  <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-muted">{event.summary}</p>

                  <ol className="mt-6 space-y-0">
                    {event.timeline.map((entry, entryIndex) => (
                      <li key={`${event.slug}-${entry.date}-${entryIndex}`} className="relative flex gap-4 pb-5 last:pb-0">
                        <div className="flex flex-col items-center">
                          <span
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                              entryIndex === 0 ? 'bg-signal' : 'bg-line-strong'
                            }`}
                            aria-hidden="true"
                          />
                          {entryIndex < event.timeline.length - 1 && (
                            <span className="mt-1 w-px flex-1 bg-line" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 pb-1">
                          <div className="flex flex-wrap items-baseline gap-x-3">
                            <time
                              dateTime={entry.date}
                              className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-faint"
                            >
                              {formatDateTime(entry.date)}
                            </time>
                            <span className="text-[12.5px] font-medium text-paper">{entry.label}</span>
                          </div>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{entry.note}</p>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {event.assets.map((asset) => (
                        <Link key={asset} href={`/markets/${asset.toLowerCase()}`} className="chip">
                          {asset}
                        </Link>
                      ))}
                      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                        {event.sourceCount} sources
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {linkedStories.map((story) => (
                        <Link
                          key={story.slug}
                          href={`/news/${story.slug}`}
                          className="group inline-flex items-center gap-1 text-[11px] text-paper-dim hover:text-signal"
                        >
                          {story.title}
                          <ArrowUpRight size={11} className="opacity-50" />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="border border-line bg-panel/30 p-4">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">How events work</h2>
            <ul className="mt-3 space-y-3 text-[11.5px] leading-relaxed text-muted">
              <li>
                <span className="text-paper">Entries are dated.</span> Each update carries a UTC
                timestamp and is added to the timeline, not written over it.
              </li>
              <li>
                <span className="text-paper">State describes the record.</span> Developing means new
                information is still arriving. Confirmed means the core facts are established.
              </li>
              <li>
                <span className="text-paper">Sources stay attached.</span> Entries reference the
                reporting and material behind them.
              </li>
            </ul>
            <Link href="/standards" className="link-underline mt-4 inline-block text-[11px] text-paper">
              Full editorial standards ↗
            </Link>
          </div>

          <div className="border border-line p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">Tip us off</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Working on a story we should be tracking? Send the material and the date.
            </p>
            <Button href="/contact" variant="outline" className="mt-4 w-full">
              Contact the desk
            </Button>
          </div>
        </aside>
      </div>
    </>
  );
}
