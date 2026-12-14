import Link from 'next/link';
import { ArrowUpRight, PenLine } from 'lucide-react';
import {
  EventStateBadge,
  EventVerificationBadge,
} from '@/components/events/event-badges';
import { listMyEvents } from '@/lib/events/repository';
import { formatDate } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Event desk',
  path: '/studio/events',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function StudioEventsPage() {
  const events = await listMyEvents();

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">Events</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.7rem,3vw,2.2rem)] leading-none text-paper">
            The event desk.
          </h1>
          <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-muted">
            Open a record, link the reporting and keep the timeline append-only. Events you create
            are public immediately and remain yours to edit.
          </p>
        </div>
        <Link href="/studio/events/new" className="btn btn-signal h-9 px-3 text-[11px]">
          <PenLine size={13} /> New event
        </Link>
      </div>

      <div className="mt-6 border border-line">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
            Your records
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        {events.length === 0 ? (
          <div className="px-4 py-14 text-center">
            <p className="font-display text-2xl text-paper">No event records yet.</p>
            <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
              Create the first record, then add dated entries as the situation develops. Fixture
              events from the archive are read-only and stay visible on the public tracker.
            </p>
            <Link href="/studio/events/new" className="btn btn-outline mt-5">
              <PenLine size={13} /> Create an event
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {events.map((event) => (
              <li key={event.id}>
                <Link
                  href={`/studio/events/${event.id}`}
                  className="group grid grid-cols-1 gap-3 px-4 py-4 transition-colors hover:bg-panel/40 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <EventStateBadge state={event.state} />
                      <EventVerificationBadge status={event.verification} withTooltip={false} />
                      <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                        {event.category} · updated {formatDate(event.updatedAt)}
                      </span>
                    </div>
                    <p className="mt-2 truncate font-display text-[1.2rem] leading-snug text-paper group-hover:text-signal">
                      {event.title}
                    </p>
                    <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                      {event.timeline.length} entries · {event.relatedSlugs.length} reports ·{' '}
                      {event.tokens.length} tokens
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint group-hover:text-signal">
                    Edit record <ArrowUpRight size={12} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
