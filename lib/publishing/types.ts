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
  decimals: number;
  program: TokenProgram;
  metadataSource: MetadataSource;
  cluster: SolanaCluster;
  verifiedAt: string;
}

export type ArticleStatus = 'draft' | 'pending_review' | 'published' | 'removed';

export interface PublishingProfile {
  id: string;
  email?: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  /** Solana wallet proven by a signed challenge. Public byline data. */
  walletAddress?: string;
  walletVerifiedAt?: string;
  role: 'creator' | 'editor';
  createdAt: string;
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

export interface Article {
  id: string;
  slug: string;
  title: string;
  dek: string;
  body: string;
  category: StoryCategory;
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
  corrections: ArticleCorrection[];
  retraction?: ArticleRetraction;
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
}

export interface AuthResult {
  profile: PublishingProfile | null;
  /** Supabase email-confirmation projects return no session until the link is clicked. */
  requiresConfirmation?: boolean;
}
