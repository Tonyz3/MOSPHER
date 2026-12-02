import type { Verification } from '@/lib/types';

export const verificationMeta: Record<
  Verification,
  { label: string; short: string; description: string; tone: 'confirmed' | 'developing' | 'unverified' | 'disputed' }
> = {
  confirmed: {
    label: 'Confirmed',
    short: 'Confirmed',
    description: 'The central factual claims have been checked against at least two independent sources.',
    tone: 'confirmed',
  },
  developing: {
    label: 'Developing',
    short: 'Developing',
    description:
      'Reporting is ongoing. Some claims are confirmed, others are still being checked. The story will be updated.',
    tone: 'developing',
  },
  unverified: {
    label: 'Unverified',
    short: 'Unverified',
    description:
      'A single source or an unconfirmed claim. Presented as a question, not a conclusion.',
    tone: 'unverified',
  },
  disputed: {
    label: 'Disputed',
    short: 'Disputed',
    description: 'A credible party disputes a material claim. Both positions are documented in the story.',
    tone: 'disputed',
  },
};

export const eventStatusMeta = {
  developing: { label: 'Developing', description: 'New information is still arriving.' },
  confirmed: { label: 'Confirmed', description: 'The core facts are established.' },
  resolved: { label: 'Resolved', description: 'The event has reached a documented conclusion.' },
  disputed: { label: 'Disputed', description: 'A material claim is contested by a credible party.' },
} as const;
