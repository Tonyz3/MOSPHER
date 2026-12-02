export type Direction = 'up' | 'down' | 'flat';

export type Verification = 'confirmed' | 'developing' | 'unverified' | 'disputed';

export type StoryCategory =
  | 'Markets'
  | 'Solana'
  | 'Regulation'
  | 'On-chain'
  | 'Creators'
  | 'Infrastructure';

export type StoryBlock =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'quote'; text: string; attribution?: string }
  | { type: 'list'; items: string[] }
  | { type: 'callout'; title: string; text: string };

export interface Author {
  name: string;
  handle: string;
  role: string;
  initials: string;
}

export interface Source {
  publisher: string;
  title: string;
  url?: string;
}

export interface Story {
  slug: string;
  title: string;
  dek: string;
  category: StoryCategory;
  verification: Verification;
  publishedAt: string;
  readMinutes: number;
  author: Author;
  assets: string[];
  eventSlug?: string;
  featured?: boolean;
  sponsored?: boolean;
  blocks: StoryBlock[];
  sources: Source[];
}

export interface MarketAsset {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  marketCap: number;
  volume24h: number;
  sparkline: number[];
  chain: 'bitcoin' | 'ethereum' | 'solana' | 'multi';
  contract?: string;
  about: string;
}

export type MarketMode = 'live' | 'sample';

export interface MarketSnapshot {
  assets: MarketAsset[];
  mode: MarketMode;
  updatedAt: string;
}

export interface TimelineEntry {
  date: string;
  label: string;
  note: string;
}

export interface EventRecord {
  slug: string;
  title: string;
  summary: string;
  status: 'developing' | 'confirmed' | 'resolved' | 'disputed';
  assets: string[];
  stories: string[];
  sourceCount: number;
  openedAt: string;
  timeline: TimelineEntry[];
}

export interface Plan {
  id: string;
  name: string;
  summary: string;
  monthly: number | null;
  annual: number | null;
  cta: string;
  href: string;
  featured?: boolean;
  features: string[];
}
