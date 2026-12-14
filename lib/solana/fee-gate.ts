import { PublishingError } from '@/lib/publishing/errors';
import type { PublicationType } from '@/lib/publishing/types';
import { solanaTreasuryAddress } from '@/lib/solana/config';
import { getVerifiedPayment } from '@/lib/solana/payment-store';
import { getService } from '@/lib/monetisation/repository';
import { serviceAppliesToType, servicePriceFor } from '@/lib/monetisation/config';

/**
 * The publish gate for on-chain publication fees.
 *
 * The service catalogue is authoritative: a fee is required only when the
 * publication-fee service is enabled, marked mandatory and applies to this
 * publication type. The check reads the server's payment receipt; a
 * client-supplied "paid" flag is never consulted.
 */
export const assertPublicationFeePaid = async (
  articleId: string,
  creatorId: string,
  publicationType?: PublicationType,
) => {
  const service = await getService('publication_fee');
  if (!service || !service.enabled || !service.mandatory) return;
  if (publicationType && !serviceAppliesToType(service, publicationType)) return;

  if (!solanaTreasuryAddress()) {
    throw new PublishingError(
      'CONFIGURATION',
      'A publication fee is required in this environment, but SOLANA_TREASURY_ADDRESS is not configured. Publishing is blocked rather than waived silently.',
    );
  }

  const payment = await getVerifiedPayment(articleId, creatorId, 'publication_fee');
  if (payment) return;

  const sol = servicePriceFor(service, 'SOL');
  const usdc = servicePriceFor(service, 'USDC');
  const amounts = [sol, usdc]
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .map((entry) => `${entry.amount} ${entry.asset}`)
    .join(' or ');
  throw new PublishingError(
    'PAYMENT_REQUIRED',
    `A publication fee is required before this story can go live: ${amounts || 'the configured fee'}. Pay from your linked wallet; the server verifies the transaction before publishing.`,
    402,
    {
      payment: 'No server-verified publication payment exists for this draft.',
    },
  );
};
