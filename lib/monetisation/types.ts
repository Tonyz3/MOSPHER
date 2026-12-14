import type { PublicationType } from '@/lib/publishing/types';
import type {
  FeeSchedule,
  PaymentAsset,
  PaymentIntent,
  PaymentIntentStatus,
  PaymentPurpose,
  VerifiedPayment,
} from '@/lib/solana/types';

export type SponsoredPlacement =
  | 'homepage_featured'
  | 'newsroom_featured'
  | 'category_featured'
  | 'trending_promotion';

export const sponsoredPlacements: SponsoredPlacement[] = [
  'homepage_featured',
  'newsroom_featured',
  'category_featured',
  'trending_promotion',
];

export type CampaignStatus =
  | 'draft'
  | 'awaiting_payment'
  | 'payment_confirmed'
  | 'under_review'
  | 'approved'
  | 'active'
  | 'rejected'
  | 'completed'
  | 'cancelled';

/**
 * A configurable paid service. Prices are decimal strings and are converted to
 * integer base units only when an intent is built; there is no floating-point
 * money anywhere in the flow.
 */
export interface MonetisationService {
  id: string;
  key: string;
  name: string;
  description: string;
  purpose: PaymentPurpose;
  enabled: boolean;
  mandatory: boolean;
  publicationTypes: PublicationType[];
  prices: FeeSchedule[];
  /** Required for sponsored placements. */
  placement?: SponsoredPlacement;
  durationDays?: number;
  updatedAt: string;
}

export interface SponsorshipCampaign {
  id: string;
  publicationId: string;
  publicationSlug: string;
  publicationTitle: string;
  creatorId: string;
  placement: SponsoredPlacement;
  serviceKey: string;
  status: CampaignStatus;
  priceAmount: string;
  priceAsset: PaymentAsset;
  priceBaseUnits: string;
  durationDays: number;
  startAt?: string;
  endAt?: string;
  paymentIntentId?: string;
  paymentId?: string;
  paidAt?: string;
  submittedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type DisputeKind =
  | 'duplicate_payment'
  | 'incorrect_amount'
  | 'wrong_network'
  | 'wrong_asset'
  | 'campaign_rejection'
  | 'other';

export type DisputeStatus = 'open' | 'under_review' | 'resolved' | 'rejected';

/**
 * Refund tracking is deliberately separate from dispute resolution. A resolved
 * dispute does not claim that an on-chain transfer was reversed.
 */
export type RefundStatus = 'none' | 'requested' | 'approved' | 'sent' | 'declined';

export interface PaymentDispute {
  id: string;
  paymentIntentId: string;
  creatorId: string;
  kind: DisputeKind;
  status: DisputeStatus;
  note: string;
  resolution?: string;
  refundStatus: RefundStatus;
  previousIntentStatus?: PaymentIntentStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface MonetisationAuditEntry {
  id: string;
  actorId: string;
  action: string;
  entityType: 'payment' | 'campaign' | 'service' | 'dispute';
  entityId: string;
  detail: string;
  createdAt: string;
}

/** A creator-facing payment row, joining the intent to a receipt when one exists. */
export interface PaymentRecord {
  intent: PaymentIntent;
  payment?: VerifiedPayment;
  campaign?: SponsorshipCampaign;
  publicationTitle?: string;
  publicationSlug?: string;
  displayStatus:
    | 'Pending'
    | 'Submitted'
    | 'Confirming'
    | 'Confirmed'
    | 'Failed'
    | 'Expired'
    | 'Under review';
  checkoutUrl: string;
  explorerUrl?: string;
}

export interface CheckoutSummary {
  intent: PaymentIntent;
  payment?: VerifiedPayment;
  service: MonetisationService;
  campaign?: SponsorshipCampaign;
  publicationTitle: string;
  publicationSlug: string;
  displayStatus: PaymentRecord['displayStatus'];
  explorerUrl?: string;
  partnerName: string;
}
