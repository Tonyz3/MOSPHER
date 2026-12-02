import type { Verification } from '@/lib/types';

export const verificationMeta: Record<
  Verification,
  {
    label: string;
    short: string;
    description: string;
    tone: Verification;
  }
> = {
  verified: {
    label: 'Verified',
    short: 'Verified',
    description:
      'The central factual claims have been checked against at least two independent sources and the supporting record is attached.',
    tone: 'verified',
  },
  unverified: {
    label: 'Unverified',
    short: 'Unverified',
    description:
      'A single source or a claim that could not be independently checked. Presented as a question, not a conclusion.',
    tone: 'unverified',
  },
  disputed: {
    label: 'Disputed',
    short: 'Disputed',
    description:
      'A credible party disputes a material claim. Both positions are documented in the story and the source trail.',
    tone: 'disputed',
  },
  corrected: {
    label: 'Corrected',
    short: 'Corrected',
    description:
      'A material error was found after publication. The original wording is preserved and the correction is dated in the record.',
    tone: 'corrected',
  },
  retracted: {
    label: 'Retracted',
    short: 'Retracted',
    description:
      'The story is withdrawn because its central claim could not be supported. The reason and the original record remain public.',
    tone: 'retracted',
  },
};

export const eventStatusMeta = {
  developing: { label: 'Developing', description: 'New information is still arriving.' },
  confirmed: { label: 'Confirmed', description: 'The core facts are established.' },
  resolved: { label: 'Resolved', description: 'The event has reached a documented conclusion.' },
  disputed: { label: 'Disputed', description: 'A material claim is contested by a credible party.' },
} as const;
