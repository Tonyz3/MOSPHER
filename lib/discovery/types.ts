import type { EventSummary } from '@/lib/events/types';
import type { CreatorPublicProfile } from '@/lib/publishing/types';
import type {
  MarketAsset,
  MarketMode,
  Story,
  Token,
  TokenSnapshot,
  Verification,
} from '@/lib/types';

export type SearchKind = 'story' | 'event' | 'asset' | 'creator' | 'topic' | 'page';
export type SearchKindFilter = SearchKind | 'all';
export type SearchSort = 'relevance' | 'newest';

export interface SearchDocument {
  id: string;
  kind: SearchKind;
  title: string;
  description: string;
  href: string;
  meta?: string;
  date?: string;
  tags: string[];
  category?: string;
  assets?: string[];
  verification?: Verification;
  sponsored?: boolean;
  /** Honest provenance label for the result row. */
  source: string;
  /** Pre-normalised searchable text. Never contains private fields. */
  searchText: string;
}

export interface SearchHit extends SearchDocument {
  score: number;
  matched: string[];
}

export interface SearchSuggestion {
  id: string;
  kind: SearchKind;
  title: string;
  href: string;
  meta?: string;
}

export interface SearchGroup {
  kind: SearchKind;
  count: number;
}

export interface SearchResult {
  query: string;
  kind: SearchKindFilter;
  sort: SearchSort;
  topic: string | null;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  groups: SearchGroup[];
  items: SearchHit[];
  suggestions: SearchSuggestion[];
  notice?: string;
}

export interface SearchRequest {
  query: string;
  kind?: SearchKindFilter;
  sort?: SearchSort;
  topic?: string | null;
  page?: number;
  pageSize?: number;
}

export interface RankingWeights {
  story: {
    recency: number;
    readership: number;
    engagement: number;
    quality: number;
    event: number;
  };
  event: {
    recency: number;
    timeline: number;
    sources: number;
    related: number;
    ongoing: number;
  };
  asset: {
    marketCap: number;
    volume: number;
    momentum: number;
  };
  token: {
    liquidity: number;
    volume: number;
    marketCap: number;
    momentum: number;
  };
  creator: {
    frequency: number;
    readership: number;
    engagement: number;
    consistency: number;
    sources: number;
  };
}

export interface RankingSignal {
  label: string;
  detail: string;
  /** Normalised 0-1 signal, or null when the underlying data is unavailable. */
  value: number | null;
}

export interface StoryViewTotal {
  views: number;
  uniqueReaders: number;
  lastViewedAt?: string;
}

export interface RankedStory {
  story: Story;
  score: number;
  readershipAvailable: boolean;
  signals: RankingSignal[];
  basis: string;
}

export interface RankedEvent {
  event: EventSummary;
  score: number;
  signals: RankingSignal[];
}

export interface RankedAsset {
  asset: MarketAsset;
  score: number;
  signals: RankingSignal[];
}

export interface RankedToken {
  token: Token;
  score: number;
  signals: RankingSignal[];
}

export interface CreatorActivity {
  publications: number;
  views: number;
  uniqueReaders: number;
  sources: number;
  latestPublishedAt?: string;
}

export interface RankedCreator {
  creator: CreatorPublicProfile;
  score: number;
  readershipAvailable: boolean;
  signals: RankingSignal[];
  basis: string;
}

export interface EditorialPick {
  id: string;
  publicationId?: string;
  slug: string;
  note: string;
  position: number;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EditorialPickView {
  pick: EditorialPick;
  story: Story;
}

export interface DiscoveryFeed {
  generatedAt: string;
  stories: RankedStory[];
  events: RankedEvent[];
  assets: RankedAsset[];
  tokens: RankedToken[];
  creators: RankedCreator[];
  featuredCreators: CreatorPublicProfile[];
  editorialPicks: EditorialPickView[];
  weights: RankingWeights;
  mode: {
    market: MarketMode;
    tokens: TokenSnapshot['mode'];
    tokenSource: TokenSnapshot['source'];
  };
  availability: {
    market: boolean;
    tokens: boolean;
    readership: boolean;
    editorial: boolean;
  };
  notices: {
    readership: string | null;
    market: string | null;
    tokens: string | null;
    editorial: string | null;
  };
}
