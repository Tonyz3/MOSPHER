import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PublishingError } from '@/lib/publishing/errors';
import {
  assertGenesisHash,
  decimalToBaseUnits,
  expectedGenesisHash,
  feeSchedule,
  publicSolanaConfig,
  solanaUsdcMint,
} from '@/lib/solana/config';
import { MEMO_PROGRAM_ADDRESS, assertLandedPayment } from '@/lib/solana/verification';
import type { ParsedTransaction } from '@/lib/solana/rpc';
import type { PaymentIntent } from '@/lib/solana/types';

const createdAt = '2026-12-03T10:00:00.000Z';
const expiresAt = '2026-12-03T10:30:00.000Z';
const reference = 'ref123456';
const signature = 'signature123';
const blockTime = Math.floor(new Date('2026-12-03T10:05:00.000Z').getTime() / 1000);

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
  reference,
  walletAddress: 'payer-wallet',
  treasuryAddress: 'treasury-wallet',
  memo: `mospher-fee:intent-1:${reference}`,
  status: 'pending',
  createdAt,
  expiresAt,
  ...overrides,
});

const memoInstruction = {
  programId: MEMO_PROGRAM_ADDRESS,
  parsed: `mospher-fee:intent-1:${reference}`,
};

const solTransaction = (overrides: Partial<ParsedTransaction> = {}): ParsedTransaction => ({
  blockTime,
  slot: 1,
  meta: {
    err: null,
    fee: 5000,
    preBalances: [1_000_000_000, 0],
    postBalances: [989_995_000, 10_000_000],
    preTokenBalances: [],
    postTokenBalances: [],
    logMessages: [],
  },
  transaction: {
    signatures: [signature],
    message: {
      accountKeys: [
        { pubkey: 'payer-wallet', signer: true, writable: true },
        { pubkey: 'treasury-wallet', signer: false, writable: true },
      ],
      instructions: [memoInstruction],
    },
  },
  ...overrides,
});

const usdcTransaction = (
  received: number,
  mint = solanaUsdcMint(),
): ParsedTransaction =>
  solTransaction({
    meta: {
      err: null,
      fee: 5000,
      preBalances: [1_000_000_000, 0, 0],
      postBalances: [989_995_000, 0, 0],
      preTokenBalances: [
        {
          accountIndex: 2,
          mint,
          owner: 'treasury-wallet',
          uiTokenAmount: { amount: '0', decimals: 6 },
        },
      ],
      postTokenBalances: [
        {
          accountIndex: 2,
          mint,
          owner: 'treasury-wallet',
          uiTokenAmount: { amount: String(received), decimals: 6 },
        },
      ],
      logMessages: [],
    },
  });

const rejectsPayment = (run: () => void, code: 'VALIDATION' | 'CONFIGURATION' = 'VALIDATION') =>
  assert.throws(
    run,
    (error: unknown) => error instanceof PublishingError && error.code === code,
  );

const withEnv = (values: Record<string, string | undefined>, run: () => void) => {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    run();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test('a confirmed SOL transfer that matches the intent verifies', () => {
  assert.doesNotThrow(() => assertLandedPayment(intent(), solTransaction(), signature));
});

test('SOL verification rejects underpayment, failure, missing confirmation and wrong payer', () => {
  rejectsPayment(() =>
    assertLandedPayment(
      intent(),
      solTransaction({
        meta: {
          err: null,
          fee: 5000,
          preBalances: [1_000_000_000, 0],
          postBalances: [994_995_000, 5_000_000],
          preTokenBalances: [],
          postTokenBalances: [],
          logMessages: [],
        },
      }),
      signature,
    ),
  );

  rejectsPayment(() =>
    assertLandedPayment(
      intent(),
      solTransaction({
        meta: {
          err: { InstructionError: [0, 'Custom'] },
          fee: 5000,
          preBalances: [1_000_000_000, 0],
          postBalances: [989_995_000, 10_000_000],
          preTokenBalances: [],
          postTokenBalances: [],
          logMessages: [],
        },
      }),
      signature,
    ),
  );

  rejectsPayment(() =>
    assertLandedPayment(intent(), solTransaction({ meta: null }), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(intent(), solTransaction({ blockTime: null }), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(intent(), solTransaction({ blockTime: blockTime - 3600 }), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(intent(), solTransaction({ blockTime: blockTime + 3600 }), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(
      intent(),
      solTransaction({
        transaction: {
          signatures: [signature],
          message: {
            accountKeys: [
              { pubkey: 'someone-else', signer: true, writable: true },
              { pubkey: 'treasury-wallet', signer: false, writable: true },
            ],
            instructions: [memoInstruction],
          },
        },
      }),
      signature,
    ),
  );
  rejectsPayment(() =>
    assertLandedPayment(
      intent(),
      solTransaction({
        transaction: {
          signatures: [signature],
          message: {
            accountKeys: [
              { pubkey: 'payer-wallet', signer: false, writable: true },
              { pubkey: 'treasury-wallet', signer: false, writable: true },
            ],
            instructions: [memoInstruction],
          },
        },
      }),
      signature,
    ),
  );
  rejectsPayment(() =>
    assertLandedPayment(
      intent(),
      solTransaction({
        transaction: {
          signatures: [signature],
          message: {
            accountKeys: [{ pubkey: 'payer-wallet', signer: true, writable: true }],
            instructions: [memoInstruction],
          },
        },
      }),
      signature,
    ),
  );
});

test('SOL verification rejects a mismatched signature and a missing memo', () => {
  rejectsPayment(() =>
    assertLandedPayment(intent(), solTransaction(), 'a-different-signature'),
  );
  rejectsPayment(() =>
    assertLandedPayment(
      intent(),
      solTransaction({
        transaction: {
          signatures: [signature],
          message: {
            accountKeys: [
              { pubkey: 'payer-wallet', signer: true, writable: true },
              { pubkey: 'treasury-wallet', signer: false, writable: true },
            ],
            instructions: [],
          },
        },
      }),
      signature,
    ),
  );
});

test('USDC verification checks the configured mint and treasury token delta', () => {
  const usdcIntent = intent({
    asset: 'USDC',
    amount: '5',
    amountBaseUnits: '5000000',
    decimals: 6,
  });

  assert.doesNotThrow(() =>
    assertLandedPayment(usdcIntent, usdcTransaction(5_000_000), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(usdcIntent, usdcTransaction(4_999_999), signature),
  );
  rejectsPayment(() =>
    assertLandedPayment(usdcIntent, usdcTransaction(5_000_000, 'not-the-configured-mint'), signature),
  );

  withEnv({ SOLANA_CLUSTER: 'testnet', SOLANA_USDC_MINT: undefined }, () => {
    assert.equal(solanaUsdcMint(), '');
    rejectsPayment(() => assertLandedPayment(usdcIntent, usdcTransaction(5_000_000), signature));
  });
});

test('cluster genesis hashes cannot be confused between devnet, testnet and mainnet', () => {
  assert.doesNotThrow(() => assertGenesisHash(expectedGenesisHash('devnet'), 'devnet'));
  assert.doesNotThrow(() => assertGenesisHash(expectedGenesisHash('testnet'), 'testnet'));
  assert.doesNotThrow(() =>
    assertGenesisHash(expectedGenesisHash('mainnet-beta'), 'mainnet-beta'),
  );

  rejectsPayment(
    () => assertGenesisHash(expectedGenesisHash('mainnet-beta'), 'devnet'),
    'CONFIGURATION',
  );
  rejectsPayment(
    () => assertGenesisHash(expectedGenesisHash('devnet'), 'mainnet-beta'),
    'CONFIGURATION',
  );
});

test('public config keeps SOL available when only the USDC mint is missing', () => {
  const treasury = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';

  withEnv({ SOLANA_CLUSTER: 'testnet', SOLANA_USDC_MINT: undefined, SOLANA_TREASURY_ADDRESS: treasury }, () => {
    const config = publicSolanaConfig();
    assert.equal(config.paymentsAvailable, true);
    assert.equal(config.usdcConfigured, false);
    assert.equal(config.unavailableReason, undefined);
  });

  withEnv(
    { SOLANA_CLUSTER: 'devnet', SOLANA_USDC_MINT: undefined, SOLANA_TREASURY_ADDRESS: undefined },
    () => {
      const config = publicSolanaConfig();
      assert.equal(config.paymentsAvailable, false);
      assert.equal(config.treasuryConfigured, false);
      assert.match(config.unavailableReason ?? '', /SOLANA_TREASURY_ADDRESS/);
    },
  );
});

test('fee amounts are exact, bounded and fall back loudly on bad configuration', () => {
  assert.equal(decimalToBaseUnits('0.01', 9).toString(), '10000000');
  assert.equal(decimalToBaseUnits('5', 6).toString(), '5000000');
  assert.equal(decimalToBaseUnits('1.234567', 6).toString(), '1234567');
  assert.throws(() => decimalToBaseUnits('1.0000001', 6));
  assert.throws(() => decimalToBaseUnits('-1', 6));

  const defaults = feeSchedule();
  assert.equal(defaults.find((entry) => entry.asset === 'SOL')?.amount, '0.01');
  assert.equal(defaults.find((entry) => entry.asset === 'USDC')?.amount, '5');

  withEnv({ SOLANA_FEE_SOL: '0.0000000001' }, () => {
    assert.equal(feeSchedule().find((entry) => entry.asset === 'SOL')?.amount, '0.01');
  });
  withEnv({ SOLANA_FEE_USDC: '5.0000001' }, () => {
    assert.equal(feeSchedule().find((entry) => entry.asset === 'USDC')?.amount, '5');
  });
});
