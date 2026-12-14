import { cache } from 'react';
import { stories as fixtureStories, storyBySlug as fixtureStoryBySlug } from '@/lib/content/stories';
import { getPublishedArticleBySlug, listPublishedArticles } from '@/lib/publishing/articles';
import { initialsOf, parseArticleBody } from '@/lib/publishing/validation';
import { applySponsorship, activeCampaignForPublication, getActiveSponsorshipMap } from '@/lib/monetisation/public';
import type { SponsorshipCampaign } from '@/lib/monetisation/types';
import type { Article } from '@/lib/publishing/types';
import type { Story } from '@/lib/types';

/**
 * Database articles are mapped onto the same `Story` shape the editorial
 * surfaces already render, so verification badges, correction history,
 * retraction notices and source lists behave identically for fixtures and
 * creator-published work.
 */
export const articleToStory = (
  article: Article,
  campaign?: SponsorshipCampaign | null,
): Story =>
  applySponsorship(
    {
      slug: article.slug,
      publicationId: article.id,
      title: article.title,
      dek: article.dek,
      category: article.category,
      verification: article.verification,
      publishedAt: article.publishedAt ?? article.createdAt,
      updatedAt: article.updatedAt,
      developing: article.developing,
      readMinutes: article.readMinutes,
      author: {
        name: article.author.displayName,
        handle: article.author.username,
        role: article.author.role === 'editor' ? 'Editor' : 'Contributor',
        initials: initialsOf(article.author.displayName),
      },
      assets: article.assets,
      ...(article.tokens.length > 0 ? { tokens: article.tokens } : {}),
      ...(article.eventSlug ? { eventSlug: article.eventSlug } : {}),
      featured: article.featured,
      // Legacy self-declared flags are ignored; paid labels come from campaigns.
      sponsored: false,
      ...(article.corrections.length > 0
        ? {
            corrections: article.corrections.map((correction) => ({
              date: correction.changedAt,
              note: correction.summary,
            })),
          }
        : {}),
      ...(article.retraction ? { retraction: article.retraction } : {}),
      blocks: parseArticleBody(article.body),
      sources: article.sources.map((source) => ({
        publisher: source.publisher,
        title: source.title,
        ...(source.url ? { url: source.url } : {}),
      })),
    },
    campaign,
  );

const byPublishedDesc = (left: Story, right: Story) =>
  new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime();

export const getPublishedStories = cache(async (): Promise<Story[]> => {
  const [articles, sponsorships] = await Promise.all([
    listPublishedArticles(),
    getActiveSponsorshipMap(),
  ]);
  const databaseStories = articles.map((article) =>
    articleToStory(article, sponsorships.get(article.id)),
  );
  const slugs = new Set(databaseStories.map((story) => story.slug));
  const merged = [...databaseStories, ...fixtureStories.filter((story) => !slugs.has(story.slug))];
  return merged.sort(byPublishedDesc);
});

export const getStoryBySlug = cache(async (slug: string): Promise<Story | undefined> => {
  const article = await getPublishedArticleBySlug(slug);
  if (article) {
    return articleToStory(article, await activeCampaignForPublication(article.id));
  }
  return fixtureStoryBySlug(slug);
});

export const getRelatedStories = async (story: Story, limit = 3) => {
  const all = await getPublishedStories();
  return all
    .filter((candidate) => candidate.slug !== story.slug)
    .sort((a, b) => {
      const score = (candidate: Story) =>
        (candidate.category === story.category ? 2 : 0) +
        candidate.assets.filter((asset) => story.assets.includes(asset)).length;
      return score(b) - score(a);
    })
    .slice(0, limit);
};

export const getStoriesByCategory = async (category: string) => {
  const all = await getPublishedStories();
  return all.filter((story) => story.category === category);
};
