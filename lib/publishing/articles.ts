import { requireProfile } from '@/lib/publishing/auth';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import {
  localAddCorrection,
  localAttachArticleToken,
  localCreateArticle,
  localDetachArticleToken,
  localGetArticle,
  localGetPublishedBySlug,
  localListArticles,
  localListPublished,
  localPublishArticle,
  localRetractArticle,
  localUpdateArticle,
} from '@/lib/publishing/local-store';
import {
  supabaseAddCorrection,
  supabaseAttachArticleToken,
  supabaseCreateArticle,
  supabaseDetachArticleToken,
  supabaseGetArticle,
  supabaseGetPublishedBySlug,
  supabaseListArticles,
  supabaseListPublished,
  supabasePublishArticle,
  supabaseRetractArticle,
  supabaseUpdateArticle,
} from '@/lib/publishing/supabase';
import { assertPublicationFeePaid } from '@/lib/solana/fee-gate';
import type { ArticleInput, ArticleToken } from '@/lib/publishing/types';

export const listMyArticles = async () => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseListArticles(profile.id)
    : localListArticles(profile.id);
};

export const getMyArticle = async (articleId: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseGetArticle(profile.id, articleId)
    : localGetArticle(profile.id, articleId);
};

export const createArticle = async (input: ArticleInput) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseCreateArticle(profile.id, input)
    : localCreateArticle(profile.id, input);
};

export const updateArticle = async (articleId: string, input: ArticleInput) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseUpdateArticle(profile.id, articleId, input)
    : localUpdateArticle(profile.id, articleId, input);
};

export const publishArticle = async (articleId: string) => {
  const profile = await requireProfile();
  await assertPublicationFeePaid(articleId, profile.id);
  return isSupabaseConfigured()
    ? supabasePublishArticle(profile.id, articleId)
    : localPublishArticle(profile.id, articleId);
};

export const attachArticleToken = async (articleId: string, token: ArticleToken) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseAttachArticleToken(profile.id, articleId, token)
    : localAttachArticleToken(profile.id, articleId, token);
};

export const detachArticleToken = async (articleId: string, mint: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseDetachArticleToken(profile.id, articleId, mint)
    : localDetachArticleToken(profile.id, articleId, mint);
};

export const addCorrection = async (
  articleId: string,
  input: { summary: string; originalText?: string; correctedText?: string },
) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseAddCorrection(profile.id, articleId, input)
    : localAddCorrection(profile.id, articleId, input);
};

export const retractArticle = async (articleId: string, reason: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseRetractArticle(profile.id, articleId, reason)
    : localRetractArticle(profile.id, articleId, reason);
};

/** Public read: published stories only, regardless of backend. */
export const listPublishedArticles = async () =>
  isSupabaseConfigured() ? supabaseListPublished() : localListPublished();

export const getPublishedArticleBySlug = async (slug: string) =>
  isSupabaseConfigured()
    ? supabaseGetPublishedBySlug(slug)
    : localGetPublishedBySlug(slug);
