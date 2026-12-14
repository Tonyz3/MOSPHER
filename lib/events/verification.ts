import type {
  EventState,
  EventTimelineKind,
  EventVerification,
} from '@/lib/events/types';

/**
 * Event verification describes the editorial record, never the market.
 * A token can be up or down while the event is verified; a price move cannot
 * promote or demote an event.
 */
export const eventVerificationMeta: Record<
  EventVerification,
  { label: string; short: string; description: string; tone: 'up' | 'signal' | 'muted' | 'down' }
> = {
  unverified: {
    label: 'Unverified',
    short: 'Unverified',
    description:
      'The event has been logged but its central claims have not yet been checked against independent sources.',
    tone: 'muted',
  },
  under_review: {
    label: 'Under review',
    short: 'Review',
    description:
      'The event is being actively checked. Entries may change as sources are confirmed or contradicted.',
    tone: 'signal',
  },
  verified: {
    label: 'Verified',
    short: 'Verified',
    description:
      'The core facts of the event have been checked against at least two independent sources, and the source trail is attached.',
    tone: 'up',
  },
  disputed: {
    label: 'Disputed',
    short: 'Disputed',
    description:
      'A credible party disputes a material claim. Both positions and the supporting material remain on the record.',
    tone: 'down',
  },
  corrected: {
    label: 'Corrected',
    short: 'Corrected',
    description:
      'A material error was found. The original entry stays in the timeline and the correction is dated and explained.',
    tone: 'signal',
  },
};

export const eventStateMeta: Record<EventState, { label: string; description: string }> = {
  ongoing: {
    label: 'Ongoing',
    description: 'New information is still arriving and the record remains open.',
  },
  completed: {
    label: 'Completed',
    description: 'The event has reached a documented conclusion and no further entries are expected.',
  },
};

export const eventTimelineKindMeta: Record<
  EventTimelineKind,
  { label: string; short: string; description: string }
> = {
  original: {
    label: 'Original report',
    short: 'Original',
    description: 'The first entry that opened the record.',
  },
  follow_up: {
    label: 'Follow-up report',
    short: 'Follow-up',
    description: 'New reporting that advances the record.',
  },
  correction: {
    label: 'Correction',
    short: 'Correction',
    description: 'A dated correction to an earlier entry. The original stays visible.',
  },
  update: {
    label: 'Update',
    short: 'Update',
    description: 'A dated update that adds context without correcting earlier material.',
  },
};

export const eventVerificationTone: Record<EventVerification, string> = {
  unverified: 'border-line-strong text-muted',
  under_review: 'border-signal/40 text-signal',
  verified: 'border-up/40 text-up',
  disputed: 'border-down/40 text-down',
  corrected: 'border-signal/50 text-signal',
};

export const eventStateTone: Record<EventState, string> = {
  ongoing: 'border-signal/40 text-signal',
  completed: 'border-line-strong text-paper',
};
