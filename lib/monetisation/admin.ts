import { randomUUID } from 'node:crypto';
import { PublishingError } from '@/lib/publishing/errors';
import { requireAdministrator, requireProfile } from '@/lib/publishing/auth';
import {
  getPaymentIntentById,
  listAllPaymentIntents,
  markIntentStatus,
} from '@/lib/solana/payment-store';
import {
  listAllPaymentRecords,
} from '@/lib/solana/payments';
import {
  appendAudit,
  getService,
  listAllDisputes,
  listAudit,
  listDisputesByCreator,
  listServices,
  saveService,
  updateDispute,
  createDispute,
} from '@/lib/monetisation/repository';
import { listAdminCampaigns } from '@/lib/monetisation/campaigns';
import {
  validateDisputeInput,
  validateServiceInput,
} from '@/lib/monetisation/validation';
import type {
  DisputeStatus,
  MonetisationService,
  PaymentDispute,
  RefundStatus,
} from '@/lib/monetisation/types';
import type { PaymentRecord } from '@/lib/monetisation/types';

export const updateServiceConfig = async (
  key: string,
  payload: unknown,
): Promise<MonetisationService> => {
  const admin = await requireAdministrator();
  const existing = await getService(key);
  if (!existing) throw new PublishingError('NOT_FOUND', 'That paid service does not exist.');
  const service = validateServiceInput(payload, existing);
  const saved = await saveService(service);
  await appendAudit({
    actorId: admin.id,
    action: 'service.updated',
    entityType: 'service',
    entityId: saved.key,
    detail: `${saved.name}: enabled=${saved.enabled}, mandatory=${saved.mandatory}, prices=${saved.prices
      .map((price) => `${price.amount} ${price.asset}`)
      .join(' / ')}.`,
  });
  return saved;
};

export const filePaymentDispute = async (payload: unknown): Promise<PaymentDispute> => {
  const profile = await requireProfile();
  const input = validateDisputeInput(payload);
  const intent = await getPaymentIntentById(input.paymentIntentId);
  if (!intent || intent.creatorId !== profile.id) {
    throw new PublishingError('NOT_FOUND', 'That payment record no longer exists.');
  }
  const existing = await listDisputesByCreator(profile.id);
  if (
    existing.some(
      (dispute) =>
        dispute.paymentIntentId === intent.id &&
        (dispute.status === 'open' || dispute.status === 'under_review'),
    )
  ) {
    throw new PublishingError('CONFLICT', 'An open dispute already exists for this payment.');
  }

  const now = new Date().toISOString();
  const dispute: PaymentDispute = {
    id: randomUUID(),
    paymentIntentId: intent.id,
    creatorId: profile.id,
    kind: input.kind,
    status: 'open',
    note: input.note,
    refundStatus: 'none',
    previousIntentStatus: intent.status,
    createdAt: now,
    updatedAt: now,
  };
  const stored = await createDispute(dispute);
  await appendAudit({
    actorId: profile.id,
    action: 'dispute.opened',
    entityType: 'dispute',
    entityId: stored.id,
    detail: `${input.kind}: ${input.note.slice(0, 240)}`,
  });
  return stored;
};

export const listMyDisputes = async (): Promise<PaymentDispute[]> => {
  const profile = await requireProfile();
  return listDisputesByCreator(profile.id);
};

export const resolvePaymentDispute = async (
  disputeId: string,
  decision: Extract<DisputeStatus, 'under_review' | 'resolved' | 'rejected'>,
  resolution: string,
  refundStatus: RefundStatus,
): Promise<PaymentDispute> => {
  const admin = await requireAdministrator();
  const disputes = await listAllDisputes();
  const dispute = disputes.find((entry) => entry.id === disputeId);
  if (!dispute) throw new PublishingError('NOT_FOUND', 'That dispute no longer exists.');
  const text = resolution.trim();
  if (decision !== 'under_review' && text.length < 5) {
    throw new PublishingError('VALIDATION', 'Record a short resolution note.', 422, {
      resolution: 'A resolution note is required.',
    });
  }
  const now = new Date().toISOString();
  const updated = await updateDispute(dispute.id, {
    status: decision,
    resolution: text,
    refundStatus,
    ...(decision === 'resolved' || decision === 'rejected'
      ? { resolvedAt: now, resolvedBy: admin.id }
      : {}),
  });
  await appendAudit({
    actorId: admin.id,
    action: `dispute.${decision}`,
    entityType: 'dispute',
    entityId: dispute.id,
    detail: `${text || 'Review in progress.'} Refund status: ${refundStatus}.`,
  });

  if (decision === 'resolved' || decision === 'rejected') {
    const intent = await getPaymentIntentById(dispute.paymentIntentId);
    if (intent && intent.status === 'under_review' && dispute.previousIntentStatus) {
      await markIntentStatus(intent.id, dispute.previousIntentStatus);
    }
  }
  return updated;
};

export const getAdminMonetisationData = async (): Promise<{
  services: MonetisationService[];
  campaigns: Awaited<ReturnType<typeof listAdminCampaigns>>;
  payments: PaymentRecord[];
  disputes: PaymentDispute[];
  audit: Awaited<ReturnType<typeof listAudit>>;
}> => {
  await requireAdministrator();
  const [services, campaigns, payments, disputes, audit] = await Promise.all([
    listServices(),
    listAdminCampaigns(),
    listAllPaymentRecords(),
    listAllDisputes(),
    listAudit(100),
  ]);
  return { services, campaigns, payments, disputes, audit };
};

export const getAdminPaymentRecords = async (): Promise<PaymentRecord[]> => {
  await requireAdministrator();
  return listAllPaymentRecords();
};

export const getMonetisationAudit = async () => {
  await requireAdministrator();
  return listAudit(100);
};

export const markPaymentUnderReview = async (
  intentId: string,
  note: string,
): Promise<void> => {
  const admin = await requireAdministrator();
  const intent = await getPaymentIntentById(intentId);
  if (!intent) throw new PublishingError('NOT_FOUND', 'That payment no longer exists.');
  await markIntentStatus(intent.id, 'under_review', { failureReason: note.slice(0, 320) });
  await appendAudit({
    actorId: admin.id,
    action: 'payment.under_review',
    entityType: 'payment',
    entityId: intent.id,
    detail: note.slice(0, 320) || 'Manual review requested. On-chain status was not changed.',
  });
};

export const getAllPaymentIntentsForAdmin = async () => {
  await requireAdministrator();
  return listAllPaymentIntents();
};
