import { ASSET_META } from '@/lib/content/assets';
import { storyCategories } from '@/lib/content/stories';
import { PublishingError } from '@/lib/publishing/errors';
import { slugify } from '@/lib/publishing/validation';
import type {
  EventInput,
  EventState,
  EventTimelineInput,
  EventTimelineKind,
  EventVerification,
} from '@/lib/events/types';
import type { StoryCategory } from '@/lib/types';

const allowedCategories = storyCategories.filter(
  (category): category is StoryCategory => category !== 'All',
);

const allowedStates: EventState[] = ['ongoing', 'completed'];
const allowedVerifications: EventVerification[] = [
  'unverified',
  'under_review',
  'verified',
  'disputed',
  'corrected',
];
const allowedTimelineKinds: EventTimelineKind[] = [
  'original',
  'follow_up',
  'correction',
  'update',
];

const assetSymbols = new Set(ASSET_META.map((asset) => asset.symbol));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const string = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const isoDate = (value: unknown) => {
  const raw = string(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const cleanSlug = (value: unknown) => {
  const raw = string(value).toLowerCase();
  if (!raw) return '';
  return slugify(raw);
};

const readTimelineEntry = (
  item: unknown,
  fields: Record<string, string>,
  keyPrefix: string,
): EventTimelineInput | null => {
  if (!isRecord(item)) {
    fields[keyPrefix] = 'Each timeline entry must be an object.';
    return null;
  }
  const at = isoDate(item.at);
  const kind = string(item.kind);
  const title = string(item.title);
  const note = string(item.note);
  const publicationSlug = cleanSlug(item.publicationSlug);

  if (!at) fields[`${keyPrefix}.at`] = 'Use a valid date and time.';
  if (!allowedTimelineKinds.includes(kind as EventTimelineKind)) {
    fields[`${keyPrefix}.kind`] = 'Choose original, follow-up, correction or update.';
  }
  if (title.length < 3) fields[`${keyPrefix}.title`] = 'Give the entry a short title.';
  if (title.length > 160) fields[`${keyPrefix}.title`] = 'Keep the entry title under 160 characters.';
  if (note.length > 600) fields[`${keyPrefix}.note`] = 'Keep the note under 600 characters.';

  if (!at || !allowedTimelineKinds.includes(kind as EventTimelineKind) || title.length < 3) {
    return null;
  }

  return {
    at,
    kind: kind as EventTimelineKind,
    title,
    ...(note ? { note } : {}),
    ...(publicationSlug && slugPattern.test(publicationSlug) ? { publicationSlug } : {}),
  };
};

export function validateEventInput(payload: unknown): EventInput {
  if (!isRecord(payload)) {
    throw new PublishingError('VALIDATION', 'Send the event as a JSON object.');
  }

  const fields: Record<string, string> = {};
  const title = string(payload.title);
  const description = string(payload.description);
  const category = string(payload.category);
  const state = string(payload.state);
  const verification = string(payload.verification);
  const openedAt = isoDate(payload.openedAt);
  const closedAt = isoDate(payload.closedAt);

  if (title.length < 8) fields.title = 'Event titles need at least 8 characters.';
  if (title.length > 140) fields.title = 'Keep the event title under 140 characters.';
  if (description.length < 30) fields.description = 'Describe the event in at least 30 characters.';
  if (description.length > 800) fields.description = 'Keep the description under 800 characters.';
  if (!allowedCategories.includes(category as StoryCategory)) {
    fields.category = 'Choose one of the publication desks.';
  }
  if (!allowedStates.includes(state as EventState)) {
    fields.state = 'Choose ongoing or completed.';
  }
  if (!allowedVerifications.includes(verification as EventVerification)) {
    fields.verification = 'Choose a valid event verification state.';
  }
  if (!openedAt) {
    fields.openedAt = 'Choose the date the event opened.';
  }
  if (state === 'completed') {
    if (!closedAt) {
      fields.closedAt = 'A completed event needs a closing date.';
    } else if (openedAt && new Date(closedAt).getTime() < new Date(openedAt).getTime()) {
      fields.closedAt = 'The closing date cannot be before the opening date.';
    }
  }

  const rawAssets = Array.isArray(payload.assets) ? payload.assets : [];
  const assets = [...new Set(rawAssets.map((asset) => string(asset).toUpperCase()))];
  if (assets.length > 8) fields.assets = 'Link no more than eight tracked assets.';
  if (assets.some((symbol) => !assetSymbols.has(symbol))) {
    fields.assets = 'Only the tracked MOSPHER assets can be linked.';
  }

  const rawRelated = Array.isArray(payload.relatedSlugs) ? payload.relatedSlugs : [];
  const relatedSlugs: string[] = [];
  rawRelated.forEach((slug, index) => {
    const cleaned = cleanSlug(slug);
    if (!cleaned) return;
    if (!slugPattern.test(cleaned)) {
      fields[`relatedSlugs.${index}`] = 'Use a valid publication slug.';
      return;
    }
    if (!relatedSlugs.includes(cleaned)) relatedSlugs.push(cleaned);
  });
  if (relatedSlugs.length > 20) fields.relatedSlugs = 'Link no more than 20 publications.';

  const rawTimeline = Array.isArray(payload.timeline) ? payload.timeline : [];
  if (rawTimeline.length > 40) fields.timeline = 'Keep the initial timeline to 40 entries.';
  const timeline: EventTimelineInput[] = [];
  rawTimeline.forEach((item, index) => {
    const entry = readTimelineEntry(item, fields, `timeline.${index}`);
    if (entry) timeline.push(entry);
  });

  if (Object.keys(fields).length > 0) {
    throw new PublishingError('VALIDATION', 'Check the highlighted fields.', 422, fields);
  }

  return {
    title,
    description,
    category: category as StoryCategory,
    state: state as EventState,
    verification: verification as EventVerification,
    openedAt: openedAt as string,
    ...(state === 'completed' && closedAt ? { closedAt } : {}),
    assets: assets.filter((symbol) => assetSymbols.has(symbol)),
    relatedSlugs,
    timeline,
  };
}

export function validateTimelineInput(payload: unknown): EventTimelineInput {
  if (!isRecord(payload)) {
    throw new PublishingError('VALIDATION', 'Send the timeline entry as a JSON object.');
  }
  const fields: Record<string, string> = {};
  const entry = readTimelineEntry(payload, fields, 'entry');
  if (Object.keys(fields).length > 0 || !entry) {
    throw new PublishingError('VALIDATION', 'Check the highlighted fields.', 422, fields);
  }
  return entry;
}

export const eventSlugFromTitle = (title: string) => slugify(title);

export const isEventSlug = (value: string) => slugPattern.test(value);
