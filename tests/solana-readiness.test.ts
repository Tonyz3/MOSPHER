import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectedGenesisHash } from '@/lib/solana/config';
import { evaluateReadiness, readMintFacts } from '@/lib/solana/readiness';
import type { RpcAccount } from '@/lib/solana/rpc';

const TREASURY = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const mintAccount = (decimals: number, type = 'mint'): RpcAccount => ({
  lamports: 1,
  owner: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  executable: false,
  data: {
    program: 'spl-token',
    parsed: { type, info: { decimals, supply: '1000', isInitialized: true } },
    space: 82,
  },
});

test('mint facts are read defensively from jsonParsed account data', () => {
  assert.deepEqual(readMintFacts(null), {
    exists: false,
    decimals: null,
    program: null,
    isMint: false,
  });
  assert.deepEqual(readMintFacts(mintAccount(6)), {
    exists: true,
    decimals: 6,
    program: 'spl-token',
    isMint: true,
  });
  assert.equal(readMintFacts(mintAccount(9)).decimals, 9);
  assert.equal(readMintFacts(mintAccount(6, 'account')).isMint, false);
});

const evaluate = (overrides: Partial<Parameters<typeof evaluateReadiness>[0]> = {}) =>
  evaluateReadiness({
    cluster: 'devnet',
    treasuryAddress: TREASURY,
    usdcMint: USDC,
    genesisHash: expectedGenesisHash('devnet'),
    usdcAccount: mintAccount(6),
    feeRequired: false,
    checkedAt: '2026-12-09T00:00:00.000Z',
    ...overrides,
  });

test('a correctly configured devnet deployment is ready for SOL and USDC', () => {
  const readiness = evaluate();
  assert.equal(readiness.solReady, true);
  assert.equal(readiness.usdcReady, true);
  assert.equal(readiness.treasury.valid, true);
  assert.equal(readiness.genesis.matches, true);
  assert.equal(readiness.usdc.usable, true);
  assert.deepEqual(readiness.blockers, []);
});

test('a missing or invalid treasury blocks every payment', () => {
  for (const treasuryAddress of [null, 'not-an-address']) {
    const readiness = evaluate({ treasuryAddress });
    assert.equal(readiness.solReady, false);
    assert.equal(readiness.usdcReady, false);
    assert.equal(readiness.treasury.valid, false);
    assert.ok(readiness.blockers.some((blocker) => blocker.includes('SOLANA_TREASURY_ADDRESS')));
  }
});

test('a wrong-cluster RPC or unreachable RPC blocks settlement', () => {
  const wrong = evaluate({ genesisHash: expectedGenesisHash('mainnet-beta') });
  assert.equal(wrong.solReady, false);
  assert.ok(wrong.blockers.some((blocker) => blocker.includes('genesis hash')));

  const unreachable = evaluate({ genesisHash: null, genesisError: 'timeout' });
  assert.equal(unreachable.solReady, false);
  assert.ok(unreachable.blockers.some((blocker) => blocker.includes('could not be reached')));
});

test('USDC is disabled without a valid 6-decimal mint, but SOL stays available', () => {
  const wrongDecimals = evaluate({ usdcAccount: mintAccount(9) });
  assert.equal(wrongDecimals.solReady, true);
  assert.equal(wrongDecimals.usdcReady, false);
  assert.ok(wrongDecimals.blockers.some((blocker) => blocker.includes('requires 6')));

  const missing = evaluate({ usdcMint: '', usdcAccount: null });
  assert.equal(missing.solReady, true);
  assert.equal(missing.usdcReady, false);
  assert.equal(missing.usdc.configured, false);

  const notMint = evaluate({ usdcAccount: mintAccount(6, 'account') });
  assert.equal(notMint.usdcReady, false);
  assert.ok(notMint.blockers.some((blocker) => blocker.includes('not a token mint')));
});

test('a USDC lookup failure is reported rather than treated as success', () => {
  const readiness = evaluate({ usdcAccount: null, usdcError: 'rate limited' });
  assert.equal(readiness.solReady, true);
  assert.equal(readiness.usdcReady, false);
  assert.ok(readiness.blockers.some((blocker) => blocker.includes('USDC mint lookup failed')));
});
