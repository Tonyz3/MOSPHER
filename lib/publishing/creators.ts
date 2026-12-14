import { creators as fixtureCreators } from '@/lib/content/creators';
import { stories as fixtureStories } from '@/lib/content/stories';
import {
  getCreatorByUsername,
  listCreators,
  listPublishedArticles,
  listPublishedByCreatorId,
} from '@/lib/publishing/articles';
import { articleToStory } from '@/lib/publishing/public';
import { getActiveSponsorshipMap } from '@/lib/monetisation/public';
import type {
  Article,
  CreatorPublicProfile,
  PublishingProfile,
} from '@/lib/publishing/types';
import type { Story } from '@/lib/types';

/**
 * Public creator projections.
 *
 * Persisted profiles always win over fixture creators with the same handle, so
 * a real account is never shadowed by seed content. Fixture entries are labelled
 * `source: 'fixture'` and are never presented as verified accounts.
 */
const toPublic = (
  profile: PublishingProfile,
  articles: Article[],
): CreatorPublicProfile => {
  const published = articles
    .filter((article) => article.status === 'published')
    .sort(
      (left, right) =>
        new Date(right.publishedAt ?? right.createdAt).getTime() -
        new Date(left.publishedAt ?? left.createdAt).getTime(),
    );

  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio,
    ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
    ...(profile.expertise ? { expertise: profile.expertise } : {}),
    ...(profile.location ? { location: profile.location } : {}),
    ...(profile.websiteUrl ? { websiteUrl: profile.websiteUrl } : {}),
    ...(profile.twitterUrl ? { twitterUrl: profile.twitterUrl } : {}),
    ...(profile.telegramUrl ? { telegramUrl: profile.telegramUrl } : {}),
    ...(profile.otherUrl ? { otherUrl: profile.otherUrl } : {}),
    role: profile.role,
    verification: profile.verification,
    ...(profile.verifiedAt ? { verifiedAt: profile.verifiedAt } : {}),
    featured: profile.featured,
    createdAt: profile.createdAt,
    publishedCount: published.length,
    sourceCount: published.reduce((sum, article) => sum + article.sources.length, 0),
    ...(published[0]
      ? { latestPublishedAt: published[0].publishedAt ?? published[0].createdAt }
      : {}),
    source: 'persisted',
  };
};

const fixtureToPublic = (
  handle: string,
  name: string,
  role: string,
  bio: string,
  beat: string,
): CreatorPublicProfile | null => {
  const creator = fixtureCreators.find((entry) => entry.handle === handle);
  if (!creator) return null;
  const authored = fixtureStories
    .filter((story) => story.author.handle === handle)
    .sort(
      (left, right) =>
        new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime(),
    );
  if (authored.length === 0) return null;

  return {
    id: `fixture:${handle}`,
    username: handle,
    displayName: creator.name || name,
    bio: creator.bio || bio,
    expertise: creator.beat || beat,
    role: creator.role === 'Editor' ? 'editor' : 'creator',
    verification: 'unverified',
    featured: false,
    createdAt: authored[authored.length - 1]?.publishedAt ?? '',
    publishedCount: creator.published,
    sourceCount: creator.sources,
    latestPublishedAt: creator.latestSlug
      ? authored.find((story) => story.slug === creator.latestSlug)?.publishedAt
      : authored[0]?.publishedAt,
    source: 'fixture',
  };
};

const fixturePublicProfiles = () =>
  fixtureCreators
    .map((creator) =>
      fixtureToPublic(
        creator.handle,
        creator.name,
        creator.role,
        creator.bio,
        creator.beat,
      ),
    )
    .filter((creator): creator is CreatorPublicProfile => Boolean(creator));

/** Directory ordering: editorial features first, then most recently published. */
const byRecent = (left: CreatorPublicProfile, right: CreatorPublicProfile) => {
  if (left.featured !== right.featured) return left.featured ? -1 : 1;
  const leftDate = left.latestPublishedAt ? new Date(left.latestPublishedAt).getTime() : 0;
  const rightDate = right.latestPublishedAt ? new Date(right.latestPublishedAt).getTime() : 0;
  if (leftDate !== rightDate) return rightDate - leftDate;
  return left.displayName.localeCompare(right.displayName);
};

export const getCreatorDirectory = async (): Promise<CreatorPublicProfile[]> => {
  const [profiles, published] = await Promise.all([
    listCreators(),
    listPublishedArticles(),
  ]);
  const byAuthor = new Map<string, Article[]>();
  for (const article of published) {
    const bucket = byAuthor.get(article.author.id) ?? [];
    bucket.push(article);
    byAuthor.set(article.author.id, bucket);
  }

  const persisted = profiles
    .map((profile) => toPublic(profile, byAuthor.get(profile.id) ?? []))
    .filter((creator) => creator.publishedCount > 0 || creator.featured);
  const handles = new Set(persisted.map((creator) => creator.username.toLowerCase()));
  const fixtures = fixturePublicProfiles().filter(
    (creator) => !handles.has(creator.username.toLowerCase()),
  );

  return [...persisted, ...fixtures].sort(byRecent);
};

export const getFeaturedCreators = async (limit = 4) => {
  const directory = await getCreatorDirectory();
  return directory.slice(0, limit);
};

export const getPublicCreator = async (
  username: string,
): Promise<{ creator: CreatorPublicProfile; stories: Story[] } | null> => {
  const profile = await getCreatorByUsername(username);
  if (profile) {
    const [articles, sponsorships] = await Promise.all([
      listPublishedByCreatorId(profile.id),
      getActiveSponsorshipMap(),
    ]);
    return {
      creator: toPublic(profile, articles),
      stories: articles
        .filter((article) => article.status === 'published')
        .map((article) => articleToStory(article, sponsorships.get(article.id))),
    };
  }

  const fixture = fixtureCreators.find(
    (creator) => creator.handle.toLowerCase() === username.toLowerCase(),
  );
  if (!fixture) return null;
  const stories = fixtureStories
    .filter((story) => story.author.handle === fixture.handle)
    .sort(
      (left, right) =>
        new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime(),
    );
  const creator = fixtureToPublic(
    fixture.handle,
    fixture.name,
    fixture.role,
    fixture.bio,
    fixture.beat,
  );
  if (!creator) return null;
  return { creator, stories };
};

export const creatorPath = (username: string) => `/creators/${username}`;
