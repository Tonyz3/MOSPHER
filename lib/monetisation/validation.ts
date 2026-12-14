import { PublishingError } from '@/lib/publishing/errors';
import { publicationTypes, type PublicationType } from '@/lib/publishing/types';
import { placementServiceKey } from '@/lib/monetisation/config';
import {
  sponsoredPlacements,
  type DisputeKind,
  type MonetisationService,
  type SponsoredPlacement,
} from '@/lib/monetisation/types';
import type { PaymentAsset } from '@/lib/solana/types';

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const bool = (value: unknown, fallback = false) =>
  typeof value === 'boolean' ? value : fallback;

const DECIMAL = /^\d+(\.\d+)?$/;

const validPlacement = (value: unknown): value is SponsoredPlacement =>
  typeof value === 'string' && (sponsoredPlacements as string[]).includes(value);

const validAsset = (value: unknown): value is PaymentAsset =>
  value === 'SOL' || value === 'USDC';

export const validateServiceInput = (
  value: unknown,
  existing: MonetisationService,
): MonetisationService => {
  const payload = (value ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const name = text(payload.name, 80);
  const description = text(payload.description, 320);
  if (name.length < 2) fields.name = 'Give the service a name.';
  if (description.length < 8) fields.description = 'Describe what the payer receives.';

  const prices = Array.isArray(payload.prices) ? payload.prices : existing.prices;
  const cleanedPrices = prices.map((raw) => {
    const entry = (raw ?? {}) as Record<string, unknown>;
    const asset = validAsset(entry.asset) ? entry.asset : null;
    const amount = typeof entry.amount === 'string' ? entry.amount.trim() : '';
    const decimals = asset === 'SOL' ? 9 : 6;
    if (!asset) {
      fields.prices = 'Every price needs SOL or USDC.';
      return null;
    }
    if (!DECIMAL.test(amount) || Number(amount) <= 0) {
      fields.prices = `Enter a positive ${asset} price.`;
      return null;
    }
    if ((amount.split('.')[1] ?? '').length > decimals) {
      fields.prices = `${asset} supports at most ${decimals} decimal places.`;
      return null;
    }
    return { asset, amount, decimals };
  });

  if (cleanedPrices.some((entry) => entry === null)) {
    // The field error above is enough; keep a safe fallback so the return type
    // remains explicit.
  }

  const requestedTypes = Array.isArray(payload.publicationTypes)
    ? payload.publicationTypes.filter(
        (entry): entry is PublicationType =>
          typeof entry === 'string' && (publicationTypes as string[]).includes(entry),
      )
    : existing.publicationTypes;

  const placement = validPlacement(payload.placement)
    ? payload.placement
    : existing.placement;
  const durationRaw = Number(payload.durationDays ?? existing.durationDays ?? 0);
  if (placement && (!Number.isInteger(durationRaw) || durationRaw < 1 || durationRaw > 90)) {
    fields.durationDays = 'Campaign duration must be between 1 and 90 days.';
  }

  if (Object.keys(fields).length > 0) {
    throw new PublishingError('VALIDATION', 'Check the service configuration.', 422, fields);
  }

  return {
    ...existing,
    name,
    description,
    enabled: bool(payload.enabled, existing.enabled),
    mandatory: existing.key === 'publication_fee' ? bool(payload.mandatory, existing.mandatory) : false,
    publicationTypes: requestedTypes.length > 0 ? requestedTypes : publicationTypes,
    prices: cleanedPrices.filter(
      (entry): entry is { asset: PaymentAsset; amount: string; decimals: number } => entry !== null,
    ),
    ...(placement ? { placement } : {}),
    ...(placement ? { durationDays: durationRaw } : {}),
    updatedAt: new Date().toISOString(),
  };
};

export const validateCampaignRequest = (value: unknown): {
  publicationId: string;
  placement: SponsoredPlacement;
  asset: PaymentAsset;
} => {
  const payload = (value ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const publicationId = text(payload.publicationId, 80);
  if (!publicationId) fields.publicationId = 'Choose a publication.';
  if (!validPlacement(payload.placement)) fields.placement = 'Choose a placement option.';
  if (!validAsset(payload.asset)) fields.asset = 'Choose SOL or USDC.';
  if (Object.keys(fields).length > 0) {
    throw new PublishingError('VALIDATION', 'Check the campaign request.', 422, fields);
  }
  return {
    publicationId,
    placement: payload.placement as SponsoredPlacement,
    asset: payload.asset as PaymentAsset,
  };
};

export const serviceKeyForPlacement = (placement: SponsoredPlacement) =>
  placementServiceKey[placement];

export const disputeKinds: DisputeKind[] = [
  'duplicate_payment',
  'incorrect_amount',
  'wrong_network',
  'wrong_asset',
  'campaign_rejection',
  'other',
];

export const validateDisputeInput = (value: unknown): {
  paymentIntentId: string;
  kind: DisputeKind;
  note: string;
} => {
  const payload = (value ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const paymentIntentId = text(payload.paymentIntentId, 80);
  const kind = typeof payload.kind === 'string' ? payload.kind : '';
  const note = text(payload.note, 1000);
  if (!paymentIntentId) fields.paymentIntentId = 'Payment reference is missing.';
  if (!disputeKinds.includes(kind as DisputeKind)) fields.kind = 'Choose an issue type.';
  if (note.length < 10) fields.note = 'Describe the issue in at least 10 characters.';
  if (Object.keys(fields).length > 0) {
    throw new PublishingError('VALIDATION', 'Check the dispute details.', 422, fields);
  }
  return { paymentIntentId, kind: kind as DisputeKind, note };
};
