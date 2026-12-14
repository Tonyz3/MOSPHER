import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checkSignerSet,
  compareDbcConfigToTemplate,
  DBC_QUOTE_MINT,
  evaluateDbcConfigChainState,
  evaluateDbcConfigCreation,
  evaluateDbcPartnerClaimEligibility,
  getDbcConfigCreationStatus,
  type DbcConfigSnapshot,
} from '@/lib/solana/dbc';
import {
  DBC_CONFIG_TEMPLATE,
  DBC_PARTNER_TRADING_FEE_PERCENTAGE,
  describeDbcConfigTemplate,
} from '@/lib/solana/dbc-config-template';

/**
 * Wallet-signed activation and partner-claim rules.
 *
 * These are the pure decision functions behind the two new routes and the
 * Creator Studio flow. They run without an RPC or a wallet, so they cannot prove
 * that a transaction was sent — only that an unsafe one cannot be built.
 */

/** The confirmed MOSPHER Devnet fee claimer (on-curve, normal wallet). */
const FEE_CLAIMER = '7mjn9SgNRVQV7BtJk68K94z7DCUa1mLvcCGDrXJn15bw';
/**
 * The leftover receiver supplied for this deployment. It decodes to 31 bytes,
 * so it is not a valid Solana public key. The app must refuse it rather than
 * silently substituting a different address.
 */
const SUPPLIED_LEFTOVER = '4QU5ug7GxBb1zjKQbYX7E5CNmdY181SzBzrB2pxe7Go';
/** A different, valid on-curve wallet. */
const OTHER_WALLET = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';
/** An off-curve program-derived address: no keypair can sign for it. */
const OFF_CURVE = 'FhVo3mqL8PW5pH5U2CN4XE33DokiyZnUwuGpH2hmHLuM';
const CONFIG = '11111111111111111111111111111111';
const LEFTOVER_RECEIVER = OTHER_WALLET;

const snapshot = (overrides: Partial<DbcConfigSnapshot> = {}): DbcConfigSnapshot => ({
  address: CONFIG,
  quoteMint: DBC_QUOTE_MINT,
  feeClaimer: FEE_CLAIMER,
  leftoverReceiver: LEFTOVER_RECEIVER,
  creatorTradingFeePercentage: 80,
  poolCreationFeeLamports: '0',
  migrationOption: 1,
  tokenType: 0,
  tokenDecimal: 6,
  collectFeeMode: 0,
  version: 1,
  enableFirstSwapWithMinFee: false,
  activationType: 1,
  ...overrides,
});

const creation = (overrides: Partial<Parameters<typeof evaluateDbcConfigCreation>[0]> = {}) =>
  evaluateDbcConfigCreation({
    cluster: 'devnet',
    configAddress: null,
    feeClaimer: FEE_CLAIMER,
    leftoverReceiver: LEFTOVER_RECEIVER,
    treasury: null,
    ...overrides,
  });

describe('DBC config template pins the confirmed economy', () => {
  it('pins every enum field to the installed SDK', async () => {
    const sdk = await import('@meteora-ag/dynamic-bonding-curve-sdk');
    assert.equal(DBC_CONFIG_TEMPLATE.tokenType, sdk.TokenType.SPLToken);
    assert.equal(DBC_CONFIG_TEMPLATE.tokenBaseDecimal, sdk.TokenDecimal.SIX);
    assert.equal(
      DBC_CONFIG_TEMPLATE.tokenAuthorityOption,
      sdk.TokenAuthorityOption.CreatorUpdateAuthority,
    );
    assert.equal(DBC_CONFIG_TEMPLATE.collectFeeMode, sdk.CollectFeeMode.QuoteToken);
    assert.equal(DBC_CONFIG_TEMPLATE.migrationOption, sdk.MigrationOption.MET_DAMM_V2);
    assert.equal(
      DBC_CONFIG_TEMPLATE.migrationFeeOption,
      sdk.MigrationFeeOption.FixedBps25,
    );
    assert.equal(DBC_CONFIG_TEMPLATE.activationType, sdk.ActivationType.Timestamp);
  });

  it('keeps the confirmed 80/20 split, zero fees and 100% creator locked LP', () => {
    assert.equal(DBC_CONFIG_TEMPLATE.creatorTradingFeePercentage, 80);
    assert.equal(DBC_PARTNER_TRADING_FEE_PERCENTAGE, 20);
    assert.equal(DBC_CONFIG_TEMPLATE.poolCreationFeeSol, 0);
    assert.equal(DBC_CONFIG_TEMPLATE.partnerLiquidityPercentage, 0);
    assert.equal(DBC_CONFIG_TEMPLATE.partnerPermanentLockedLiquidityPercentage, 0);
    assert.equal(DBC_CONFIG_TEMPLATE.creatorPermanentLockedLiquidityPercentage, 100);
    assert.equal(DBC_CONFIG_TEMPLATE.leftover, 0);
    assert.equal(DBC_CONFIG_TEMPLATE.totalTokenSupply, 1_000_000_000);
  });

  it('describes the same values it builds', () => {
    const rows = describeDbcConfigTemplate();
    const values = rows.map((row) => row.value).join(' | ');
    assert.match(values, /80% of the non-protocol fee/);
    assert.match(values, /20% of the non-protocol fee/);
    assert.match(values, /100% to the pool creator, 0% to the partner/);
    assert.match(values, /0 SOL/);
    assert.match(values, /Devnet only/);
  });
});

describe('Wallet-signed PoolConfig creation readiness', () => {
  it('is ready on devnet with the confirmed roles and no config yet', () => {
    const result = creation();
    assert.equal(result.allowed, true);
    assert.deepEqual(result.blockers, []);
    assert.equal(result.feeClaimer, FEE_CLAIMER);
    assert.equal(result.feeClaimerCanSign, true);
    assert.equal(result.estimatedRequiredLamports, '4038200');
  });

  it('blocks mainnet outright', () => {
    const result = creation({ cluster: 'mainnet-beta' });
    assert.equal(result.allowed, false);
    assert.ok(result.blockers.some((entry) => entry.includes('devnet-only')));
  });

  it('blocks a second config while SOLANA_DBC_CONFIG_ADDRESS is set', () => {
    const result = creation({ configAddress: OTHER_WALLET });
    assert.equal(result.allowed, false);
    assert.ok(result.blockers.some((entry) => entry.includes('already set')));
  });

  it('blocks a missing, invalid or off-curve fee claimer', () => {
    assert.equal(creation({ feeClaimer: null }).allowed, false);
    assert.equal(creation({ feeClaimer: 'not-a-key' }).allowed, false);
    const offCurve = creation({ feeClaimer: OFF_CURVE });
    assert.equal(offCurve.allowed, false);
    assert.ok(offCurve.blockers.some((entry) => entry.includes('off the ed25519 curve')));
  });

  it('blocks a missing, invalid or default leftover receiver', () => {
    assert.equal(creation({ leftoverReceiver: null }).allowed, false);
    assert.equal(creation({ leftoverReceiver: 'nope' }).allowed, false);
    assert.equal(
      creation({ leftoverReceiver: '11111111111111111111111111111111' }).allowed,
      false,
    );
  });

  it('blocks the supplied leftover receiver because it is not a 32-byte key', () => {
    const result = creation({ leftoverReceiver: SUPPLIED_LEFTOVER });
    assert.equal(result.allowed, false);
    assert.ok(
      result.blockers.some((entry) =>
        entry.includes('does not decode to a 32-byte Solana public key'),
      ),
    );
  });

  it('requires an explicit opt-in to reuse the publication treasury as claimer', () => {
    const reused = creation({ treasury: FEE_CLAIMER });
    assert.equal(reused.allowed, false);
    assert.ok(reused.blockers.some((entry) => entry.includes('treasury')));

    const allowed = creation({ treasury: FEE_CLAIMER, allowTreasuryAsClaimer: true });
    assert.equal(allowed.allowed, true);
  });

  it('reads the confirmed addresses from the environment', () => {
    const saved = {
      SOLANA_CLUSTER: process.env.SOLANA_CLUSTER,
      SOLANA_DBC_CONFIG_ADDRESS: process.env.SOLANA_DBC_CONFIG_ADDRESS,
      DBC_FEE_CLAIMER: process.env.DBC_FEE_CLAIMER,
      DBC_LEFTOVER_RECEIVER: process.env.DBC_LEFTOVER_RECEIVER,
      SOLANA_TREASURY_ADDRESS: process.env.SOLANA_TREASURY_ADDRESS,
      DBC_ALLOW_TREASURY_AS_CLAIMER: process.env.DBC_ALLOW_TREASURY_AS_CLAIMER,
    };
    try {
      process.env.SOLANA_CLUSTER = 'devnet';
      delete process.env.SOLANA_DBC_CONFIG_ADDRESS;
      delete process.env.SOLANA_TREASURY_ADDRESS;
      delete process.env.DBC_ALLOW_TREASURY_AS_CLAIMER;
      process.env.DBC_FEE_CLAIMER = FEE_CLAIMER;
      process.env.DBC_LEFTOVER_RECEIVER = LEFTOVER_RECEIVER;

      const status = getDbcConfigCreationStatus();
      assert.equal(status.allowed, true);
      assert.equal(status.feeClaimer, FEE_CLAIMER);
      assert.equal(status.leftoverReceiver, LEFTOVER_RECEIVER);
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});

describe('Required-signer handling', () => {
  it('accepts exactly the payer wallet and the fresh config keypair', () => {
    assert.equal(checkSignerSet([OTHER_WALLET, FEE_CLAIMER], [FEE_CLAIMER, OTHER_WALLET]), null);
  });

  it('rejects an unexpected extra signer instead of asking the wallet to approve it', () => {
    const problem = checkSignerSet(
      [FEE_CLAIMER, LEFTOVER_RECEIVER],
      [FEE_CLAIMER],
    );
    assert.match(problem ?? '', /Expected 1 required signature/);
  });

  it('rejects a missing signer', () => {
    const problem = checkSignerSet([FEE_CLAIMER], [FEE_CLAIMER, OTHER_WALLET]);
    assert.match(problem ?? '', /Expected 2 required signature/);
  });

  it('rejects a signer the browser cannot provide', () => {
    const problem = checkSignerSet([OTHER_WALLET], [FEE_CLAIMER]);
    assert.match(problem ?? '', /Unexpected required signer/);
  });
});

describe('Independent config verification', () => {
  it('matches the confirmed template exactly', () => {
    assert.deepEqual(
      compareDbcConfigToTemplate(snapshot(), {
        feeClaimer: FEE_CLAIMER,
        leftoverReceiver: LEFTOVER_RECEIVER,
      }),
      [],
    );
  });

  it('rejects a creator share different from the confirmed 80%', () => {
    const mismatches = compareDbcConfigToTemplate(
      snapshot({ creatorTradingFeePercentage: 70 }),
      { feeClaimer: FEE_CLAIMER, leftoverReceiver: LEFTOVER_RECEIVER },
    );
    assert.ok(mismatches.some((entry) => entry.includes('80%')));
  });

  it('rejects a fee claimer, leftover receiver or zero-fee deviation', () => {
    assert.ok(
      compareDbcConfigToTemplate(snapshot({ feeClaimer: OTHER_WALLET }), {
        feeClaimer: FEE_CLAIMER,
        leftoverReceiver: LEFTOVER_RECEIVER,
      }).some((entry) => entry.includes('fee claimer matches')),
    );
    assert.ok(
      compareDbcConfigToTemplate(snapshot({ leftoverReceiver: FEE_CLAIMER }), {
        feeClaimer: FEE_CLAIMER,
        leftoverReceiver: LEFTOVER_RECEIVER,
      }).some((entry) => entry.includes('leftover receiver matches')),
    );
    assert.ok(
      compareDbcConfigToTemplate(snapshot({ poolCreationFeeLamports: '1000000' }), {
        feeClaimer: FEE_CLAIMER,
        leftoverReceiver: LEFTOVER_RECEIVER,
      }).some((entry) => entry.includes('pool creation fee is zero')),
    );
  });

  it('rejects a different migration, token type, decimals or fee mode', () => {
    const expected = { feeClaimer: FEE_CLAIMER, leftoverReceiver: LEFTOVER_RECEIVER };
    assert.ok(
      compareDbcConfigToTemplate(snapshot({ migrationOption: 0 }), expected).length > 0,
    );
    assert.ok(compareDbcConfigToTemplate(snapshot({ tokenType: 1 }), expected).length > 0);
    assert.ok(compareDbcConfigToTemplate(snapshot({ tokenDecimal: 9 }), expected).length > 0);
    assert.ok(
      compareDbcConfigToTemplate(snapshot({ collectFeeMode: 1 }), expected).length > 0,
    );
  });
});

describe('Partner claim eligibility', () => {
  const eligible = (overrides: Partial<Parameters<typeof evaluateDbcPartnerClaimEligibility>[0]> = {}) =>
    evaluateDbcPartnerClaimEligibility({
      cluster: 'devnet',
      configAddress: CONFIG,
      onChainFeeClaimer: FEE_CLAIMER,
      expectedFeeClaimer: FEE_CLAIMER,
      wallet: FEE_CLAIMER,
      poolConfig: CONFIG,
      unclaimedBase: '0',
      unclaimedQuote: '1000',
      ...overrides,
    });

  it('accepts the on-chain fee claimer for a pool from the same config', () => {
    const result = eligible();
    assert.equal(result.ok, true);
    assert.equal(result.forbidden, false);
    assert.deepEqual(result.blockers, []);
  });

  it('treats a different connected wallet as an authorisation failure', () => {
    const result = eligible({ wallet: OTHER_WALLET });
    assert.equal(result.ok, false);
    assert.equal(result.forbidden, true);
    assert.ok(result.blockers.some((entry) => entry.includes('on-chain fee claimer')));
  });

  it('rejects an on-chain claimer that does not match DBC_FEE_CLAIMER', () => {
    const result = eligible({ onChainFeeClaimer: OTHER_WALLET, wallet: OTHER_WALLET });
    assert.equal(result.forbidden, true);
    assert.ok(result.blockers.some((entry) => entry.includes('DBC_FEE_CLAIMER')));
  });

  it('rejects a pool created from a different config', () => {
    const result = eligible({ poolConfig: OTHER_WALLET });
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('not created from')));
  });

  it('rejects a missing config or missing on-chain claimer', () => {
    assert.equal(eligible({ configAddress: null }).ok, false);
    assert.equal(eligible({ onChainFeeClaimer: null }).ok, false);
    assert.equal(eligible({ poolConfig: null }).ok, false);
  });

  it('rejects an off-curve claimer and a non-devnet cluster', () => {
    assert.equal(eligible({ onChainFeeClaimer: OFF_CURVE, wallet: OFF_CURVE }).ok, false);
    assert.equal(eligible({ cluster: 'mainnet-beta' }).ok, false);
  });

  it('refuses a claim when the program reports no partner fees', () => {
    const result = eligible({ unclaimedBase: '0', unclaimedQuote: '0' });
    assert.equal(result.ok, false);
    assert.ok(result.blockers.some((entry) => entry.includes('no unclaimed partner fees')));
  });

  it('does not block when the fee breakdown could not be read', () => {
    const result = eligible({ unclaimedBase: null, unclaimedQuote: null });
    assert.equal(result.ok, true);
  });
});

describe('Configuration confirmation chain state', () => {
  const confirmed = (
    overrides: Partial<Parameters<typeof evaluateDbcConfigChainState>[0]> = {},
  ) =>
    evaluateDbcConfigChainState({
      config: CONFIG,
      payer: FEE_CLAIMER,
      status: { slot: 42, confirmationStatus: 'confirmed', err: null },
      transaction: { accountKeys: [FEE_CLAIMER, CONFIG], err: null },
      ...overrides,
    });

  it('only reports confirmed when the signature, transaction, config and payer agree', () => {
    const result = confirmed();
    assert.equal(result.state, 'confirmed');
    assert.deepEqual(result.blockers, []);
    assert.equal(result.slot, 42);
  });

  it('is pending while the signature is not known yet', () => {
    const result = confirmed({ status: null });
    assert.equal(result.state, 'pending');
  });

  it('is pending for an unconfirmed signature', () => {
    const result = confirmed({
      status: { slot: 7, confirmationStatus: 'processed', err: null },
    });
    assert.equal(result.state, 'pending');
  });

  it('treats a landed signature error as failed', () => {
    const result = confirmed({
      status: { slot: 7, confirmationStatus: 'confirmed', err: { InstructionError: [0, 1] } },
      transaction: null,
    });
    assert.equal(result.state, 'failed');
    assert.ok(result.blockers[0].includes('landed with an error'));
  });

  it('stays pending when the confirmed transaction cannot be fetched yet', () => {
    const result = confirmed({ transaction: null });
    assert.equal(result.state, 'pending');
  });

  it('treats a transaction error as failed', () => {
    const result = confirmed({
      transaction: { accountKeys: [FEE_CLAIMER, CONFIG], err: { AccountInUse: {} } },
    });
    assert.equal(result.state, 'failed');
  });

  it('rejects a transaction that does not reference the expected config', () => {
    const result = confirmed({
      transaction: { accountKeys: [FEE_CLAIMER, OTHER_WALLET], err: null },
    });
    assert.equal(result.state, 'failed');
    assert.ok(result.blockers[0].includes('does not reference the expected PoolConfig'));
  });

  it('rejects a transaction paid by a different wallet', () => {
    const result = confirmed({
      transaction: { accountKeys: [OTHER_WALLET, CONFIG], err: null },
    });
    assert.equal(result.state, 'failed');
    assert.ok(result.blockers[0].includes('does not match the connected wallet'));
  });

  it('allows a missing payer check when no payer is supplied', () => {
    const result = confirmed({
      payer: undefined,
      transaction: { accountKeys: [OTHER_WALLET, CONFIG], err: null },
    });
    assert.equal(result.state, 'confirmed');
  });

  it('never returns verified from the chain half alone', () => {
    const result = confirmed();
    assert.notEqual(result.state, 'verified');
    assert.equal('snapshot' in result, false);
  });
});
