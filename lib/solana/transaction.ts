import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { PublishingError } from '@/lib/publishing/errors';
import { solanaRpcUrl } from '@/lib/solana/config';
import type { PaymentAsset } from '@/lib/solana/types';

const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const USDC_DECIMALS = 6;

/**
 * Builds the *unsigned* fee transaction on the server. The client only signs
 * it. Even if a wallet or script modifies it before signing, the verify step
 * re-reads the landed transaction and checks recipient, amount and memo, so a
 * tampered or unrelated transfer cannot mark a publication paid.
 */
export const buildPaymentTransaction = async (input: {
  payer: string;
  treasury: string;
  asset: PaymentAsset;
  amountBaseUnits: string;
  usdcMint: string;
  memo: string;
}): Promise<string> => {
  let payerKey: PublicKey;
  let treasuryKey: PublicKey;
  try {
    payerKey = new PublicKey(input.payer);
    treasuryKey = new PublicKey(input.treasury);
  } catch {
    throw new PublishingError('VALIDATION', 'The wallet or treasury address is invalid.');
  }

  const connection = new Connection(solanaRpcUrl(), 'confirmed');
  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const transaction = new Transaction();
  transaction.feePayer = payerKey;
  transaction.recentBlockhash = blockhash;

  if (input.asset === 'SOL') {
    const lamports = Number(input.amountBaseUnits);
    if (!Number.isSafeInteger(lamports) || lamports <= 0) {
      throw new PublishingError('CONFIGURATION', 'The configured SOL fee is not a valid amount.');
    }
    transaction.add(
      SystemProgram.transfer({ fromPubkey: payerKey, toPubkey: treasuryKey, lamports }),
    );
  } else {
    let mint: PublicKey;
    try {
      mint = new PublicKey(input.usdcMint);
    } catch {
      throw new PublishingError('CONFIGURATION', 'The configured USDC mint is invalid.');
    }

    const payerAta = getAssociatedTokenAddressSync(mint, payerKey);
    const treasuryAta = getAssociatedTokenAddressSync(mint, treasuryKey);
    const mintAccount = await connection.getParsedAccountInfo(mint);
    const mintInfo = mintAccount.value?.data;
    const mintDecimals =
      mintInfo && 'parsed' in mintInfo
        ? (mintInfo.parsed as { info?: { decimals?: number } }).info?.decimals
        : undefined;
    if (mintDecimals !== USDC_DECIMALS) {
      throw new PublishingError(
        'CONFIGURATION',
        `The configured USDC mint uses ${mintDecimals ?? 'unknown'} decimals; this build requires ${USDC_DECIMALS}. Payments are disabled rather than sending the wrong amount.`,
      );
    }

    const payerAtaInfo = await connection.getAccountInfo(payerAta);
    if (!payerAtaInfo) {
      transaction.add(
        createAssociatedTokenAccountInstruction(payerKey, payerAta, payerKey, mint),
      );
    }
    const treasuryAtaInfo = await connection.getAccountInfo(treasuryAta);
    if (!treasuryAtaInfo) {
      // The payer funds the treasury's token account rent. The server still
      // verifies the balance delta, so this cannot be used to redirect funds.
      transaction.add(
        createAssociatedTokenAccountInstruction(payerKey, treasuryAta, treasuryKey, mint),
      );
    }
    transaction.add(
      createTransferCheckedInstruction(
        payerAta,
        mint,
        treasuryAta,
        payerKey,
        BigInt(input.amountBaseUnits),
        USDC_DECIMALS,
      ),
    );
  }

  transaction.add(
    new TransactionInstruction({
      keys: [],
      programId: MEMO_PROGRAM_ID,
      data: Buffer.from(input.memo, 'utf8'),
    }),
  );

  return transaction
    .serialize({ requireAllSignatures: false, verifySignatures: false })
    .toString('base64');
};

export const MEMO_PROGRAM_ADDRESS = MEMO_PROGRAM_ID.toBase58();
