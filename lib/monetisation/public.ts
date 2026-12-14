import { cache } from 'react';
import { campaignIsActive } from '@/lib/monetisation/config';
import { listActiveCampaigns } from '@/lib/monetisation/repository';
import type { SponsorshipCampaign, SponsoredPlacement } from '@/lib/monetisation/types';
import type { Story } from '@/lib/types';

/**
 * Active sponsorship is computed at read time from approved campaigns. An
 * expired campaign cannot keep a paid placement simply because a status column
 * was not rewritten overnight.
 */
export const getActiveSponsorshipMap = cache(async (): Promise<Map<string, SponsorshipCampaign>> => {
  try {
    const campaigns = (await listActiveCampaigns()).filter((campaign) => campaignIsActive(campaign));
    const byPublication = new Map<string, SponsorshipCampaign>();
    for (const campaign of campaigns) {
      const current = byPublication.get(campaign.publicationId);
      if (!current || new Date(campaign.endAt ?? 0) > new Date(current.endAt ?? 0)) {
        byPublication.set(campaign.publicationId, campaign);
      }
    }
    return byPublication;
  } catch (error) {
    console.error('Active sponsorship lookup failed', error);
    return new Map();
  }
});

export const activeCampaignForPublication = async (
  publicationId: string,
): Promise<SponsorshipCampaign | null> => {
  const map = await getActiveSponsorshipMap();
  return map.get(publicationId) ?? null;
};

export const applySponsorship = (story: Story, campaign?: SponsorshipCampaign | null): Story => {
  if (!campaign || !campaignIsActive(campaign)) return story;
  return {
    ...story,
    sponsored: true,
    sponsorshipPlacement: campaign.placement,
    sponsorshipCampaignId: campaign.id,
    ...(campaign.placement === 'homepage_featured' ? { featured: true } : {}),
  };
};

/** Stable sponsored-first ordering. Editorial order is preserved inside each group. */
export const sponsoredFirst = (stories: Story[], placement?: SponsoredPlacement): Story[] => {
  if (!placement) return stories;
  const promoted = stories.filter(
    (story) => story.sponsorshipPlacement === placement && story.sponsored,
  );
  if (promoted.length === 0) return stories;
  const promotedSlugs = new Set(promoted.map((story) => story.slug));
  return [...promoted, ...stories.filter((story) => !promotedSlugs.has(story.slug))];
};
