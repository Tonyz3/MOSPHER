import type { StoryCategory, Verification } from '@/lib/types';

export type BackendMode = 'supabase' | 'local';

export type ArticleStatus = 'draft' | 'pending_review' | 'published' | 'removed';

export interface PublishingProfile {
  id: string;
  email?: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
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
