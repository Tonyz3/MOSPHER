import type { Plan } from '@/lib/types';

export const plans: Plan[] = [
  {
    id: 'reader',
    name: 'Reader',
    summary: 'The wire, the market snapshot and the weekly brief. No account required to start.',
    monthly: 0,
    annual: 0,
    cta: 'Start reading',
    href: '/news',
    features: [
      'Every published story and event record',
      'Delayed market snapshot',
      'Weekly Sunday brief',
      'One watchlist (5 assets)',
      'Reader comments',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    summary: 'For people who need to know before the headline. Live context, alerts and the full archive.',
    monthly: 18,
    annual: 180,
    cta: 'Start 14-day trial',
    href: '/signup?plan=pro',
    featured: true,
    features: [
      'Everything in Reader',
      'Unlimited watchlists and price alerts',
      'Live market snapshot (30–60s refresh)',
      'Full archive with source trails',
      'On-chain dashboards and event alerts',
      'Ad-free reading and exportable notes',
    ],
  },
  {
    id: 'newsroom',
    name: 'Newsroom',
    summary: 'Publishing infrastructure for teams. Verification workflow, analytics and planned payouts in one place.',
    monthly: 149,
    annual: 1490,
    cta: 'Talk to us',
    href: '/contact?plan=newsroom',
    features: [
      'Everything in Pro',
      '5 editor seats, unlimited contributors',
      'Verification and correction workflow',
      'Planned: on-chain payouts with revenue splits',
      'Publication analytics and audience export',
      'Priority source verification',
    ],
  },
];

export const faqs = [
  {
    question: 'Is MOSPHER a news organisation or a data platform?',
    answer:
      'Both, deliberately. Reporting without market context is incomplete, and market data without reporting is noise. Every story is linked to the assets and events it touches, and every asset page shows the reporting around it.',
  },
  {
    question: 'Do token projects pay for coverage?',
    answer:
      'No. Coverage cannot be bought. Sponsored placements are clearly labelled, never appear in the news feed as reporting, and never affect verification status. Our standards page lists the exact rules.',
  },
  {
    question: 'What does the verification label mean?',
    answer:
      'Each story carries one of five states: Unverified, Verified, Disputed, Corrected or Retracted. The label describes the factual record at publication, not the quality of the writing. Corrections are dated and preserved.',
  },
  {
    question: 'How is market data sourced?',
    answer:
      'Market prices come from CoinGecko through a server-side route, cached for 30–60 seconds; any credential stays on the server. If the API is unreachable, the interface labels its illustrative values as a sample rather than presenting them as live.',
  },
  {
    question: 'Can I publish my own research?',
    answer:
      'Yes. Independent researchers and desks can publish through Creator Studio. Newsroom includes the verification workflow and analytics; Solana payout rails are in build and will be labelled until they are live.',
  },
  {
    question: 'What chains do you support?',
    answer:
      'Coverage is Solana-first today, with Ethereum and Bitcoin as market reference points. Token associations are verified on-chain; creating a token is not part of the product and never will be a prerequisite for coverage.',
  },
  {
    question: 'How do I report an error?',
    answer:
      'Every story has a corrections link. Send the specific claim and a source; we respond within one business day and publish a dated correction when the record changes.',
  },
];
