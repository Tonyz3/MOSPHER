import type { StoryCategory } from '@/lib/types';

export interface Topic {
  slug: string;
  label: string;
  category: StoryCategory;
  description: string;
}

/** The desks in the masthead. Every link resolves to a real, statically built page. */
export const topics: Topic[] = [
  {
    slug: 'bitcoin',
    label: 'Bitcoin',
    category: 'Bitcoin',
    description:
      'The settlement layer, its market structure and the miners, treasuries and macro forces that set the tone for digital assets.',
  },
  {
    slug: 'ethereum',
    label: 'Ethereum',
    category: 'Ethereum',
    description:
      'Blockspace, rollups, staking and the economics of the largest smart-contract settlement layer.',
  },
  {
    slug: 'solana',
    label: 'Solana',
    category: 'Solana',
    description:
      'Consumer rails, validator economics and the applications building on the network MOSPHER calls home.',
  },
  {
    slug: 'defi',
    label: 'DeFi',
    category: 'DeFi',
    description:
      'Lending, perpetuals, liquidity and the risk controls that decide whether on-chain finance survives its bad days.',
  },
  {
    slug: 'technology',
    label: 'Technology',
    category: 'Technology',
    description:
      'The primitives underneath the market: proving systems, data availability, oracles and the infrastructure that makes them boring.',
  },
  {
    slug: 'regulation',
    label: 'Regulation',
    category: 'Regulation',
    description:
      'The text, the timetable and the practical consequences of the rules shaping digital assets.',
  },
  {
    slug: 'analysis',
    label: 'Analysis',
    category: 'Analysis',
    description:
      'Longer reads on market structure, liquidity and the forces that outlast a single news cycle.',
  },
];

export const topicBySlug = (slug: string) => topics.find((topic) => topic.slug === slug);
