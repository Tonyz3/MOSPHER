import { createClient } from '@supabase/supabase-js';
import { PublishingError } from '@/lib/publishing/errors';
import { supabaseServiceKey, supabaseUrl } from '@/lib/supabase/env';
import { defaultServices } from '@/lib/monetisation/config';
import type { PaymentIntentStatus } from '@/lib/solana/types';
import type {
  MonetisationAuditEntry,
  MonetisationService,
  PaymentDispute,
  SponsorshipCampaign,
} from '@/lib/monetisation/types';

/**
 * Supabase monetisation adapter.
 *
 * Every write goes through the service role on the server. Browser roles have
 * no insert/update policies on campaigns, disputes or the audit log, so a
 * creator cannot approve a campaign or fabricate a paid placement.
 */

const serviceKey = () => supabaseServiceKey();

const serviceClient = () => {
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key) {
    throw new PublishingError(
      'CONFIGURATION',
      'Monetisation administration is not available right now. Please try again later.',
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};

type ServiceRow = {
  id: string;
  key: string;
  name: string;
  description: string;
  purpose: MonetisationService['purpose'];
  enabled: boolean;
  mandatory: boolean;
  publication_types: string[] | null;
  prices: MonetisationService['prices'] | string;
  placement: MonetisationService['placement'] | null;
  duration_days: number | null;
  updated_at: string;
};

type CampaignRow = {
  id: string;
  publication_id: string;
  publication_slug: string;
  publication_title: string;
  creator_id: string;
  placement: SponsorshipCampaign['placement'];
  service_key: string;
  status: SponsorshipCampaign['status'];
  price_amount: string | number;
  price_asset: SponsorshipCampaign['priceAsset'];
  price_base_units: string | number;
  duration_days: number;
  start_at: string | null;
  end_at: string | null;
  payment_intent_id: string | null;
  payment_id: string | null;
  paid_at: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
};

type DisputeRow = {
  id: string;
  payment_intent_id: string;
  creator_id: string;
  kind: PaymentDispute['kind'];
  status: PaymentDispute['status'];
  note: string;
  resolution: string | null;
  refund_status: PaymentDispute['refundStatus'];
  previous_intent_status: PaymentIntentStatus | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
};

type AuditRow = {
  id: string;
  actor_id: string;
  action: string;
  entity_type: MonetisationAuditEntry['entityType'];
  entity_id: string;
  detail: string;
  created_at: string;
};

const parsePrices = (value: ServiceRow['prices']): MonetisationService['prices'] => {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const serviceFromRow = (row: ServiceRow): MonetisationService => ({
  id: row.id,
  key: row.key,
  name: row.name,
  description: row.description,
  purpose: row.purpose,
  enabled: row.enabled,
  mandatory: row.mandatory,
  publicationTypes: (row.publication_types ?? []) as MonetisationService['publicationTypes'],
  prices: parsePrices(row.prices),
  ...(row.placement ? { placement: row.placement } : {}),
  ...(row.duration_days !== null ? { durationDays: row.duration_days } : {}),
  updatedAt: row.updated_at,
});

const campaignFromRow = (row: CampaignRow): SponsorshipCampaign => ({
  id: row.id,
  publicationId: row.publication_id,
  publicationSlug: row.publication_slug,
  publicationTitle: row.publication_title,
  creatorId: row.creator_id,
  placement: row.placement,
  serviceKey: row.service_key,
  status: row.status,
  priceAmount: String(row.price_amount),
  priceAsset: row.price_asset,
  priceBaseUnits: String(row.price_base_units),
  durationDays: row.duration_days,
  ...(row.start_at ? { startAt: row.start_at } : {}),
  ...(row.end_at ? { endAt: row.end_at } : {}),
  ...(row.payment_intent_id ? { paymentIntentId: row.payment_intent_id } : {}),
  ...(row.payment_id ? { paymentId: row.payment_id } : {}),
  ...(row.paid_at ? { paidAt: row.paid_at } : {}),
  ...(row.submitted_at ? { submittedAt: row.submitted_at } : {}),
  ...(row.approved_at ? { approvedAt: row.approved_at } : {}),
  ...(row.approved_by ? { approvedBy: row.approved_by } : {}),
  ...(row.rejection_reason ? { rejectionReason: row.rejection_reason } : {}),
  ...(row.cancellation_reason ? { cancellationReason: row.cancellation_reason } : {}),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const disputeFromRow = (row: DisputeRow): PaymentDispute => ({
  id: row.id,
  paymentIntentId: row.payment_intent_id,
  creatorId: row.creator_id,
  kind: row.kind,
  status: row.status,
  note: row.note,
  ...(row.resolution ? { resolution: row.resolution } : {}),
  refundStatus: row.refund_status,
  ...(row.previous_intent_status
    ? { previousIntentStatus: row.previous_intent_status }
    : {}),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  ...(row.resolved_at ? { resolvedAt: row.resolved_at } : {}),
  ...(row.resolved_by ? { resolvedBy: row.resolved_by } : {}),
});

const auditFromRow = (row: AuditRow): MonetisationAuditEntry => ({
  id: row.id,
  actorId: row.actor_id,
  action: row.action,
  entityType: row.entity_type,
  entityId: row.entity_id,
  detail: row.detail,
  createdAt: row.created_at,
});

const serviceRow = (service: MonetisationService) => ({
  key: service.key,
  name: service.name,
  description: service.description,
  purpose: service.purpose,
  enabled: service.enabled,
  mandatory: service.mandatory,
  publication_types: service.publicationTypes,
  prices: service.prices,
  placement: service.placement ?? null,
  duration_days: service.durationDays ?? null,
  updated_at: service.updatedAt,
});

const campaignRow = (campaign: SponsorshipCampaign) => ({
  publication_id: campaign.publicationId,
  publication_slug: campaign.publicationSlug,
  publication_title: campaign.publicationTitle,
  creator_id: campaign.creatorId,
  placement: campaign.placement,
  service_key: campaign.serviceKey,
  status: campaign.status,
  price_amount: campaign.priceAmount,
  price_asset: campaign.priceAsset,
  price_base_units: campaign.priceBaseUnits,
  duration_days: campaign.durationDays,
  start_at: campaign.startAt ?? null,
  end_at: campaign.endAt ?? null,
  payment_intent_id: campaign.paymentIntentId ?? null,
  payment_id: campaign.paymentId ?? null,
  paid_at: campaign.paidAt ?? null,
  submitted_at: campaign.submittedAt ?? null,
  approved_at: campaign.approvedAt ?? null,
  approved_by: campaign.approvedBy ?? null,
  rejection_reason: campaign.rejectionReason ?? null,
  cancellation_reason: campaign.cancellationReason ?? null,
  updated_at: campaign.updatedAt,
});

const campaignPatchRow = (patch: Partial<SponsorshipCampaign>) => {
  const row: Record<string, unknown> = {};
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.startAt !== undefined) row.start_at = patch.startAt;
  if (patch.endAt !== undefined) row.end_at = patch.endAt;
  if (patch.paymentIntentId !== undefined) row.payment_intent_id = patch.paymentIntentId;
  if (patch.paymentId !== undefined) row.payment_id = patch.paymentId;
  if (patch.paidAt !== undefined) row.paid_at = patch.paidAt;
  if (patch.submittedAt !== undefined) row.submitted_at = patch.submittedAt;
  if (patch.approvedAt !== undefined) row.approved_at = patch.approvedAt;
  if (patch.approvedBy !== undefined) row.approved_by = patch.approvedBy;
  if (patch.rejectionReason !== undefined) row.rejection_reason = patch.rejectionReason;
  if (patch.cancellationReason !== undefined) row.cancellation_reason = patch.cancellationReason;
  row.updated_at = new Date().toISOString();
  return row;
};

export const supabaseEnsureServices = async (): Promise<MonetisationService[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('monetisation_services')
    .select('*')
    .order('key');
  if (error) {
    console.error('Supabase monetisation services read failed', error.message);
    throw new PublishingError('UPSTREAM', 'Could not read the monetisation service catalogue.');
  }
  const services = (data ?? []).map((row) => serviceFromRow(row as ServiceRow));
  if (services.length > 0) return services;

  const seeds = defaultServices();
  const { data: inserted, error: insertError } = await client
    .from('monetisation_services')
    .insert(seeds.map(serviceRow))
    .select('*');
  if (insertError) {
    console.error('Supabase monetisation services seed failed', insertError.message);
    throw new PublishingError('UPSTREAM', 'Could not initialise the monetisation service catalogue.');
  }
  return (inserted ?? []).map((row) => serviceFromRow(row as ServiceRow));
};

export const supabaseListServices = async () => supabaseEnsureServices();

export const supabaseGetService = async (key: string): Promise<MonetisationService | null> => {
  const services = await supabaseEnsureServices();
  return services.find((service) => service.key === key) ?? null;
};

export const supabaseSaveService = async (
  service: MonetisationService,
): Promise<MonetisationService> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('monetisation_services')
    .upsert({ ...serviceRow(service), id: service.id }, { onConflict: 'key' })
    .select('*')
    .single<ServiceRow>();
  if (error || !data) {
    console.error('Supabase monetisation service save failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not save the monetisation service.');
  }
  return serviceFromRow(data);
};

export const supabaseCreateCampaign = async (
  campaign: SponsorshipCampaign,
): Promise<SponsorshipCampaign> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .insert({ ...campaignRow(campaign), id: campaign.id, created_at: campaign.createdAt })
    .select('*')
    .single<CampaignRow>();
  if (error || !data) {
    console.error('Supabase campaign insert failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not record the sponsorship campaign.');
  }
  return campaignFromRow(data);
};

export const supabaseGetCampaign = async (id: string): Promise<SponsorshipCampaign | null> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .select('*')
    .eq('id', id)
    .maybeSingle<CampaignRow>();
  if (error) throw new PublishingError('UPSTREAM', 'Could not read the sponsorship campaign.');
  return data ? campaignFromRow(data) : null;
};

export const supabaseGetCampaignForCreator = async (
  id: string,
  creatorId: string,
): Promise<SponsorshipCampaign | null> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .select('*')
    .eq('id', id)
    .eq('creator_id', creatorId)
    .maybeSingle<CampaignRow>();
  if (error) throw new PublishingError('UPSTREAM', 'Could not read the sponsorship campaign.');
  return data ? campaignFromRow(data) : null;
};

export const supabaseListCampaignsByCreator = async (
  creatorId: string,
): Promise<SponsorshipCampaign[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read your sponsorship campaigns.');
  return (data ?? []).map((row) => campaignFromRow(row as CampaignRow));
};

export const supabaseListCampaignsByPublication = async (
  publicationId: string,
): Promise<SponsorshipCampaign[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .select('*')
    .eq('publication_id', publicationId)
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read publication campaigns.');
  return (data ?? []).map((row) => campaignFromRow(row as CampaignRow));
};

export const supabaseListAllCampaigns = async (): Promise<SponsorshipCampaign[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read sponsorship campaigns.');
  return (data ?? []).map((row) => campaignFromRow(row as CampaignRow));
};

export const supabaseListActiveCampaigns = async (): Promise<SponsorshipCampaign[]> => {
  const client = serviceClient();
  const now = new Date().toISOString();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .select('*')
    .eq('status', 'active')
    .lte('start_at', now)
    .gt('end_at', now);
  if (error) throw new PublishingError('UPSTREAM', 'Could not read active sponsorship campaigns.');
  return (data ?? []).map((row) => campaignFromRow(row as CampaignRow));
};

export const supabaseUpdateCampaign = async (
  id: string,
  patch: Partial<SponsorshipCampaign>,
): Promise<SponsorshipCampaign> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('sponsorship_campaigns')
    .update(campaignPatchRow(patch))
    .eq('id', id)
    .select('*')
    .single<CampaignRow>();
  if (error || !data) {
    console.error('Supabase campaign update failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not update the sponsorship campaign.');
  }
  return campaignFromRow(data);
};

export const supabaseCreateDispute = async (dispute: PaymentDispute): Promise<PaymentDispute> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('payment_disputes')
    .insert({
      id: dispute.id,
      payment_intent_id: dispute.paymentIntentId,
      creator_id: dispute.creatorId,
      kind: dispute.kind,
      status: dispute.status,
      note: dispute.note,
      resolution: dispute.resolution ?? null,
      refund_status: dispute.refundStatus,
      previous_intent_status: dispute.previousIntentStatus ?? null,
      created_at: dispute.createdAt,
      updated_at: dispute.updatedAt,
    })
    .select('*')
    .single<DisputeRow>();
  if (error || !data) {
    console.error('Supabase dispute insert failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not record the payment dispute.');
  }
  return disputeFromRow(data);
};

export const supabaseGetDispute = async (id: string): Promise<PaymentDispute | null> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('payment_disputes')
    .select('*')
    .eq('id', id)
    .maybeSingle<DisputeRow>();
  if (error) throw new PublishingError('UPSTREAM', 'Could not read the payment dispute.');
  return data ? disputeFromRow(data) : null;
};

export const supabaseListDisputesByCreator = async (
  creatorId: string,
): Promise<PaymentDispute[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('payment_disputes')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read your payment disputes.');
  return (data ?? []).map((row) => disputeFromRow(row as DisputeRow));
};

export const supabaseListAllDisputes = async (): Promise<PaymentDispute[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('payment_disputes')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new PublishingError('UPSTREAM', 'Could not read payment disputes.');
  return (data ?? []).map((row) => disputeFromRow(row as DisputeRow));
};

export const supabaseUpdateDispute = async (
  id: string,
  patch: Partial<PaymentDispute>,
): Promise<PaymentDispute> => {
  const client = serviceClient();
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.resolution !== undefined) row.resolution = patch.resolution;
  if (patch.refundStatus !== undefined) row.refund_status = patch.refundStatus;
  if (patch.resolvedAt !== undefined) row.resolved_at = patch.resolvedAt;
  if (patch.resolvedBy !== undefined) row.resolved_by = patch.resolvedBy;
  const { data, error } = await client
    .from('payment_disputes')
    .update(row)
    .eq('id', id)
    .select('*')
    .single<DisputeRow>();
  if (error || !data) {
    console.error('Supabase dispute update failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not update the payment dispute.');
  }
  return disputeFromRow(data);
};

export const supabaseAppendAudit = async (
  entry: Omit<MonetisationAuditEntry, 'id' | 'createdAt'>,
): Promise<MonetisationAuditEntry> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('monetisation_audit')
    .insert({
      actor_id: entry.actorId,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      detail: entry.detail,
    })
    .select('*')
    .single<AuditRow>();
  if (error || !data) {
    console.error('Supabase monetisation audit insert failed', error?.message);
    throw new PublishingError('UPSTREAM', 'Could not record the monetisation audit entry.');
  }
  return auditFromRow(data);
};

export const supabaseListAudit = async (limit = 100): Promise<MonetisationAuditEntry[]> => {
  const client = serviceClient();
  const { data, error } = await client
    .from('monetisation_audit')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new PublishingError('UPSTREAM', 'Could not read the monetisation audit log.');
  return (data ?? []).map((row) => auditFromRow(row as AuditRow));
};
