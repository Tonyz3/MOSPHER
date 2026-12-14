import { events as fixtureRecords } from '@/lib/content/events';
import type {
  EventState,
  EventTimelineEntry,
  EventTimelineKind,
  EventVerification,
  PublishingEvent,
} from '@/lib/events/types';
import type { StoryCategory } from '@/lib/types';

/**
 * The existing editorial fixtures are adapted into the persisted event shape so
 * every surface — the tracker, the detail page, the homepage and search — can
 * use one API. Fixture events are read-only and labelled as fixtures; creators
 * can add new events without touching this file.
 */

const categoryBySlug: Record<string, StoryCategory> = {
  'december-macro-window': 'Markets',
  'solana-consumer-stack': 'Solana',
  'disclosure-framework': 'Regulation',
  'lending-risk-rebuild': 'DeFi',
  'creator-rails': 'Creators',
};

const stateFor = (status: string): EventState =>
  status === 'resolved' ? 'completed' : 'ongoing';

const verificationFor = (status: string): EventVerification => {
  switch (status) {
    case 'confirmed':
    case 'resolved':
      return 'verified';
    case 'disputed':
      return 'disputed';
    default:
      return 'under_review';
  }
};

const kindFor = (label: string, index: number, total: number): EventTimelineKind => {
  if (/correction/i.test(label)) return 'correction';
  if (index === total - 1) return 'original';
  return 'update';
};

const creator = {
  id: 'mospher-desk',
  displayName: 'MOSPHER desk',
  username: 'mospher',
} as const;

const timelineFor = (slug: string, entries: { date: string; label: string; note: string }[]) =>
  entries.map((entry, index): EventTimelineEntry => ({
    id: `fixture-${slug}-${index}`,
    at: entry.date,
    kind: kindFor(entry.label, index, entries.length),
    title: entry.label,
    note: entry.note,
    createdAt: entry.date,
  }));

export const fixtureEvents: PublishingEvent[] = fixtureRecords.map((event) => {
  const timeline = timelineFor(event.slug, event.timeline);
  const updatedAt =
    timeline.reduce(
      (latest, entry) => (entry.at > latest ? entry.at : latest),
      event.openedAt,
    ) || event.openedAt;

  return {
    id: `fixture-${event.slug}`,
    slug: event.slug,
    title: event.title,
    description: event.summary,
    category: categoryBySlug[event.slug] ?? 'Markets',
    state: stateFor(event.status),
    verification: verificationFor(event.status),
    openedAt: event.openedAt,
    assets: event.assets,
    tokens: [],
    relatedSlugs: event.stories,
    timeline,
    creator,
    createdAt: event.openedAt,
    updatedAt,
    source: 'fixture',
  };
});
