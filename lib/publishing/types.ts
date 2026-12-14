import type { StoryCategory, Verification } from '@/lib/types';
import type {
  MetadataSource,
  SolanaCluster,
  TokenProgram,
} from '@/lib/solana/types';

export type BackendMode = 'supabase' | 'local';

/** A verified SPL mint associated with a story. Metadata is server-resolved. */
export interface ArticleToken {
  mint: string;
  symbol?: string;
  name?: string;
  /** CoinGecko coin id, when the mint is indexed. Never inferred from a ticker alone. */
  coingeckoId?: string;
  decimals: number;
  program: TokenProgram;
  metadataSource: MetadataSource;
  cluster: SolanaCluster;
  verifiedAt: string;
}

/**
 * The publication lifecycle. `rejected` and `archived` extend the original
 * four-state model; `removed` is retained so older rows remain readable.
 */
export type ArticleStatus =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'rejected'
  | 'archived'
  | 'removed';

export type PublicationType =
  | 'breaking_news'
  | 'news_report'
  | 'analysis'
  | 'opinion'
  | 'research'
  | 'historical_report';

export const publicationTypes: PublicationType[] = [
  'breaking_news',
  'news_report',
  'analysis',
  'opinion',
  'research',
  'historical_report',
];

export const publicationTypeLabels: Record<PublicationType, string> = {
  breaking_news: 'Breaking news',
  news_report: 'News report',
  analysis: 'Analysis',
  opinion: 'Opinion',
  research: 'Research',
  historical_report: 'Historical report',
};

/** A creator-visible credential state. Never assigned automatically. */
export type CreatorVerification = 'unverified' | 'verified';

export interface PublishingProfile {
  id: string;
  email?: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  /** Self-declared beat or area of expertise. */
  expertise?: string;
  location?: string;
  websiteUrl?: string;
  twitterUrl?: string;
  telegramUrl?: string;
  otherUrl?: string;
  /**
   * Solana wallet proven by a signed challenge. Account data: visible only to
   * the owner (and to service-role server code), never in public bylines.
   */
  walletAddress?: string;
  walletVerifiedAt?: string;
  role: 'creator' | 'editor';
  verification: CreatorVerification;
  verifiedAt?: string;
  /** Admin-controlled editorial selection, never a popularity ranking. */
  featured: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ArticleSource {
  publisher: string;
  title: string;
  url?: string;
}

export interface ArticleCorrection {
  id: string;
  changedAt: string;
  summary: string;
  originalText?: string;
  correctedText?: string;
}

export interface ArticleRetraction {
  date: string;
  reason: string;
}

/** Immutable snapshot captured when a non-draft publication changes. */
export interface ArticleRevision {
  id: string;
  createdAt: string;
  createdBy: string;
  note?: string;
  title: string;
  dek: string;
  body: string;
  status: ArticleStatus;
  verification: Verification;
}

export type ReviewDecision = 'approved' | 'rejected' | 'changes_requested';

/** Dated editorial decision attached to a publication. */
export interface PublicationReview {
  id: string;
  publicationId: string;
  reviewerId: string;
  reviewerName?: string;
  decision: ReviewDecision;
  note: string;
  createdAt: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  dek: string;
  body: string;
  category: StoryCategory;
  publicationType: PublicationType;
  tags: string[];
  verification: Verification;
  status: ArticleStatus;
  author: PublishingProfile;
  sources: ArticleSource[];
  assets: string[];
  /** SPL mints verified against the configured cluster when attached. */
  tokens: ArticleToken[];
  eventSlug?: string;
  developing: boolean;
  featured: boolean;
  sponsored: boolean;
  featuredImageUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  /** Private working notes. Never rendered on the public article. */
  authorNotes?: string;
  corrections: ArticleCorrection[];
  revisions: ArticleRevision[];
  reviews: PublicationReview[];
  retraction?: ArticleRetraction;
  reviewNote?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  submittedAt?: string;
  readMinutes: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ArticleInput {
  title: string;
  dek: string;
  body: string;
  category: StoryCategory;
  verification: Verification;
  sources: ArticleSource[];
  assets: string[];
  eventSlug?: string;
  developing: boolean;
  featured: boolean;
  sponsored: boolean;
  /** Optional so older callers keep working; validation supplies defaults. */
  publicationType?: PublicationType;
  tags?: string[];
  featuredImageUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  authorNotes?: string;
}

/** Public creator projection. Deliberately excludes email and auth details. */
export interface CreatorPublicProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  expertise?: string;
  location?: string;
  websiteUrl?: string;
  twitterUrl?: string;
  telegramUrl?: string;
  otherUrl?: string;
  role: 'creator' | 'editor';
  verification: CreatorVerification;
  verifiedAt?: string;
  featured: boolean;
  createdAt: string;
  publishedCount: number;
  sourceCount: number;
  latestPublishedAt?: string;
  source: 'persisted' | 'fixture';
}

export interface ArticleViewStats {
  articleId: string;
  slug: string;
  title: string;
  status: ArticleStatus;
  views: number;
  uniqueReaders: number;
  lastViewedAt?: string;
}

export interface CreatorDailyViews {
  date: string;
  views: number;
  uniqueReaders: number;
}

export interface CreatorAnalytics {
  totalViews: number;
  uniqueReaders: number;
  trackedArticles: number;
  daily: CreatorDailyViews[];
  articles: ArticleViewStats[];
  categories: { category: string; count: number }[];
  frequency: { weekStart: string; count: number }[];
  eventContributions: number;
  hasData: boolean;
  tracking: 'active' | 'unavailable';
}

export interface AuthResult {
  profile: PublishingProfile | null;
  /** Supabase email-confirmation projects return no session until the link is clicked. */
  requiresConfirmation?: boolean;
}
