import { stories } from '@/lib/content/stories';
import type { CreatorProfile, Story } from '@/lib/types';

const profileSeed = [
  {
    handle: 'adanwosu',
    beat: 'Markets · liquidity · macro',
    bio: 'Markets editor. Writes about the plumbing behind price moves — depth, funding and the places where a narrative can actually be expressed with size.',
    cadence: '3–4 reports / week',
  },
  {
    handle: 'kaidv',
    beat: 'Solana · consumer rails',
    bio: 'Solana correspondent. Tracks payments, wallets and the unglamorous operational work that turns an on-chain demo into a checkout flow.',
    cadence: '2–3 reports / week',
  },
  {
    handle: 'mirasol',
    beat: 'Policy · disclosure',
    bio: 'Policy reporter. Reads the text rather than the press release, with a focus on disclosure, correction duties and market access.',
    cadence: '1–2 reports / week',
  },
  {
    handle: 'theomarsh',
    beat: 'On-chain research · infrastructure',
    bio: 'On-chain research. Covers risk controls, validator economics and the data layer that prices the rest of the market.',
    cadence: '2 reports / week',
  },
  {
    handle: 'inesduarte',
    beat: 'Creator economy · payouts',
    bio: 'Creator economy. Reports on how independent research gets funded, and what on-chain payouts change about the incentives to check a claim.',
    cadence: '1–2 reports / week',
  },
] as const;

export const creators: CreatorProfile[] = profileSeed.flatMap((seed) => {
  const authored = stories.filter((story) => story.author.handle === seed.handle);
  if (authored.length === 0) return [];
  const latest = [...authored].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  )[0];
  const verified = authored.filter((story) => story.verification === 'verified').length;

  return [
    {
      handle: seed.handle,
      name: latest.author.name,
      role: latest.author.role,
      initials: latest.author.initials,
      beat: seed.beat,
      bio: seed.bio,
      cadence: seed.cadence,
      verificationRate: Math.round((verified / authored.length) * 100),
      published: authored.length,
      sources: authored.reduce((sum, story) => sum + story.sources.length, 0),
      latestSlug: latest.slug,
    },
  ];
});

/** Editorial selection, not a paywalled ranking. */
export const mostReadStories: Story[] = [
  stories.find((story) => story.slug === 'solanas-consumer-payments-stack-is-quietly-maturing'),
  stories.find((story) => story.slug === 'what-the-digital-asset-disclosure-draft-actually-says'),
  stories.find((story) => story.slug === 'the-liquidity-map-behind-this-quarters-rallies'),
].filter((story): story is Story => Boolean(story));

export const creatorByHandle = (handle: string) => creators.find((creator) => creator.handle === handle);
