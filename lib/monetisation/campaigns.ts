import { randomUUID } from 'node:crypto';
import { PublishingError } from '@/lib/publishing/errors';
import { getMyArticle } from '@/lib/publishing/articles';
import { requireEditor, requireProfile } from '@/lib/publishing/auth';
import { decimalToBaseUnits } from '@/lib/solana/config';
import {
  createCampaignPayment,
  getPaymentRecord,
} from '@/lib/solana/payments';
import { getVerifiedPaymentForCampaign } from '@/lib/solana/payment-store';
import {
  campaignIsActive,
  campaignStatusLabels,
  effectiveCampaignStatus,
  servicePriceFor,
} from '@/lib/monetisation/config';
import {
  appendAudit,
  createCampaign,
  getCampaign,
  getCampaignForCreator,
  getService,
  listCampaignsByCreator,
  listCampaignsByPublication,
  listAllCampaigns,
  updateCampaign,
} from '@/lib/monetisation/repository';
import {
  serviceKeyForPlacement,
  validateCampaignRequest,
} from '@/lib/monetisation/validation';
import type { PaymentIntentView } from '@/lib/solana/types';
import type {
  CampaignStatus,
  SponsorshipCampaign,
} from '@/lib/monetisation/types';

export type CampaignRequestResult = {
  campaign: SponsorshipCampaign;
  intent?: PaymentIntentView;
  warning?: string;
};

const openStatuses: CampaignStatus[] = [
  'awaiting_payment',
  'payment_confirmed',
  'under_review',
  'approved',
  'active',
];

export const requestSponsorship = async (
  payload: unknown,
): Promise<CampaignRequestResult> => {
  const profile = await requireProfile();
  const input = validateCampaignRequest(payload);
  const article = await getMyArticle(input.publicationId);
  if (article.status !== 'published') {
    throw new PublishingError(
      'VALIDATION',
      'Only a published publication can carry a paid placement.',
      422,
      { publicationId: 'Publish the story before requesting placement.' },
    );
  }

  const serviceKey = serviceKeyForPlacement(input.placement);
  const service = await getService(serviceKey);
  if (!service || !service.enabled) {
    throw new PublishingError(
      'CONFIGURATION',
      'That placement option is not enabled. Nothing was charged.',
    );
  }
  const price = servicePriceFor(service, input.asset);
  if (!price) {
    throw new PublishingError('VALIDATION', `This placement does not accept ${input.asset}.`);
  }

  const existing = (await listCampaignsByPublication(article.id)).find(
    (campaign) =>
      campaign.placement === input.placement && openStatuses.includes(campaign.status),
  );
  if (existing) {
    throw new PublishingError(
      'CONFLICT',
      'This publication already has an open campaign for that placement.',
      409,
      { placement: `Existing campaign: ${campaignStatusLabels[existing.status]}.` },
    );
  }

  const now = new Date().toISOString();
  const campaign: SponsorshipCampaign = {
    id: randomUUID(),
    publicationId: article.id,
    publicationSlug: article.slug,
    publicationTitle: article.title,
    creatorId: profile.id,
    placement: input.placement,
    serviceKey,
    status: 'awaiting_payment',
    priceAmount: price.amount,
    priceAsset: input.asset,
    priceBaseUnits: decimalToBaseUnits(price.amount, price.decimals).toString(),
    durationDays: service.durationDays ?? 7,
    createdAt: now,
    updatedAt: now,
  };

  const stored = await createCampaign(campaign);
  await appendAudit({
    actorId: profile.id,
    action: 'campaign.created',
    entityType: 'campaign',
    entityId: stored.id,
    detail: `${stored.placement} requested for "${stored.publicationTitle}" at ${stored.priceAmount} ${stored.priceAsset}.`,
  });

  try {
    const intent = await createCampaignPayment(stored.id, input.asset);
    return { campaign: (await getCampaign(stored.id)) ?? stored, intent };
  } catch (error) {
    const warning =
      error instanceof Error
        ? `${error.message} The campaign is saved as awaiting payment; retry when payment is configured.`
        : 'Payment could not be started. The campaign is saved as awaiting payment.';
    return { campaign: (await getCampaign(stored.id)) ?? stored, warning };
  }
};

export const startCampaignPayment = async (
  campaignId: string,
  asset: unknown,
): Promise<PaymentIntentView> => createCampaignPayment(campaignId, asset);

export const submitCampaign = async (campaignId: string): Promise<SponsorshipCampaign> => {
  const profile = await requireProfile();
  const campaign = await getCampaignForCreator(campaignId, profile.id);
  if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
  if (campaign.status !== 'payment_confirmed') {
    throw new PublishingError(
      'CONFLICT',
      `Only a paid campaign can be submitted for approval. This one is ${campaignStatusLabels[campaign.status]}.`,
    );
  }
  const payment = await getVerifiedPaymentForCampaign(campaign.id);
  if (!payment) {
    throw new PublishingError(
      'PAYMENT_REQUIRED',
      'The campaign payment is not server-verified. Nothing was submitted.',
      402,
    );
  }
  const updated = await updateCampaign(campaign.id, {
    status: 'under_review',
    submittedAt: new Date().toISOString(),
  });
  await appendAudit({
    actorId: profile.id,
    action: 'campaign.submitted',
    entityType: 'campaign',
    entityId: campaign.id,
    detail: 'Creator submitted the paid campaign for editorial approval.',
  });
  return updated;
};

export type CampaignDecisionResult = {
  status: Extract<CampaignStatus, 'active' | 'rejected'>;
  startAt?: string;
  endAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
};

/**
 * Pure decision projection so the approval/rejection rules can be tested
 * without a session. It never fabricates a payment: the caller must still
 * prove a verified receipt first.
 */
export const buildCampaignDecision = (
  campaign: Pick<SponsorshipCampaign, 'durationDays'>,
  decision: 'approved' | 'rejected',
  note: string,
  editorId: string,
  at = new Date(),
): CampaignDecisionResult => {
  if (decision === 'approved') {
    const start = at;
    const end = new Date(start.getTime() + campaign.durationDays * 24 * 60 * 60 * 1000);
    return {
      status: 'active',
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      approvedAt: start.toISOString(),
      approvedBy: editorId,
      rejectionReason: '',
    };
  }
  const reason = note.trim();
  if (reason.length < 8) {
    throw new PublishingError('VALIDATION', 'Give a clear reason for rejecting the campaign.', 422, {
      note: 'At least 8 characters.',
    });
  }
  return { status: 'rejected', rejectionReason: reason };
};

export const reviewCampaign = async (
  campaignId: string,
  decision: 'approved' | 'rejected',
  note: string,
): Promise<SponsorshipCampaign> => {
  const editor = await requireEditor();
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
  if (campaign.creatorId === editor.id) {
    throw new PublishingError(
      'FORBIDDEN',
      'Editors cannot approve or reject their own paid campaign.',
    );
  }
  if (campaign.status !== 'under_review' && campaign.status !== 'payment_confirmed') {
    throw new PublishingError(
      'CONFLICT',
      `This campaign is ${campaignStatusLabels[campaign.status]} and cannot be reviewed.`,
    );
  }
  const payment = await getVerifiedPaymentForCampaign(campaign.id);
  if (!payment) {
    throw new PublishingError(
      'PAYMENT_REQUIRED',
      'A verified campaign payment is required before approval.',
      402,
    );
  }

  if (decision === 'approved') {
    const patch = buildCampaignDecision(campaign, 'approved', note, editor.id);
    const updated = await updateCampaign(campaign.id, patch);
    await appendAudit({
      actorId: editor.id,
      action: 'campaign.approved',
      entityType: 'campaign',
      entityId: campaign.id,
      detail: `Campaign approved until ${patch.endAt}. Payment verified separately; editorial approval was not purchased.`,
    });
    return updated;
  }

  const patch = buildCampaignDecision(campaign, 'rejected', note, editor.id);
  const updated = await updateCampaign(campaign.id, patch);
  await appendAudit({
    actorId: editor.id,
    action: 'campaign.rejected',
    entityType: 'campaign',
    entityId: campaign.id,
    detail: `Campaign rejected: ${patch.rejectionReason}. Payment remains recorded; no automatic refund was issued.`,
  });
  return updated;
};

export const cancelCampaign = async (
  campaignId: string,
  reason: string,
): Promise<SponsorshipCampaign> => {
  const profile = await requireProfile();
  const campaign = await getCampaignForCreator(campaignId, profile.id);
  if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
  if (['active', 'completed', 'cancelled', 'rejected'].includes(campaign.status)) {
    throw new PublishingError(
      'CONFLICT',
      `A ${campaignStatusLabels[campaign.status].toLowerCase()} campaign cannot be cancelled here.`,
    );
  }
  const updated = await updateCampaign(campaign.id, {
    status: 'cancelled',
    cancellationReason: reason.trim().slice(0, 320) || 'Cancelled by creator.',
  });
  await appendAudit({
    actorId: profile.id,
    action: 'campaign.cancelled',
    entityType: 'campaign',
    entityId: campaign.id,
    detail: updated.cancellationReason ?? 'Cancelled by creator.',
  });
  return updated;
};

export const suspendCampaign = async (
  campaignId: string,
  reason: string,
): Promise<SponsorshipCampaign> => {
  const editor = await requireEditor();
  const campaign = await getCampaign(campaignId);
  if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
  const updated = await updateCampaign(campaign.id, {
    status: 'cancelled',
    cancellationReason: reason.trim().slice(0, 320) || 'Suspended by the desk.',
  });
  await appendAudit({
    actorId: editor.id,
    action: 'campaign.suspended',
    entityType: 'campaign',
    entityId: campaign.id,
    detail: updated.cancellationReason ?? 'Suspended by the desk.',
  });
  return updated;
};

export const listMyCampaigns = async (): Promise<SponsorshipCampaign[]> => {
  const profile = await requireProfile();
  const campaigns = await listCampaignsByCreator(profile.id);
  return campaigns.map((campaign) => ({
    ...campaign,
    status: effectiveCampaignStatus(campaign),
  }));
};

export const listAdminCampaigns = async (): Promise<SponsorshipCampaign[]> => {
  await requireEditor();
  const campaigns = await listAllCampaigns();
  return campaigns.map((campaign) => ({
    ...campaign,
    status: effectiveCampaignStatus(campaign),
  }));
};

export const listPublicCampaignsForPublication = async (
  publicationId: string,
): Promise<SponsorshipCampaign[]> =>
  (await listCampaignsByPublication(publicationId)).filter((campaign) =>
    campaignIsActive(campaign),
  );

export const getCampaignRecord = async (campaignId: string) => {
  const profile = await requireProfile();
  const campaign = await getCampaignForCreator(campaignId, profile.id);
  if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
  const payment = campaign.paymentIntentId
    ? await getPaymentRecord(campaign.paymentIntentId)
    : null;
  return { campaign, payment };
};
