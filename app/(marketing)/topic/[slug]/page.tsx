import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { PageHeader } from '@/components/site/page-header';
import { StoryRow } from '@/components/site/story-card';
import { Button } from '@/components/ui/button';
import { NewsletterForm } from '@/components/site/newsletter-form';
import { getEventSummaries } from '@/lib/events/public';
import { getPublishedStories } from '@/lib/publishing/public';
import { sponsoredFirst } from '@/lib/monetisation/public';
import { topicBySlug, topics } from '@/lib/content/topics';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const dynamicParams = true;

export function generateStaticParams() {
  return topics.map((topic) => ({ slug: topic.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = topicBySlug(slug);
  if (!topic) return buildMetadata({ title: 'Desk not found', path: `/topic/${slug}`, noIndex: true });

  return buildMetadata({
    title: topic.label,
    description: topic.description,
    path: `/topic/${topic.slug}`,
  });
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = topicBySlug(slug);
  if (!topic) notFound();

  const [allStories, eventSummaries] = await Promise.all([
    getPublishedStories(),
    getEventSummaries(),
  ]);
  const deskStories = sponsoredFirst(
    allStories.filter((story) => story.category === topic.category),
    'category_featured',
  );
  const relatedEvents = eventSummaries.filter(
    (event) =>
      event.category === topic.category ||
      deskStories.some((story) => story.eventSlug === event.slug),
  );
  const sourceCount = deskStories.reduce((sum, story) => sum + story.sources.length, 0);

  return (
    <>
      <PageHeader
        eyebrow={topic.label}
        index={String(topics.findIndex((entry) => entry.slug === topic.slug) + 1).padStart(2, '0')}
        title={
          <>
            {topic.label} desk.
            <br />
            <em className="italic text-signal">Context, not commentary.</em>
          </>
        }
        description={topic.description}
        aside={
          <dl className="grid grid-cols-3 gap-6 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
            {[
              { term: 'Reports', value: deskStories.length },
              { term: 'Events', value: relatedEvents.length },
              { term: 'Sources', value: sourceCount },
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

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-12 lg:py-14">
        <div>
          {deskStories.length > 0 ? (
            deskStories.map((story, index) => (
              <StoryRow key={story.slug} story={story} index={index} />
            ))
          ) : (
            <div className="border-y border-line py-16 text-center">
              <p className="font-display text-2xl text-paper">No reports on this desk yet.</p>
              <p className="mt-2 text-[12px] text-muted">
                The desk is open; the first published piece will appear here.
              </p>
              <Link
                href="/news"
                className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-signal hover:text-paper"
              >
                Browse the wire <ArrowUpRight size={12} />
              </Link>
            </div>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="border border-line bg-panel/30 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
                Related events
              </h2>
              <Link
                href="/events"
                className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint hover:text-signal"
              >
                All ↗
              </Link>
            </div>
            {relatedEvents.length > 0 ? (
              <ul className="mt-3 divide-y divide-line">
                {relatedEvents.slice(0, 3).map((event) => (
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
            ) : (
              <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
                No event record is attached to this desk yet.
              </p>
            )}
          </div>

          <div className="border border-line bg-panel/30 p-4">
            <NewsletterForm compact />
          </div>

          <div className="border border-line p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
              How we verify
            </p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Every report carries one of five states — verified, unverified, disputed, corrected or
              retracted — plus the sources behind it.
            </p>
            <Link
              href="/standards"
              className="link-underline mt-3 inline-flex items-center gap-1.5 text-[11px] text-paper"
            >
              Editorial standards <ArrowUpRight size={12} className="text-signal" />
            </Link>
          </div>

          <Button href="/studio" variant="outline" className="w-full">
            Publish on this desk
          </Button>
        </aside>
      </div>
    </>
  );
}
