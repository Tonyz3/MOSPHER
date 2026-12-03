import { randomUUID } from 'node:crypto';
import { PublishingError } from '@/lib/publishing/errors';
import { getMyArticle } from '@/lib/publishing/articles';
import { requireProfile } from '@/lib/publishing/auth';
import { isSignatureString } from '@/lib/solana/base58';
import {
  decimalToBaseUnits,
  explorerUrl,
  feeFor,
  publicSolanaConfig,
  solanaCluster,
  solanaTreasuryAddress,
  solanaUsdcMint,
} from '@/lib/solana/config';
import {
  getPaymentIntent,
  getVerifiedPayment,
  isSignatureUsed,
  markIntentVerified,
  savePaymentIntent,
} from '@/lib/solana/payment-store';
import {
  getParsedTransaction,
  waitForParsedTransaction,
  type ParsedTransaction,
} from '@/lib/solana/rpc';
import { buildPaymentTransaction } from '@/lib/solana/transaction';
import type {
  PaymentAsset,
  PaymentIntent,
  PaymentIntentView,
  VerifiedPayment,
} from '@/lib/solana/types';

const INTENT_TTL_MS = 30 * 60 * 1000;
const VERIFY_GRACE_MS = 30 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;
const MEMO_PROGRAM_ADDRESS = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

const parseAsset = (value: unknown): PaymentAsset => {
  if (value === 'SOL' || value === 'USDC') return value;
  throw new PublishingError('VALIDATION', 'Choose SOL or USDC for the publication fee.', 422, {
    asset: 'Choose SOL or USDC.',
  });
};

export const getPublicationFeeStatus = async (articleId: string) => {
  const profile = await requireProfile();
  await getMyArticle(articleId); // ownership check before exposing fee state
  const payment = await getVerifiedPayment(articleId, profile.id);
  return {
    required: publicSolanaConfig().feeRequired,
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
  if (!profile.walletAddress) {
    throw new PublishingError(
      'VALIDATION',
      'Link and verify a Solana wallet before paying a publication fee.',
      422,
      { walletAddress: 'Connect a wallet and sign the link challenge first.' },
    );
  }

  const article = await getMyArticle(articleId);
  if (article.status !== 'draft') {
    throw new PublishingError(
      'CONFLICT',
      'Publication fees apply to drafts. This story is already published.',
    );
  }

  const existing = await getVerifiedPayment(articleId, profile.id);
  if (existing) {
    throw new PublishingError(
      'CONFLICT',
      'This draft already has a server-verified publication payment.',
      409,
      { payment: `Paid ${existing.amount} ${existing.asset}.` },
    );
  }

  const treasury = solanaTreasuryAddress();
  if (!treasury) {
    throw new PublishingError(
      'CONFIGURATION',
      'SOLANA_TREASURY_ADDRESS is not configured. Payment is disabled; nothing was charged.',
    );
  }

  const asset = parseAsset(rawAsset);
  const fee = feeFor(asset);
  const amountBaseUnits = decimalToBaseUnits(fee.amount, fee.decimals);
  const id = randomUUID();
  const reference = randomUUID().replace(/-/g, '');
  const memo = `mospher-fee:${id}:${reference}`;

  const transaction = await buildPaymentTransaction({
    payer: profile.walletAddress,
    treasury,
    asset,
    amountBaseUnits: amountBaseUnits.toString(),
    usdcMint: solanaUsdcMint(),
    memo,
  });

  const now = new Date();
  const intent: PaymentIntent = {
    id,
    articleId,
    creatorId: profile.id,
    asset,
    amount: fee.amount,
    amountBaseUnits: amountBaseUnits.toString(),
    decimals: fee.decimals,
    cluster: solanaCluster(),
    reference,
    walletAddress: profile.walletAddress,
    treasuryAddress: treasury,
    memo,
    status: 'pending',
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + INTENT_TTL_MS).toISOString(),
  };

  const stored = await savePaymentIntent(intent);

  return {
    id: stored.id,
    articleId: stored.articleId,
    asset: stored.asset,
    amount: stored.amount,
    cluster: stored.cluster,
    reference: stored.reference,
    treasuryAddress: stored.treasuryAddress,
    memo: stored.memo,
    expiresAt: stored.expiresAt,
    transaction,
    explorerUrl: explorerUrl(stored.treasuryAddress, 'address'),
  };
};

const memoMatches = (reference: string, transaction: ParsedTransaction) => {
  const instructions = transaction.transaction.message.instructions ?? [];
  const haystacks = [
    JSON.stringify(instructions),
    ...(transaction.meta?.logMessages ?? []),
  ];
  if (haystacks.some((value) => value.includes(reference))) return true;

  for (const instruction of instructions) {
    if (instruction.programId !== MEMO_PROGRAM_ADDRESS) continue;
    if (typeof instruction.parsed === 'string' && instruction.parsed.includes(reference)) {
      return true;
    }
    if (typeof instruction.data === 'string') {
      try {
        if (Buffer.from(instruction.data, 'base64').toString('utf8').includes(reference)) {
          return true;
        }
      } catch {
        // Ignore undecodable instruction data; other checks still run.
      }
    }
  }
  return false;
};

/**
 * Pure-ish verification over a landed transaction. Exported so it can be
 * exercised against captured devnet fixtures without marking anything paid.
 */
type TokenBalanceEntry = {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: { amount: string };
};

export const assertLandedPayment = (
  intent: PaymentIntent,
  transaction: ParsedTransaction,
  signature: string,
) => {
  const fail = (message: string): never => {
    throw new PublishingError('VALIDATION', message, 422, { payment: message });
  };

  const meta = transaction.meta;
  if (!meta) throw fail('The transaction has no metadata yet. Wait for confirmation and retry.');
  if (meta.err) fail('That transaction failed on-chain. No payment was recorded.');
  if (!transaction.transaction.signatures.includes(signature)) {
    fail('The RPC response does not match the submitted signature.');
  }
  const confirmedBlockTime = transaction.blockTime;
  if (confirmedBlockTime === null) {
    throw fail('The transaction has no confirmed block time. Wait and retry.');
  }

  const createdAt = new Date(intent.createdAt).getTime();
  const expiresAt = new Date(intent.expiresAt).getTime();
  const blockTime = confirmedBlockTime * 1000;
  if (blockTime < createdAt - CLOCK_SKEW_MS) {
    fail('That transaction predates the payment intent and cannot settle it.');
  }
  if (blockTime > expiresAt + 10 * 60 * 1000) {
    fail('That transaction landed after the payment intent expired. Create a new intent.');
  }

  const accountKeys = transaction.transaction.message.accountKeys ?? [];
  const feePayer = accountKeys[0];
  if (!feePayer || !feePayer.signer || feePayer.pubkey !== intent.walletAddress) {
    fail('The transaction was not paid by the wallet linked to this account.');
  }

  if (!memoMatches(intent.reference, transaction)) {
    fail('The transaction does not carry this payment intent reference.');
  }

  if (intent.asset === 'SOL') {
    const index = accountKeys.findIndex((key) => key.pubkey === intent.treasuryAddress);
    if (index < 0) fail('The treasury address is not present in the transaction.');
    const delta =
      BigInt(meta.postBalances[index] ?? 0) - BigInt(meta.preBalances[index] ?? 0);
    if (delta < BigInt(intent.amountBaseUnits)) {
      fail(
        `The treasury received less than the required ${intent.amount} SOL. Nothing was recorded.`,
      );
    }
    return;
  }

  const usdcMint = solanaUsdcMint();
  if (intent.asset === 'USDC' && !usdcMint) {
    fail('The configured USDC mint is missing. Nothing was recorded.');
  }

  const collect = (balances: TokenBalanceEntry[] | undefined) => {
    const map = new Map<number, bigint>();
    if (!Array.isArray(balances)) return map;
    for (const balance of balances) {
      if (balance.mint !== usdcMint) continue;
      if (balance.owner !== intent.treasuryAddress) continue;
      map.set(balance.accountIndex, BigInt(balance.uiTokenAmount.amount));
    }
    return map;
  };

  const pre = collect(meta.preTokenBalances);
  const post = collect(meta.postTokenBalances);
  let delta = BigInt(0);
  for (const [accountIndex, amount] of post) {
    delta += amount - (pre.get(accountIndex) ?? BigInt(0));
  }
  if (delta < BigInt(intent.amountBaseUnits)) {
    fail(
      `The treasury received less than the required ${intent.amount} USDC. Nothing was recorded.`,
    );
  }
};

export const verifyPublicationPayment = async (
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
    const existing = await getVerifiedPayment(intent.articleId, profile.id);
    if (existing && existing.signature === signature) return existing;
    throw new PublishingError(
      'CONFLICT',
      'This intent was already settled by a different transaction.',
    );
  }

  if (intent.cluster !== solanaCluster()) {
    throw new PublishingError(
      'CONFIGURATION',
      `This intent was created on ${intent.cluster}, but the server is now on ${solanaCluster()}. Nothing was verified.`,
    );
  }

  if (Date.now() > new Date(intent.expiresAt).getTime() + VERIFY_GRACE_MS) {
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

  // Confirmation can lag wallet submission. Retry briefly, then say so plainly
  // instead of pretending the payment failed permanently.
  const transaction = await waitForParsedTransaction(signature, 5);
  const landed = transaction ?? (await getParsedTransaction(signature));
  if (!landed) {
    throw new PublishingError(
      'NOT_FOUND',
      `Transaction ${signature.slice(0, 8)}… was not found on ${solanaCluster()}. If you just sent it, wait a few seconds and retry. Nothing was recorded.`,
    );
  }

  assertLandedPayment(intent, landed, signature);

  const { payment } = await markIntentVerified({
    intentId,
    creatorId: profile.id,
    signature,
    payerAddress: intent.walletAddress,
  });
  return payment;
};
