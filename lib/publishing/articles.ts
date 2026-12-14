import { requireEditor, requireProfile } from '@/lib/publishing/auth';
import { isSupabaseConfigured } from '@/lib/publishing/config';
import {
  localAddCorrection,
  localArchiveArticle,
  localAttachArticleToken,
  localCreateArticle,
  localDeleteArticle,
  localDetachArticleToken,
  localGetArticle,
  localGetArticleForReview,
  localGetCreatorByUsername,
  localGetPublishedBySlug,
  localListArticles,
  localListCreators,
  localListPendingReview,
  localListPublished,
  localListPublishedByCreatorId,
  localPublishArticle,
  localRetractArticle,
  localReviewArticle,
  localSubmitArticle,
  localUpdateArticle,
} from '@/lib/publishing/local-store';
import {
  supabaseAddCorrection,
  supabaseArchiveArticle,
  supabaseAttachArticleToken,
  supabaseCreateArticle,
  supabaseDeleteArticle,
  supabaseDetachArticleToken,
  supabaseGetArticle,
  supabaseGetArticleForReview,
  supabaseGetCreatorByUsername,
  supabaseGetPublishedBySlug,
  supabaseListArticles,
  supabaseListCreators,
  supabaseListPendingReview,
  supabaseListPublished,
  supabaseListPublishedByCreatorId,
  supabasePublishArticle,
  supabaseRetractArticle,
  supabaseReviewArticle,
  supabaseSubmitArticle,
  supabaseUpdateArticle,
} from '@/lib/publishing/supabase';
import { PublishingError } from '@/lib/publishing/errors';
import { assertPublicationFeePaid } from '@/lib/solana/fee-gate';
import type {
  ArticleInput,
  ArticleToken,
  ReviewDecision,
} from '@/lib/publishing/types';

const reviewRequired = () => process.env.MOSPHER_EDITORIAL_REVIEW_REQUIRED === 'true';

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

/** Server-side payment/checkout lookup: the intent already established the owner. */
export const getArticleForPayment = async (articleId: string, creatorId: string) =>
  isSupabaseConfigured()
    ? supabaseGetArticle(creatorId, articleId)
    : localGetArticle(creatorId, articleId);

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
  if (reviewRequired() && profile.role !== 'editor') {
    throw new PublishingError(
      'FORBIDDEN',
      'Editorial review is required in this environment. Submit the publication for review instead.',
    );
  }
  const article = isSupabaseConfigured()
    ? await supabaseGetArticle(profile.id, articleId)
    : await localGetArticle(profile.id, articleId);
  await assertPublicationFeePaid(articleId, profile.id, article.publicationType);
  return isSupabaseConfigured()
    ? supabasePublishArticle(profile.id, articleId)
    : localPublishArticle(profile.id, articleId);
};

export const submitArticle = async (articleId: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseSubmitArticle(profile.id, articleId)
    : localSubmitArticle(profile.id, articleId);
};

export const archiveArticle = async (articleId: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseArchiveArticle(profile.id, articleId)
    : localArchiveArticle(profile.id, articleId);
};

export const deleteArticle = async (articleId: string) => {
  const profile = await requireProfile();
  return isSupabaseConfigured()
    ? supabaseDeleteArticle(profile.id, articleId)
    : localDeleteArticle(profile.id, articleId);
};

export const listPendingReview = async () => {
  const editor = await requireEditor();
  return isSupabaseConfigured()
    ? supabaseListPendingReview(editor.id)
    : localListPendingReview(editor.id);
};

export const getArticleForReview = async (articleId: string) => {
  const editor = await requireEditor();
  return isSupabaseConfigured()
    ? supabaseGetArticleForReview(editor.id, articleId)
    : localGetArticleForReview(articleId);
};

export const reviewArticle = async (
  articleId: string,
  decision: ReviewDecision,
  note: string,
) => {
  const editor = await requireEditor();
  const article = isSupabaseConfigured()
    ? await supabaseGetArticleForReview(editor.id, articleId)
    : await localGetArticleForReview(articleId);
  if (decision === 'approved') {
    await assertPublicationFeePaid(article.id, article.author.id, article.publicationType);
  }
  return isSupabaseConfigured()
    ? supabaseReviewArticle(editor.id, articleId, decision, note)
    : localReviewArticle(editor.id, articleId, decision, note);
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

/** Public reads: published stories only, regardless of backend. */
export const listPublishedArticles = async () =>
  isSupabaseConfigured() ? supabaseListPublished() : localListPublished();

export const getPublishedArticleBySlug = async (slug: string) =>
  isSupabaseConfigured()
    ? supabaseGetPublishedBySlug(slug)
    : localGetPublishedBySlug(slug);

/** Public creator reads. No session is required. */
export const listCreators = async () =>
  isSupabaseConfigured() ? supabaseListCreators() : localListCreators();

export const getCreatorByUsername = async (username: string) =>
  isSupabaseConfigured()
    ? supabaseGetCreatorByUsername(username)
    : localGetCreatorByUsername(username);

export const listPublishedByCreatorId = async (creatorId: string) =>
  isSupabaseConfigured()
    ? supabaseListPublishedByCreatorId(creatorId)
    : localListPublishedByCreatorId(creatorId);
