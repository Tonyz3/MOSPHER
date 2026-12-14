import { randomUUID } from 'node:crypto';
import { PublishingError } from '@/lib/publishing/errors';
import { getArticleForPayment, getMyArticle } from '@/lib/publishing/articles';
import { requireProfile } from '@/lib/publishing/auth';
import type { PublishingProfile } from '@/lib/publishing/types';
import { isPublicKeyString, isSignatureString } from '@/lib/solana/base58';
import {
  assertGenesisHash,
  decimalToBaseUnits,
  explorerUrl,
  publicSolanaConfig,
  solanaCluster,
  solanaTreasuryAddress,
  solanaUsdcMint,
} from '@/lib/solana/config';
import {
  getPaymentIntent,
  getPaymentIntentById,
  getVerifiedPayment,
  getVerifiedPaymentByIntent,
  getVerifiedPaymentForCampaign,
  isSignatureUsed,
  listAllPaymentIntents,
  listPaymentIntentsByCreator,
  markIntentStatus,
  markIntentVerified,
  savePaymentIntent,
} from '@/lib/solana/payment-store';
import {
  getGenesisHash,
  getParsedTransaction,
  waitForParsedTransaction,
} from '@/lib/solana/rpc';
import { buildPaymentTransaction } from '@/lib/solana/transaction';
import { assertLandedPayment } from '@/lib/solana/verification';
import type {
  PaymentAsset,
  PaymentIntent,
  PaymentIntentView,
  VerifiedPayment,
} from '@/lib/solana/types';
import {
  campaignIsActive,
  serviceAppliesToType,
  servicePriceFor,
} from '@/lib/monetisation/config';
import {
  appendAudit,
  getCampaign,
  getCampaignForCreator,
  getService,
  updateCampaign,
} from '@/lib/monetisation/repository';
import type { CheckoutSummary, PaymentRecord, SponsorshipCampaign } from '@/lib/monetisation/types';

export { assertLandedPayment };

const INTENT_TTL_MS = 30 * 60 * 1000;
const VERIFY_GRACE_MS = 30 * 60 * 1000;

/** The configured RPC must belong to the cluster the intent was created on. */
const assertRpcCluster = async () => {
  const genesisHash = await getGenesisHash();
  assertGenesisHash(genesisHash, solanaCluster());
};

const parseAsset = (value: unknown): PaymentAsset => {
  if (value === 'SOL' || value === 'USDC') return value;
  throw new PublishingError('VALIDATION', 'Choose SOL or USDC.', 422, {
    asset: 'Choose SOL or USDC.',
  });
};

export const paymentDisplayStatus = (
  intent: PaymentIntent,
  payment?: VerifiedPayment,
): PaymentRecord['displayStatus'] => {
  if (payment || intent.status === 'verified') return 'Confirmed';
  if (intent.status === 'submitted') return 'Submitted';
  if (intent.status === 'confirming') return 'Confirming';
  if (intent.status === 'failed') return 'Failed';
  if (intent.status === 'expired') return 'Expired';
  if (intent.status === 'under_review') return 'Under review';
  return 'Pending';
};

const transactionExplorer = (signature: string) => explorerUrl(signature, 'tx');

const serviceOrThrow = async (key: string) => {
  const service = await getService(key);
  if (!service) {
    throw new PublishingError(
      'CONFIGURATION',
      `The paid service "${key}" is not configured. Nothing was charged.`,
    );
  }
  if (!service.enabled) {
    throw new PublishingError(
      'CONFIGURATION',
      `The paid service "${service.name}" is disabled. Nothing was charged.`,
    );
  }
  return service;
};

const createIntent = async (input: {
  profile: PublishingProfile;
  articleId: string;
  purpose: PaymentIntent['purpose'];
  campaignId?: string;
  serviceKey: string;
  asset: PaymentAsset;
  amount: string;
  decimals: number;
}): Promise<{ intent: PaymentIntent; view: PaymentIntentView }> => {
  const treasury = solanaTreasuryAddress();
  if (!treasury) {
    throw new PublishingError(
      'CONFIGURATION',
      'SOLANA_TREASURY_ADDRESS is not configured. Payment is disabled; nothing was charged.',
    );
  }
  if (!input.profile.walletAddress) {
    throw new PublishingError(
      'VALIDATION',
      'Link and verify a Solana wallet before paying.',
      422,
      { walletAddress: 'Connect a wallet and sign the link challenge first.' },
    );
  }
  if (input.asset === 'USDC' && !isPublicKeyString(solanaUsdcMint())) {
    throw new PublishingError(
      'CONFIGURATION',
      `USDC is not configured for ${solanaCluster()}. Set SOLANA_USDC_MINT to a known mint before accepting USDC.`,
    );
  }

  await assertRpcCluster();

  const amountBaseUnits = decimalToBaseUnits(input.amount, input.decimals);
  const id = randomUUID();
  const reference = randomUUID().replace(/-/g, '');
  const memo = `mospher:${input.purpose}:${id}:${reference}`;
  const transaction = await buildPaymentTransaction({
    payer: input.profile.walletAddress,
    treasury,
    asset: input.asset,
    amountBaseUnits: amountBaseUnits.toString(),
    usdcMint: solanaUsdcMint(),
    memo,
  });

  const now = new Date();
  const intent: PaymentIntent = {
    id,
    articleId: input.articleId,
    creatorId: input.profile.id,
    purpose: input.purpose,
    ...(input.campaignId ? { campaignId: input.campaignId } : {}),
    serviceKey: input.serviceKey,
    asset: input.asset,
    amount: input.amount,
    amountBaseUnits: amountBaseUnits.toString(),
    decimals: input.decimals,
    cluster: solanaCluster(),
    reference,
    walletAddress: input.profile.walletAddress,
    treasuryAddress: treasury,
    memo,
    status: 'pending',
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + INTENT_TTL_MS).toISOString(),
  };

  const stored = await savePaymentIntent(intent);
  return {
    intent: stored,
    view: {
      id: stored.id,
      articleId: stored.articleId,
      purpose: stored.purpose,
      ...(stored.campaignId ? { campaignId: stored.campaignId } : {}),
      serviceKey: stored.serviceKey,
      asset: stored.asset,
      amount: stored.amount,
      cluster: stored.cluster,
      reference: stored.reference,
      treasuryAddress: stored.treasuryAddress,
      memo: stored.memo,
      expiresAt: stored.expiresAt,
      transaction,
      explorerUrl: explorerUrl(stored.treasuryAddress, 'address'),
    },
  };
};

export const getPublicationFeeStatus = async (articleId: string) => {
  const profile = await requireProfile();
  await getMyArticle(articleId); // ownership check before exposing fee state
  const payment = await getVerifiedPayment(articleId, profile.id, 'publication_fee');
  const service = await getService('publication_fee');
  return {
    required: Boolean(service?.mandatory),
    config: publicSolanaConfig(),
    payment,
    walletAddress: profile.walletAddress ?? null,
  };
};

export const createPublicationPayment = async (
  articleId: string,
  rawAsset: unknown,
): Promise<PaymentIntentView> => {
  const profile = await requireProfile();
  const article = await getMyArticle(articleId);
  if (article.status !== 'draft') {
    throw new PublishingError(
      'CONFLICT',
      'Publication fees apply to drafts. This story is already published.',
    );
  }
  const existing = await getVerifiedPayment(articleId, profile.id, 'publication_fee');
  if (existing) {
    throw new PublishingError(
      'CONFLICT',
      'This draft already has a server-verified publication payment.',
      409,
      { payment: `Paid ${existing.amount} ${existing.asset}.` },
    );
  }

  const service = await serviceOrThrow('publication_fee');
  if (!serviceAppliesToType(service, article.publicationType)) {
    throw new PublishingError(
      'CONFIGURATION',
      'This publication type does not require a paid submission. Publish it through the normal editorial workflow.',
    );
  }
  const asset = parseAsset(rawAsset);
  const price = servicePriceFor(service, asset);
  if (!price) {
    throw new PublishingError('CONFIGURATION', `${asset} is not accepted for this service.`);
  }

  const { view } = await createIntent({
    profile,
    articleId,
    purpose: 'publication_fee',
    serviceKey: service.key,
    asset,
    amount: price.amount,
    decimals: price.decimals,
  });
  return view;
};

export const createCampaignPayment = async (
  campaignId: string,
  rawAsset: unknown,
): Promise<PaymentIntentView> => {
  const profile = await requireProfile();
  const campaign = await getCampaignForCreator(campaignId, profile.id);
  if (!campaign) throw new PublishingError('NOT_FOUND', 'That campaign no longer exists.');
  if (campaign.status !== 'awaiting_payment') {
    throw new PublishingError(
      'CONFLICT',
      `This campaign is ${campaign.status.replace(/_/g, ' ')} and cannot start another payment.`,
    );
  }
  if (await getVerifiedPaymentForCampaign(campaignId)) {
    throw new PublishingError('CONFLICT', 'This campaign already has a verified payment.');
  }

  const service = await serviceOrThrow(campaign.serviceKey);
  const asset = parseAsset(rawAsset);
  const price = servicePriceFor(service, asset);
  if (!price) {
    throw new PublishingError('CONFIGURATION', `${asset} is not accepted for this placement.`);
  }

  const { view, intent } = await createIntent({
    profile,
    articleId: campaign.publicationId,
    purpose: service.purpose,
    campaignId,
    serviceKey: service.key,
    asset,
    amount: price.amount,
    decimals: price.decimals,
  });

  await updateCampaign(campaignId, {
    paymentIntentId: intent.id,
    priceAmount: price.amount,
    priceAsset: asset,
    priceBaseUnits: decimalToBaseUnits(price.amount, price.decimals).toString(),
  });
  return view;
};

const safeArticle = async (articleId: string, creatorId: string) => {
  try {
    return await getArticleForPayment(articleId, creatorId);
  } catch {
    return null;
  }
};

const recordForIntent = async (
  intent: PaymentIntent,
): Promise<PaymentRecord> => {
  const [payment, campaign, article] = await Promise.all([
    getVerifiedPaymentByIntent(intent.id),
    intent.campaignId ? getCampaign(intent.campaignId) : Promise.resolve(null),
    safeArticle(intent.articleId, intent.creatorId),
  ]);
  return {
    intent,
    ...(payment ? { payment } : {}),
    ...(campaign ? { campaign } : {}),
    ...(article ? { publicationTitle: article.title, publicationSlug: article.slug } : {}),
    displayStatus: paymentDisplayStatus(intent, payment ?? undefined),
    checkoutUrl: `/checkout/${intent.id}`,
    ...(payment ? { explorerUrl: transactionExplorer(payment.signature) } : {}),
  };
};

export const listMyPaymentRecords = async (): Promise<PaymentRecord[]> => {
  const profile = await requireProfile();
  const intents = await listPaymentIntentsByCreator(profile.id);
  return Promise.all(intents.map(recordForIntent));
};

export const listAllPaymentRecords = async (): Promise<PaymentRecord[]> => {
  const intents = await listAllPaymentIntents();
  return Promise.all(intents.map(recordForIntent));
};

export const getPaymentRecord = async (intentId: string): Promise<PaymentRecord> => {
  const profile = await requireProfile();
  const intent = await getPaymentIntentById(intentId);
  if (!intent || (intent.creatorId !== profile.id && profile.role !== 'editor')) {
    throw new PublishingError('NOT_FOUND', 'That payment record no longer exists.');
  }
  return recordForIntent(intent);
};

/**
 * Rebuild the unsigned transaction for a checkout page. The intent, not the
 * browser, supplies payer, treasury, amount, asset and memo; a fresh blockhash
 * only changes the transaction envelope. This is never used to mark a payment
 * paid.
 */
export const getCheckoutTransaction = async (intentId: string): Promise<PaymentIntentView> => {
  const profile = await requireProfile();
  const intent = await getPaymentIntentById(intentId);
  if (!intent || (intent.creatorId !== profile.id && profile.role !== 'editor')) {
    throw new PublishingError('NOT_FOUND', 'That payment request no longer exists.');
  }
  if (intent.status === 'verified') {
    throw new PublishingError('CONFLICT', 'This payment is already confirmed.');
  }
  if (!['pending', 'submitted', 'confirming'].includes(intent.status)) {
    throw new PublishingError(
      'CONFLICT',
      `This payment request is ${intent.status.replace(/_/g, ' ')}. Create a new request if you still need to pay.`,
    );
  }
  if (Date.now() > new Date(intent.expiresAt).getTime()) {
    await markIntentStatus(intent.id, 'expired', { failureReason: 'Payment request expired.' });
    throw new PublishingError('VALIDATION', 'This payment request has expired. Create a new one.');
  }
  if (intent.cluster !== solanaCluster()) {
    throw new PublishingError(
      'CONFIGURATION',
      `This request was created on ${intent.cluster}, but the server now operates on ${solanaCluster()}.`,
    );
  }
  await assertRpcCluster();
  const transaction = await buildPaymentTransaction({
    payer: intent.walletAddress,
    treasury: intent.treasuryAddress,
    asset: intent.asset,
    amountBaseUnits: intent.amountBaseUnits,
    usdcMint: solanaUsdcMint(),
    memo: intent.memo,
  });
  return {
    id: intent.id,
    articleId: intent.articleId,
    purpose: intent.purpose,
    ...(intent.campaignId ? { campaignId: intent.campaignId } : {}),
    serviceKey: intent.serviceKey,
    asset: intent.asset,
    amount: intent.amount,
    cluster: intent.cluster,
    reference: intent.reference,
    treasuryAddress: intent.treasuryAddress,
    memo: intent.memo,
    expiresAt: intent.expiresAt,
    transaction,
    explorerUrl: explorerUrl(intent.treasuryAddress, 'address'),
  };
};

export const getCheckoutSummary = async (intentId: string): Promise<CheckoutSummary> => {
  const profile = await requireProfile();
  const intent = await getPaymentIntentById(intentId);
  if (!intent || (intent.creatorId !== profile.id && profile.role !== 'editor')) {
    throw new PublishingError('NOT_FOUND', 'That payment request no longer exists.');
  }
  const [payment, campaign, article, service] = await Promise.all([
    getVerifiedPaymentByIntent(intent.id),
    intent.campaignId ? getCampaign(intent.campaignId) : Promise.resolve(null),
    safeArticle(intent.articleId, intent.creatorId),
    getService(intent.serviceKey),
  ]);
  if (!service) {
    throw new PublishingError('CONFIGURATION', 'The paid service for this request is missing.');
  }
  return {
    intent,
    ...(payment ? { payment } : {}),
    service,
    ...(campaign ? { campaign } : {}),
    publicationTitle: campaign?.publicationTitle ?? article?.title ?? 'Publication',
    publicationSlug: campaign?.publicationSlug ?? article?.slug ?? '',
    displayStatus: paymentDisplayStatus(intent, payment ?? undefined),
    ...(payment ? { explorerUrl: transactionExplorer(payment.signature) } : {}),
    partnerName: article?.author.displayName ?? 'MOSPHER',
  };
};

const campaignForIntent = async (intent: PaymentIntent): Promise<SponsorshipCampaign | null> => {
  if (!intent.campaignId) return null;
  return getCampaign(intent.campaignId);
};

export const verifyPaymentIntent = async (
  intentId: string,
  signature: string,
): Promise<VerifiedPayment> => {
  const profile = await requireProfile();

  if (!isSignatureString(signature)) {
    throw new PublishingError('VALIDATION', 'Enter a valid Solana transaction signature.', 422, {
      signature: 'Not a base58 transaction signature.',
    });
  }

  const intent = await getPaymentIntent(intentId, profile.id);
  if (!intent) {
    throw new PublishingError('NOT_FOUND', 'That payment intent no longer exists.');
  }

  if (intent.status === 'verified') {
    const existing = await getVerifiedPaymentByIntent(intent.id);
    if (existing && existing.signature === signature) return existing;
    if (existing) {
      throw new PublishingError(
        'CONFLICT',
        'This intent was already settled by a different transaction.',
      );
    }
    if (intent.signature !== signature) {
      throw new PublishingError(
        'CONFLICT',
        'This intent was already settled by a different transaction.',
      );
    }
    const recovered = await markIntentVerified({
      intentId,
      creatorId: profile.id,
      signature,
      payerAddress: intent.payerAddress ?? intent.walletAddress,
    });
    await campaignForIntent(intent);
    return recovered.payment;
  }

  if (intent.status === 'failed' || intent.status === 'expired') {
    throw new PublishingError(
      'VALIDATION',
      `This payment intent is ${intent.status}. Create a new intent before paying.`,
      422,
      { intent: `Intent ${intent.status}.` },
    );
  }

  if (intent.cluster !== solanaCluster()) {
    throw new PublishingError(
      'CONFIGURATION',
      `This intent was created on ${intent.cluster}, but the server is now on ${solanaCluster()}. Nothing was verified.`,
    );
  }

  await assertRpcCluster();

  if (Date.now() > new Date(intent.expiresAt).getTime() + VERIFY_GRACE_MS) {
    await markIntentStatus(intent.id, 'expired', { failureReason: 'Payment request expired.' });
    throw new PublishingError(
      'VALIDATION',
      'This payment intent expired. Create a new one before paying.',
      422,
      { intent: 'Expired.' },
    );
  }

  if (await isSignatureUsed(signature)) {
    throw new PublishingError(
      'CONFLICT',
      'That transaction signature has already been used for another payment.',
    );
  }

  // The signature is a claim until the landed transaction proves it. Record
  // progress without ever marking the intent paid here.
  await markIntentStatus(intent.id, 'submitted', { signature });

  const transaction = await waitForParsedTransaction(signature, 5);
  const landed = transaction ?? (await getParsedTransaction(signature));
  if (!landed) {
    throw new PublishingError(
      'NOT_FOUND',
      `Transaction ${signature.slice(0, 8)}… was not found on ${solanaCluster()}. If you just sent it, wait a few seconds and retry. Nothing was recorded.`,
    );
  }

  await markIntentStatus(intent.id, 'confirming', { signature });

  try {
    assertLandedPayment(intent, landed, signature);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'The transaction did not match.';
    await markIntentStatus(intent.id, 'failed', { failureReason: reason });
    throw error;
  }

  const { payment } = await markIntentVerified({
    intentId,
    creatorId: profile.id,
    signature,
    payerAddress: intent.walletAddress,
  });

  const campaign = await campaignForIntent(intent);
  if (campaign) {
    await updateCampaign(campaign.id, {
      status: 'payment_confirmed',
      paymentId: payment.id,
      paidAt: payment.verifiedAt,
    });
    await appendAudit({
      actorId: profile.id,
      action: 'payment.verified',
      entityType: 'campaign',
      entityId: campaign.id,
      detail: `${payment.amount} ${payment.asset} verified for ${campaign.placement}; campaign awaits editorial approval.`,
    });
  }

  return payment;
};

export const verifyPublicationPayment = async (
  intentId: string,
  signature: string,
): Promise<VerifiedPayment> => {
  const payment = await verifyPaymentIntent(intentId, signature);
  if (payment.purpose !== 'publication_fee') {
    throw new PublishingError(
      'VALIDATION',
      'That transaction settles a promotional service, not a publication fee.',
    );
  }
  return payment;
};

/** Public-safe campaign status projection used by sponsored labels. */
export const isCampaignVisible = (campaign: SponsorshipCampaign) => campaignIsActive(campaign);
