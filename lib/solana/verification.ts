import { PublishingError } from '@/lib/publishing/errors';
import { solanaUsdcMint } from '@/lib/solana/config';
import type { ParsedTransaction } from '@/lib/solana/rpc';
import type { PaymentIntent } from '@/lib/solana/types';

/**
 * Pure verification over a landed transaction.
 *
 * This module deliberately has no Next.js, auth or database imports so the
 * checks can be exercised against captured RPC fixtures without creating a
 * payment record. The caller is responsible for loading the intent, checking
 * signature uniqueness and persisting the receipt only after this returns.
 */

export const MEMO_PROGRAM_ADDRESS = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

export const memoMatches = (reference: string, transaction: ParsedTransaction) => {
  const instructions = transaction.transaction.message.instructions ?? [];
  const haystacks = [JSON.stringify(instructions), ...(transaction.meta?.logMessages ?? [])];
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
  if (blockTime < createdAt - 5 * 60 * 1000) {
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
    const delta = BigInt(meta.postBalances[index] ?? 0) - BigInt(meta.preBalances[index] ?? 0);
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
