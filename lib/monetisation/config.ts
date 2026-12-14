import { feeSchedule } from '@/lib/solana/config';
import type { PaymentAsset, PaymentPurpose } from '@/lib/solana/types';
import { publicationTypes, type PublicationType } from '@/lib/publishing/types';
import type {
  CampaignStatus,
  DisputeKind,
  DisputeStatus,
  MonetisationService,
  SponsoredPlacement,
} from '@/lib/monetisation/types';

/**
 * Default paid services.
 *
 * Defaults exist so a fresh installation has a coherent catalogue, but the
 * persisted service rows are authoritative. Prices are decimal strings and are
 * edited in the administration surface; no feature hardcodes its own price.
 */
const now = () => new Date().toISOString();

const price = (asset: PaymentAsset, amount: string): { asset: PaymentAsset; amount: string; decimals: number } => ({
  asset,
  amount,
  decimals: asset === 'SOL' ? 9 : 6,
});

const envAmount = (name: string, fallback: string) => {
  const value = process.env[name]?.trim();
  return value && /^\d+(\.\d+)?$/.test(value) && Number(value) > 0 ? value : fallback;
};

const allTypes = [...publicationTypes];

const placementService = (
  key: string,
  name: string,
  description: string,
  placement: SponsoredPlacement,
  durationDays: number,
  solEnv: string,
  solDefault: string,
  usdcEnv: string,
  usdcDefault: string,
): MonetisationService => ({
  id: key,
  key,
  name,
  description,
  purpose: placement === 'trending_promotion' ? 'premium_service' : 'featured_placement',
  enabled: true,
  mandatory: false,
  publicationTypes: allTypes,
  prices: [
    price('SOL', envAmount(solEnv, solDefault)),
    price('USDC', envAmount(usdcEnv, usdcDefault)),
  ],
  placement,
  durationDays,
  updatedAt: now(),
});

export const defaultServices = (): MonetisationService[] => [
  {
    id: 'publication_fee',
    key: 'publication_fee',
    name: 'Publication submission fee',
    description:
      'Optional editorial submission fee. Enforcement is an environment policy decision, not a paywall on every story.',
    purpose: 'publication_fee',
    enabled: true,
    mandatory: process.env.SOLANA_PUBLICATION_FEE_REQUIRED === 'true',
    publicationTypes: allTypes,
    prices: feeSchedule(),
    updatedAt: now(),
  },
  placementService(
    'featured_homepage',
    'Homepage featured placement',
    'A labelled placement in the homepage lead area for the campaign window.',
    'homepage_featured',
    7,
    'MOSPHER_PRICE_HOMEPAGE_SOL',
    '0.25',
    'MOSPHER_PRICE_HOMEPAGE_USDC',
    '25',
  ),
  placementService(
    'featured_newsroom',
    'Newsroom featured placement',
    'A labelled placement at the top of The Wire for the campaign window.',
    'newsroom_featured',
    7,
    'MOSPHER_PRICE_NEWSROOM_SOL',
    '0.15',
    'MOSPHER_PRICE_NEWSROOM_USDC',
    '15',
  ),
  placementService(
    'featured_category',
    'Category featured placement',
    'A labelled placement in the publication category desk for the campaign window.',
    'category_featured',
    7,
    'MOSPHER_PRICE_CATEGORY_SOL',
    '0.1',
    'MOSPHER_PRICE_CATEGORY_USDC',
    '10',
  ),
  placementService(
    'trending_promotion',
    'Promoted distribution',
    'Additional labelled distribution. It never changes editorial trending or verification status.',
    'trending_promotion',
    3,
    'MOSPHER_PRICE_PROMOTED_SOL',
    '0.2',
    'MOSPHER_PRICE_PROMOTED_USDC',
    '20',
  ),
  {
    id: 'sponsored_campaign',
    key: 'sponsored_campaign',
    name: 'Sponsored publication campaign',
    description:
      'A clearly labelled sponsored campaign across eligible surfaces. Editorial approval is separate from payment.',
    purpose: 'sponsored_campaign',
    enabled: true,
    mandatory: false,
    publicationTypes: allTypes,
    prices: [
      price('SOL', envAmount('MOSPHER_PRICE_SPONSORED_SOL', '0.3')),
      price('USDC', envAmount('MOSPHER_PRICE_SPONSORED_USDC', '30')),
    ],
    durationDays: 14,
    updatedAt: now(),
  },
];

export const placementLabels: Record<SponsoredPlacement, string> = {
  homepage_featured: 'Homepage featured',
  newsroom_featured: 'Newsroom featured',
  category_featured: 'Category featured',
  trending_promotion: 'Promoted distribution',
};

export const placementServiceKey: Record<SponsoredPlacement, string> = {
  homepage_featured: 'featured_homepage',
  newsroom_featured: 'featured_newsroom',
  category_featured: 'featured_category',
  trending_promotion: 'trending_promotion',
};

export const paymentPurposeLabels: Record<PaymentPurpose, string> = {
  publication_fee: 'Publication submission fee',
  featured_placement: 'Featured placement',
  sponsored_campaign: 'Sponsored campaign',
  premium_service: 'Premium publishing service',
};

export const campaignStatusLabels: Record<CampaignStatus, string> = {
  draft: 'Draft',
  awaiting_payment: 'Awaiting payment',
  payment_confirmed: 'Payment confirmed',
  under_review: 'Under review',
  approved: 'Approved',
  active: 'Active',
  rejected: 'Rejected',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const disputeKindLabels: Record<DisputeKind, string> = {
  duplicate_payment: 'Duplicate payment',
  incorrect_amount: 'Incorrect amount',
  wrong_network: 'Wrong network',
  wrong_asset: 'Wrong asset',
  campaign_rejection: 'Campaign rejection',
  other: 'Other issue',
};

export const disputeStatusLabels: Record<DisputeStatus, string> = {
  open: 'Open',
  under_review: 'Under review',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

/** An active campaign must be inside its paid window. Expiry is evaluated at read time. */
export const campaignIsActive = (
  campaign: { status: CampaignStatus; startAt?: string; endAt?: string },
  at = new Date(),
) => {
  if (campaign.status !== 'active') return false;
  if (!campaign.startAt || !campaign.endAt) return false;
  const time = at.getTime();
  return new Date(campaign.startAt).getTime() <= time && new Date(campaign.endAt).getTime() > time;
};

/** Display completion without rewriting history on every read. */
export const effectiveCampaignStatus = (
  campaign: { status: CampaignStatus; endAt?: string },
  at = new Date(),
): CampaignStatus => {
  if (campaign.status === 'active' && campaign.endAt && new Date(campaign.endAt).getTime() <= at.getTime()) {
    return 'completed';
  }
  return campaign.status;
};

export const serviceAppliesToType = (
  service: MonetisationService,
  publicationType: PublicationType,
) =>
  service.enabled &&
  (service.publicationTypes.length === 0 || service.publicationTypes.includes(publicationType));

export const servicePriceFor = (service: MonetisationService, asset: PaymentAsset) =>
  service.prices.find((entry) => entry.asset === asset) ?? null;
