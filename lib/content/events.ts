import type { EventRecord } from '@/lib/types';

export const events: EventRecord[] = [
  {
    slug: 'december-macro-window',
    title: 'The December macro window',
    summary:
      'Rates, liquidity and a thin spot book. A running record of the data prints and positioning shifts that set the tone for digital assets into year-end.',
    status: 'developing',
    assets: ['BTC', 'ETH'],
    stories: [
      'bitcoin-holds-the-range-as-traders-wait-on-the-next-macro-print',
      'stablecoin-float-hits-a-high-as-treasury-yields-drift',
    ],
    sourceCount: 5,
    openedAt: '2026-11-24T09:00:00Z',
    timeline: [
      {
        date: '2026-12-02T08:40:00Z',
        label: 'Spot volume thins for a sixth session',
        note: 'Resting bids move higher into the mid-range. Perpetual funding returns to neutral.',
      },
      {
        date: '2026-12-01T11:05:00Z',
        label: 'Stablecoin supply prints a new high',
        note: 'Net issuance concentrates in dormant wallets; velocity is broadly unchanged.',
      },
      {
        date: '2026-11-26T14:30:00Z',
        label: 'Front-end yields drift lower',
        note: 'Futures pricing moves toward an earlier cut, lifting high-beta risk assets.',
      },
      {
        date: '2026-11-24T09:00:00Z',
        label: 'Event opened',
        note: 'First entry logged ahead of the December data window.',
      },
    ],
  },
  {
    slug: 'solana-consumer-stack',
    title: 'Consumer rails on Solana',
    summary:
      'Fee sponsorship, session keys and stablecoin settlement are changing what a checkout looks like. Tracking the teams, pilot programmes and unresolved consumer-protection questions.',
    status: 'developing',
    assets: ['SOL', 'JUP'],
    stories: [
      'solanas-consumer-payments-stack-is-quietly-maturing',
      'validator-economics-after-the-latest-network-upgrade',
    ],
    sourceCount: 7,
    openedAt: '2026-11-18T10:00:00Z',
    timeline: [
      {
        date: '2026-12-02T06:10:00Z',
        label: 'Merchant pilots report repeat-purchase data',
        note: 'Three pilots describe a shift from one-off demos to repeat checkout volume.',
      },
      {
        date: '2026-11-27T10:00:00Z',
        label: 'Validator operators weigh upgrade economics',
        note: 'Cheaper block space lowers marginal cost; fixed infrastructure costs do not move.',
      },
      {
        date: '2026-11-18T10:00:00Z',
        label: 'Event opened',
        note: 'Baseline established for sponsored-fee and session-key documentation.',
      },
    ],
  },
  {
    slug: 'disclosure-framework',
    title: 'The digital-asset disclosure framework',
    summary:
      'A committee draft would require plain-language disclosure, a named responsible person and a permanent correction record. Following the text between readings.',
    status: 'developing',
    assets: ['BTC', 'ETH', 'SOL'],
    stories: ['what-the-digital-asset-disclosure-draft-actually-says'],
    sourceCount: 4,
    openedAt: '2026-11-12T16:00:00Z',
    timeline: [
      {
        date: '2026-12-01T18:20:00Z',
        label: 'Second reading completed',
        note: 'Correction duty survives markup but is narrowed to material errors.',
      },
      {
        date: '2026-11-19T12:00:00Z',
        label: 'Draft text published',
        note: 'Disclosure trigger tied to public distribution, not to technology.',
      },
      {
        date: '2026-11-12T16:00:00Z',
        label: 'Event opened',
        note: 'Committee calendar and draft summaries added to the tracker.',
      },
    ],
  },
  {
    slug: 'lending-risk-rebuild',
    title: 'On-chain credit rebuilds its risk controls',
    summary:
      'Lending venues are trading capital efficiency for survivability. Tracking parameter changes, oracle design and the liquidation behaviour that follows.',
    status: 'confirmed',
    assets: ['ETH', 'SOL', 'PYTH'],
    stories: ['on-chain-lending-desks-are-rebuilding-risk-controls'],
    sourceCount: 6,
    openedAt: '2026-11-05T08:30:00Z',
    timeline: [
      {
        date: '2026-11-30T15:45:00Z',
        label: 'Liquidation curves smoothed at four venues',
        note: 'Risk limits are now written in plain language before parameters are set.',
      },
      {
        date: '2026-11-05T08:30:00Z',
        label: 'Event opened',
        note: 'Governance archives indexed across four lending venues.',
      },
    ],
  },
  {
    slug: 'creator-rails',
    title: 'Creator payout rails',
    summary:
      'Automatic revenue splits and verifiable payouts are becoming standard. The open question is whether verification work can be paid for, not just attention.',
    status: 'developing',
    assets: ['SOL'],
    stories: ['the-creator-economy-is-learning-to-price-trust'],
    sourceCount: 3,
    openedAt: '2026-11-20T09:00:00Z',
    timeline: [
      {
        date: '2026-11-29T09:30:00Z',
        label: 'Eight researchers describe improvised revenue',
        note: 'Retainers, bounties and sponsorships dominate; correction work is rarely funded.',
      },
      {
        date: '2026-11-20T09:00:00Z',
        label: 'Event opened',
        note: 'Aggregate, anonymised payout ranges added to the tracker.',
      },
    ],
  },
];

export const eventBySlug = (slug: string) => events.find((event) => event.slug === slug);

export const eventsForStory = (slug?: string) => (slug ? events.filter((event) => event.slug === slug) : []);
