import { cache } from 'react';
import { fixtureEvents } from '@/lib/events/fixtures';
import {
  getPersistedEventBySlug,
  listPersistedEvents,
} from '@/lib/events/repository';
import type { EventSummary, PublishingEvent } from '@/lib/events/types';
import { getPublishedStories } from '@/lib/publishing/public';
import type { Source, Story } from '@/lib/types';

/**
 * Public event reads.
 *
 * Persisted events take precedence over the editorial fixtures. Fixtures remain
 * in the feed so the publication keeps its existing record, and new events
 * appear alongside them without a migration step.
 */

const byUpdatedDesc = (left: PublishingEvent, right: PublishingEvent) =>
  new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();

export const getEvents = cache(async (): Promise<PublishingEvent[]> => {
  const persisted = await listPersistedEvents();
  const seen = new Set(persisted.map((event) => event.slug));
  const merged = [
    ...persisted,
    ...fixtureEvents.filter((event) => !seen.has(event.slug)),
  ];
  return merged.sort(byUpdatedDesc);
});

export const getEventBySlug = cache(
  async (slug: string): Promise<PublishingEvent | undefined> => {
    const persisted = await getPersistedEventBySlug(slug);
    if (persisted) return persisted;
    return fixtureEvents.find((event) => event.slug === slug);
  },
);

/** Published stories attached to an event, by explicit slug or article link. */
export const getEventRelatedStories = async (event: PublishingEvent): Promise<Story[]> => {
  const all = await getPublishedStories();
  return all
    .filter(
      (story) =>
        event.relatedSlugs.includes(story.slug) || story.eventSlug === event.slug,
    )
    .sort((left, right) => {
      const leftDate = new Date(left.publishedAt).getTime();
      const rightDate = new Date(right.publishedAt).getTime();
      return rightDate - leftDate;
    });
};

/** Deduplicated source trail drawn from the event's linked reporting. */
export const getEventSources = (stories: Story[]): Source[] => {
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const story of stories) {
    for (const source of story.sources) {
      const key = source.url ?? `${source.publisher}|${source.title}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sources.push(source);
    }
  }
  return sources;
};

export const eventToSummary = (
  event: PublishingEvent,
  relatedStories: Story[],
): EventSummary => ({
  slug: event.slug,
  title: event.title,
  description: event.description,
  category: event.category,
  state: event.state,
  verification: event.verification,
  openedAt: event.openedAt,
  updatedAt: event.updatedAt,
  assets: event.assets,
  timelineCount: event.timeline.length,
  relatedCount: relatedStories.length,
  sourceCount: getEventSources(relatedStories).length,
  tokenCount: event.tokens.length,
  source: event.source ?? 'persisted',
});

export const getEventSummaries = cache(async (): Promise<EventSummary[]> => {
  const events = await getEvents();
  const stories = await getPublishedStories();
  return events.map((event) =>
    eventToSummary(
      event,
      stories.filter(
        (story) =>
          event.relatedSlugs.includes(story.slug) || story.eventSlug === event.slug,
      ),
    ),
  );
});

/** Events attached to a given story, used by the article page. */
export const getEventsForStory = async (story: Story): Promise<PublishingEvent[]> => {
  const events = await getEvents();
  return events.filter(
    (event) =>
      event.slug === story.eventSlug || event.relatedSlugs.includes(story.slug),
  );
};
