import { PublishingError } from '@/lib/publishing/errors';
import {
  feeFor,
  solanaFeeRequired,
  solanaTreasuryAddress,
} from '@/lib/solana/config';
import { getVerifiedPayment } from '@/lib/solana/payment-store';

/**
 * The publish gate for on-chain publication fees.
 *
 * Enforcement is off by default in development so the editorial workflow can be
 * exercised without funds. Set SOLANA_PUBLICATION_FEE_REQUIRED=true to require a
 * server-verified receipt. The check reads the *server's* payment record; a
 * client-supplied "paid" flag is never consulted.
 */
export const assertPublicationFeePaid = async (articleId: string, creatorId: string) => {
  if (!solanaFeeRequired()) return;

  if (!solanaTreasuryAddress()) {
    throw new PublishingError(
      'CONFIGURATION',
      'A publication fee is required in this environment, but SOLANA_TREASURY_ADDRESS is not configured. Publishing is blocked rather than waived silently.',
    );
  }

  const payment = await getVerifiedPayment(articleId, creatorId);
  if (payment) return;

  const sol = feeFor('SOL');
  const usdc = feeFor('USDC');
  throw new PublishingError(
    'PAYMENT_REQUIRED',
    `A publication fee is required before this story can go live: ${sol.amount} SOL or ${usdc.amount} USDC. Pay from your linked wallet; the server verifies the transaction before publishing.`,
    402,
    {
      payment: 'No server-verified publication payment exists for this draft.',
    },
  );
};
