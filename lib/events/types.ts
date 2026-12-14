import type { ArticleToken } from '@/lib/publishing/types';
import type { StoryCategory } from '@/lib/types';

/**
 * Events are editorial records, not market signals. An event groups the
 * reporting, the dated entries and the assets behind a developing situation.
 *
 * The verification vocabulary is deliberately separate from the story
 * vocabulary: an event can be under review while its linked reporting is
 * verified, and no state is ever inferred from token price, volume or market
 * activity.
 */
export type EventState = 'ongoing' | 'completed';

export type EventVerification =
  | 'unverified'
  | 'under_review'
  | 'verified'
  | 'disputed'
  | 'corrected';

export type EventTimelineKind = 'original' | 'follow_up' | 'correction' | 'update';

export interface EventTimelineEntry {
  id: string;
  /** UTC instant the entry describes. */
  at: string;
  kind: EventTimelineKind;
  title: string;
  note: string;
  /** Public slug of a linked publication, when the entry refers to one. */
  publicationSlug?: string;
  createdAt: string;
}

export interface EventCreator {
  id: string;
  displayName: string;
  username: string;
}

/** A persisted event. Fixture events are adapted into the same shape. */
export interface PublishingEvent {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: StoryCategory;
  state: EventState;
  verification: EventVerification;
  openedAt: string;
  closedAt?: string;
  /** Tracked CoinGecko asset symbols (BTC, ETH, SOL, …). */
  assets: string[];
  /** Server-verified SPL mints attached to the event. */
  tokens: ArticleToken[];
  /** Published story slugs linked to the event. */
  relatedSlugs: string[];
  timeline: EventTimelineEntry[];
  creator: EventCreator;
  createdAt: string;
  updatedAt: string;
  /** Present on the public projection; absent on raw persisted records. */
  source?: 'persisted' | 'fixture';
}

export interface EventTimelineInput {
  at: string;
  kind: EventTimelineKind;
  title: string;
  note?: string;
  publicationSlug?: string;
}

export interface EventInput {
  title: string;
  description: string;
  category: StoryCategory;
  state: EventState;
  verification: EventVerification;
  openedAt: string;
  closedAt?: string;
  assets: string[];
  relatedSlugs: string[];
  /** Initial timeline entries. Later updates use the timeline endpoint. */
  timeline: EventTimelineInput[];
}

/** Compact shape passed to the client-side event explorer. */
export interface EventSummary {
  slug: string;
  title: string;
  description: string;
  category: StoryCategory;
  state: EventState;
  verification: EventVerification;
  openedAt: string;
  updatedAt: string;
  assets: string[];
  timelineCount: number;
  relatedCount: number;
  sourceCount: number;
  tokenCount: number;
  source: 'persisted' | 'fixture';
}
