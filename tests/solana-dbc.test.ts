import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DBC_QUOTE_MINT,
  evaluateDbcPolicy,
  normaliseDbcConfig,
  type DbcConfigSnapshot,
} from '@/lib/solana/dbc';

const snapshot = (overrides: Partial<DbcConfigSnapshot> = {}): DbcConfigSnapshot => ({
  address: '11111111111111111111111111111111',
  quoteMint: DBC_QUOTE_MINT,
  feeClaimer: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
  leftoverReceiver: '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin',
  creatorTradingFeePercentage: 100,
  poolCreationFeeLamports: '0',
  migrationOption: 1,
  tokenType: 0,
  tokenDecimal: 9,
  collectFeeMode: 0,
  version: 1,
  enableFirstSwapWithMinFee: false,
  activationType: 1,
  ...overrides,
});

const policy = (overrides: Partial<DbcConfigSnapshot> = {}, cluster: 'devnet' | 'mainnet-beta' = 'devnet') =>
  evaluateDbcPolicy({
    cluster,
    configAddress: snapshot().address,
    snapshot: snapshot(overrides),
    quoteMint: DBC_QUOTE_MINT,
  });

describe('DBC policy', () => {
  it('accepts a zero-fee, SOL-quoted, DAMM v2 config on devnet', () => {
    const result = policy();
    assert.equal(result.ok, true);
    assert.deepEqual(result.blockers, []);
  });

  it('blocks mainnet because this build is devnet-only', () => {
    const result = policy({}, 'mainnet-beta');
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('devnet-only')));
  });

  it('blocks a missing config and explains that no template exists', () => {
    const result = evaluateDbcPolicy({
      cluster: 'devnet',
      configAddress: null,
      snapshot: null,
      quoteMint: DBC_QUOTE_MINT,
    });
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('SOLANA_DBC_CONFIG_ADDRESS')));
    assert.ok(result.blockers.some((entry) => entry.includes('No on-chain DBC PoolConfig')));
  });

  it('blocks a non-SOL quote mint', () => {
    const result = policy({ quoteMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' });
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('wrapped SOL')));
  });

  it('blocks DAMM v1 migration, non-SPL token types and legacy config versions', () => {
    assert.equal(policy({ migrationOption: 0 }).ok, false);
    assert.equal(policy({ tokenType: 1 }).ok, false);
    assert.equal(policy({ version: 0 }).ok, false);
  });

  it('blocks invalid decimals and a non-zero pool creation fee', () => {
    assert.equal(policy({ tokenDecimal: 5 }).ok, false);
    assert.equal(policy({ tokenDecimal: 10 }).ok, false);
    assert.equal(policy({ poolCreationFeeLamports: '1000000' }).ok, false);
  });

  it('requires an explicit creator share above the configured minimum', () => {
    const result = policy({ creatorTradingFeePercentage: 20 });
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('creator trading fee percentage')));
  });

  it('warns that a partial creator share leaves partner fees with the fee claimer', () => {
    const result = policy({ creatorTradingFeePercentage: 70 });
    assert.equal(result.ok, true);
    assert.ok(result.warnings.some((entry) => entry.includes('30% accrues')));
  });

  it('always warns that devnet migration is manual', () => {
    const result = policy();
    assert.ok(result.warnings.some((entry) => entry.includes('manual migrator')));
  });

  it('blocks an off-curve fee claimer that cannot sign partner fee claims', () => {
    const result = policy({ feeClaimer: 'FhVo3mqL8PW5pH5U2CN4XE33DokiyZnUwuGpH2hmHLuM' });
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('off the ed25519 curve')));
  });

  it('normalises a raw on-chain config without inventing missing fields', () => {
    const normalised = normaliseDbcConfig('config', {
      quoteMint: { toBase58: () => DBC_QUOTE_MINT },
      feeClaimer: { toBase58: () => 'fee-claimer' },
      leftoverReceiver: { toBase58: () => 'leftover' },
      creatorTradingFeePercentage: 80,
      poolCreationFee: { toString: () => '0' },
      migrationOption: 1,
      tokenType: 0,
      tokenDecimal: 6,
      collectFeeMode: 0,
      version: 1,
      enableFirstSwapWithMinFee: 0,
      activationType: 1,
    });
    assert.equal(normalised.quoteMint, DBC_QUOTE_MINT);
    assert.equal(normalised.creatorTradingFeePercentage, 80);
    assert.equal(normalised.poolCreationFeeLamports, '0');
    assert.equal(normalised.tokenDecimal, 6);
    assert.equal(normalised.enableFirstSwapWithMinFee, false);
  });

  it('leaves unreadable values null rather than guessing', () => {
    const normalised = normaliseDbcConfig('config', {});
    assert.equal(normalised.quoteMint, null);
    assert.equal(normalised.creatorTradingFeePercentage, null);
    assert.equal(normalised.poolCreationFeeLamports, null);
    assert.equal(normalised.version, null);
  });
});
