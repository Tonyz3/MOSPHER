import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PublishingError } from '@/lib/publishing/errors';
import {
  getPaymentIntent,
  getVerifiedPayment,
  isSignatureUsed,
  markIntentVerified,
  savePaymentIntent,
} from '@/lib/solana/payment-store';
import type { PaymentIntent } from '@/lib/solana/types';

const intent = (overrides: Partial<PaymentIntent> = {}): PaymentIntent => ({
  id: 'intent-1',
  articleId: 'article-1',
  creatorId: 'creator-1',
  purpose: 'publication_fee',
  serviceKey: 'publication_fee',
  asset: 'SOL',
  amount: '0.01',
  amountBaseUnits: '10000000',
  decimals: 9,
  cluster: 'devnet',
  reference: 'reference-1',
  walletAddress: 'payer-wallet',
  treasuryAddress: 'treasury-wallet',
  memo: 'mospher-fee:intent-1:reference-1',
  status: 'pending',
  createdAt: '2026-12-03T10:00:00.000Z',
  expiresAt: '2026-12-03T10:30:00.000Z',
  ...overrides,
});

const expectCode = async (run: () => Promise<unknown>, code: string) => {
  await assert.rejects(
    run,
    (error: unknown) => error instanceof PublishingError && error.code === code,
  );
};

test('local payment store settles once, recovers a missing receipt and rejects replay', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'mospher-payments-'));
  const previous = {
    data: process.env.MOSPHER_DATA_DIR,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
  process.env.MOSPHER_DATA_DIR = directory;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    const pending = intent();
    await savePaymentIntent(pending);
    assert.equal((await getPaymentIntent(pending.id, pending.creatorId))?.status, 'pending');

    const settled = await markIntentVerified({
      intentId: pending.id,
      creatorId: pending.creatorId,
      signature: 'signature-1',
      payerAddress: pending.walletAddress,
    });
    assert.equal(settled.intent.status, 'verified');
    assert.equal(settled.payment.signature, 'signature-1');
    assert.equal((await getVerifiedPayment(pending.articleId, pending.creatorId))?.signature, 'signature-1');
    assert.equal(await isSignatureUsed('signature-1'), true);

    // Repeating the same settle is idempotent, not a second receipt.
    const again = await markIntentVerified({
      intentId: pending.id,
      creatorId: pending.creatorId,
      signature: 'signature-1',
      payerAddress: pending.walletAddress,
    });
    assert.equal(again.payment.id, settled.payment.id);

    // A different signature cannot take over a settled intent.
    await expectCode(
      () =>
        markIntentVerified({
          intentId: pending.id,
          creatorId: pending.creatorId,
          signature: 'signature-2',
          payerAddress: pending.walletAddress,
        }),
      'CONFLICT',
    );

    // A second intent cannot reuse a settled signature.
    const second = intent({ id: 'intent-2', articleId: 'article-2', reference: 'reference-2' });
    await savePaymentIntent(second);
    await expectCode(
      () =>
        markIntentVerified({
          intentId: second.id,
          creatorId: second.creatorId,
          signature: 'signature-1',
          payerAddress: second.walletAddress,
        }),
      'CONFLICT',
    );

    // Recovery: an intent marked verified without its receipt can be healed by
    // the same signature, so a failed insert never forces a second payment.
    const orphan = intent({
      id: 'intent-3',
      articleId: 'article-3',
      reference: 'reference-3',
      status: 'verified',
      signature: 'signature-3',
      payerAddress: 'payer-wallet',
      verifiedAt: '2026-12-03T10:05:00.000Z',
    });
    await savePaymentIntent(orphan);
    assert.equal(await getVerifiedPayment(orphan.articleId, orphan.creatorId), null);
    const recovered = await markIntentVerified({
      intentId: orphan.id,
      creatorId: orphan.creatorId,
      signature: 'signature-3',
      payerAddress: orphan.walletAddress,
    });
    assert.equal(recovered.payment.signature, 'signature-3');
    assert.equal(
      (await getVerifiedPayment(orphan.articleId, orphan.creatorId))?.signature,
      'signature-3',
    );

    // Expired or failed intents cannot settle.
    const expired = intent({ id: 'intent-4', articleId: 'article-4', status: 'expired' });
    await savePaymentIntent(expired);
    await expectCode(
      () =>
        markIntentVerified({
          intentId: expired.id,
          creatorId: expired.creatorId,
          signature: 'signature-4',
          payerAddress: expired.walletAddress,
        }),
      'CONFLICT',
    );

    // Ownership is enforced: another creator cannot settle the intent.
    const owned = intent({ id: 'intent-5', articleId: 'article-5' });
    await savePaymentIntent(owned);
    await expectCode(
      () =>
        markIntentVerified({
          intentId: owned.id,
          creatorId: 'someone-else',
          signature: 'signature-5',
          payerAddress: owned.walletAddress,
        }),
      'NOT_FOUND',
    );
  } finally {
    for (const [key, value] of [
      ['MOSPHER_DATA_DIR', previous.data],
      ['NEXT_PUBLIC_SUPABASE_URL', previous.url],
      ['NEXT_PUBLIC_SUPABASE_ANON_KEY', previous.anon],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(directory, { recursive: true, force: true });
  }
});
