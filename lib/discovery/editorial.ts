import { isSupabaseConfigured } from '@/lib/publishing/config';
import { PublishingError } from '@/lib/publishing/errors';
import { getPublishedStories } from '@/lib/publishing/public';
import {
  localListEditorialPicks,
  localRemoveEditorialPick,
  localUpsertEditorialPick,
} from '@/lib/discovery/editorial-store';
import {
  supabaseEditorialPicksAvailable,
  supabaseListEditorialPicks,
  supabaseRemoveEditorialPick,
  supabaseUpsertEditorialPick,
} from '@/lib/discovery/editorial-supabase';
import type { EditorialPick } from '@/lib/discovery/types';

/**
 * Editorial pick repository.
 *
 * A pick is a human curation record. It does not verify a story, does not change
 * its publication date and never enters the algorithmic trending score. Only a
 * published story can be picked, and a sponsored story is rejected so a paid
 * placement can never be presented as editorial judgement.
 */

export type EditorialPickAvailability = {
  picks: EditorialPick[];
  available: boolean;
};

const backend = () => isSupabaseConfigured();

export const listEditorialPicks = async (): Promise<EditorialPickAvailability> => {
  if (!backend()) {
    return { picks: await localListEditorialPicks(), available: true };
  }
  if (!supabaseEditorialPicksAvailable()) {
    return { picks: [], available: false };
  }
  const picks = await supabaseListEditorialPicks();
  if (!picks) return { picks: [], available: false };
  return { picks, available: true };
};

export const listActiveEditorialPicks = async (): Promise<EditorialPickAvailability> => {
  const result = await listEditorialPicks();
  return {
    picks: result.picks.filter((pick) => pick.active),
    available: result.available,
  };
};

export const saveEditorialPick = async (input: {
  slug: string;
  note?: string;
  position?: number;
  createdBy: string;
  publicationId?: string;
}): Promise<EditorialPick> => {
  const slug = input.slug.trim();
  if (!slug) {
    throw new PublishingError('VALIDATION', 'Choose a published story to pick.', 422, {
      slug: 'Choose a published story to pick.',
    });
  }

  const stories = await getPublishedStories();
  const story = stories.find((candidate) => candidate.slug === slug);
  if (!story) {
    // Drafts, archived stories and arbitrary slugs never resolve here.
    throw new PublishingError(
      'VALIDATION',
      'Only a currently published MOSPHER story can be an editorial pick.',
      422,
      { slug: 'Only a currently published story can be picked.' },
    );
  }
  if (story.sponsored) {
    throw new PublishingError(
      'VALIDATION',
      'Sponsored stories cannot be editorial picks. Paid placements are labelled separately and never presented as editorial judgement.',
      422,
      { slug: 'Sponsored stories cannot be editorial picks.' },
    );
  }

  const note = (input.note ?? '').trim();
  if (note.length > 280) {
    throw new PublishingError('VALIDATION', 'Keep the pick note under 280 characters.', 422, {
      note: 'Use 280 characters or fewer.',
    });
  }
  const rawPosition = Number.isFinite(input.position) ? Number(input.position) : 0;
  const position = Math.max(0, Math.min(999, Math.round(rawPosition)));

  const pick: EditorialPick = {
    id: '',
    ...(story.publicationId ?? input.publicationId
      ? { publicationId: story.publicationId ?? input.publicationId }
      : {}),
    slug: story.slug,
    note,
    position,
    active: true,
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (backend()) {
    if (!supabaseEditorialPicksAvailable()) {
      throw new PublishingError(
        'CONFIGURATION',
        'Editorial curation is not available right now. Please try again later.',
      );
    }
    return supabaseUpsertEditorialPick(pick);
  }
  return localUpsertEditorialPick(pick);
};

export const removeEditorialPick = async (id: string): Promise<boolean> => {
  const trimmed = id.trim();
  if (!trimmed) {
    throw new PublishingError('VALIDATION', 'A pick id is required.', 422);
  }
  if (backend()) {
    if (!supabaseEditorialPicksAvailable()) {
      throw new PublishingError(
        'CONFIGURATION',
        'Editorial curation is not available right now. Please try again later.',
      );
    }
    return supabaseRemoveEditorialPick(trimmed);
  }
  return localRemoveEditorialPick(trimmed);
};
