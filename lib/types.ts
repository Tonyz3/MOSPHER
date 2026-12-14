export type Direction = 'up' | 'down' | 'flat';

/**
 * The five states are deliberately editorial, not algorithmic. `corrected`
 * always carries a dated correction record; `retracted` always carries a
 * reason. AI may assist with comparison, but never sets a state on its own.
 */
export type Verification = 'verified' | 'unverified' | 'disputed' | 'corrected' | 'retracted';

export type StoryCategory =
  | 'Markets'
  | 'Bitcoin'
  | 'Ethereum'
  | 'Solana'
  | 'DeFi'
  | 'Technology'
  | 'Regulation'
  | 'Analysis'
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
  beat?: string;
}

export interface Source {
  publisher: string;
  title: string;
  url?: string;
}

export interface Correction {
  date: string;
  note: string;
}

export interface Retraction {
  date: string;
  reason: string;
}

/** Server-resolved SPL mint attached to a story. Display-only, never an endorsement. */
export interface StoryToken {
  mint: string;
  symbol?: string;
  name?: string;
  decimals: number;
  program: 'spl-token' | 'token-2022';
  metadataSource: 'metaplex' | 'mint-only';
  cluster: 'devnet' | 'testnet' | 'mainnet-beta';
  verifiedAt: string;
}

export interface Story {
  slug: string;
  /** Persisted publication id. Absent on editorial fixtures. */
  publicationId?: string;
  title: string;
  dek: string;
  category: StoryCategory;
  verification: Verification;
  publishedAt: string;
  updatedAt?: string;
  /** Reporting is still moving, independent of the verification state. */
  developing?: boolean;
  readMinutes: number;
  author: Author;
  assets: string[];
  /** Verified SPL mints attached by the creator. */
  tokens?: StoryToken[];
  eventSlug?: string;
  featured?: boolean;
  sponsored?: boolean;
  /** Present only while a paid, approved campaign is active. */
  sponsorshipPlacement?:
    | 'homepage_featured'
    | 'newsroom_featured'
    | 'category_featured'
    | 'trending_promotion';
  sponsorshipCampaignId?: string;
  corrections?: Correction[];
  retraction?: Retraction;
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
  chain: 'bitcoin' | 'ethereum' | 'solana' | 'bnb' | 'multi';
  contract?: string;
  about: string;
  /** CoinGecko metadata. Absent on the labelled sample fallback. */
  rank?: number;
  image?: string;
  circulatingSupply?: number;
  high24h?: number;
  low24h?: number;
  ath?: number;
  athChange?: number;
  lastUpdated?: string;
}

export type MarketMode = 'live' | 'sample';

export interface MarketGlobal {
  totalMarketCap: number;
  totalVolume: number;
  btcDominance: number;
  ethDominance: number;
  marketCapChange24h: number;
  /** Market-wide counts from CoinGecko /global. Absent on tracked fallbacks. */
  activeCryptocurrencies?: number;
  markets?: number;
  updatedAt?: string;
  /** `tracked` means the figures cover only MOSPHER's tracked assets. */
  source: 'coingecko' | 'tracked';
}

export interface MarketSnapshot {
  assets: MarketAsset[];
  mode: MarketMode;
  updatedAt: string;
  global: MarketGlobal;
  /** Human-readable reason when the live request failed and sample data is shown. */
  notice?: string;
  /** Narrative and trending context; absent when CoinGecko could not be reached. */
  intelligence?: MarketIntelligence;
}

/** A narrative exposed on the markets surface, backed by a CoinGecko category. */
export interface MarketNarrative {
  id: string;
  label: string;
  description: string;
  /** Real category aggregate. `null` means CoinGecko did not return it. */
  marketCap: number | null;
  volume24h: number | null;
  change24h: number | null;
  topCoinIds: string[];
}

export interface MarketTrendingCoin {
  id: string;
  name: string;
  symbol: string;
  thumb?: string;
  marketCapRank?: number | null;
  priceUsd?: number | null;
  change24h?: number | null;
}

export interface MarketIntelligence {
  source: 'coingecko';
  updatedAt: string;
  trending: MarketTrendingCoin[];
  narratives: MarketNarrative[];
  /** Present when part of the intelligence payload was unavailable. */
  notice?: string;
}

export interface Token {
  address: string;
  symbol: string;
  name: string;
  chain: string;
  priceUsd: number;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number;
  liquidityUsd: number;
  change24h: number;
  dex: string;
  pairUrl: string;
  /** Related MOSPHER coverage, if any. */
  relatedStory?: {
    slug: string;
    title: string;
  };
  relatedEvent?: {
    slug: string;
    title: string;
  };
}

export interface TokenSnapshot {
  tokens: Token[];
  mode: MarketMode;
  source: 'DexScreener' | 'fixture';
  updatedAt: string;
  notice?: string;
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

export interface CreatorProfile {
  handle: string;
  name: string;
  role: string;
  initials: string;
  beat: string;
  bio: string;
  cadence: string;
  verificationRate: number;
  published: number;
  sources: number;
  latestSlug: string;
}
