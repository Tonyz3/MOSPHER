import { requireProfile } from '@/lib/publishing/auth';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import {
  localAppendEventTimeline,
  localAttachEventToken,
  localCreateEvent,
  localDetachEventToken,
  localGetEvent,
  localGetEventBySlug,
  localListEvents,
  localListEventsForUser,
  localUpdateEvent,
} from '@/lib/events/local-store';
import {
  supabaseAppendEventTimeline,
  supabaseAttachEventToken,
  supabaseCreateEvent,
  supabaseDetachEventToken,
  supabaseGetEvent,
  supabaseGetEventBySlug,
  supabaseListEvents,
  supabaseListEventsForUser,
  supabaseUpdateEvent,
} from '@/lib/events/supabase';
import type {
  EventCreator,
  EventInput,
  EventTimelineInput,
} from '@/lib/events/types';
import type { ArticleToken } from '@/lib/publishing/types';

const creatorFromProfile = (profile: {
  id: string;
  displayName: string;
  username: string;
}): EventCreator => ({
  id: profile.id,
  displayName: profile.displayName,
  username: profile.username,
});

export const listMyEvents = async () => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseListEventsForUser(profile.id)
    : localListEventsForUser(profile.id);
};

export const getMyEvent = async (eventId: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseGetEvent(profile.id, eventId)
    : localGetEvent(profile.id, eventId);
};

export const createEvent = async (input: EventInput) => {
  const profile = await requireProfile();
  const creator = creatorFromProfile(profile);
  return isSupabaseConfigured()
    ? supabaseCreateEvent(profile.id, creator, input)
    : localCreateEvent(profile.id, creator, input);
};

export const updateEvent = async (eventId: string, input: EventInput) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseUpdateEvent(profile.id, eventId, input)
    : localUpdateEvent(profile.id, eventId, input);
};

export const appendEventTimeline = async (eventId: string, input: EventTimelineInput) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseAppendEventTimeline(profile.id, eventId, input)
    : localAppendEventTimeline(profile.id, eventId, input);
};

export const attachEventToken = async (eventId: string, token: ArticleToken) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseAttachEventToken(profile.id, eventId, token)
    : localAttachEventToken(profile.id, eventId, token);
};

export const detachEventToken = async (eventId: string, mint: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseDetachEventToken(profile.id, eventId, mint)
    : localDetachEventToken(profile.id, eventId, mint);
};

/** Public reads. No profile is required. */
export const listPersistedEvents = async () =>
  isSupabaseConfigured() ? supabaseListEvents() : localListEvents();

export const getPersistedEventBySlug = async (slug: string) =>
  isSupabaseConfigured() ? supabaseGetEventBySlug(slug) : localGetEventBySlug(slug);
