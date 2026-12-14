#!/usr/bin/env node
/**
 * Read-only Devnet readiness check for the MOSPHER Meteora DBC PoolConfig.
 *
 * It evaluates the same policy the app uses. It exits 0 when the configured
 * PoolConfig exists and passes policy, even while creation is still switched
 * off. It never sends a transaction and never prints a key.
 *
 * Run with:
 *   npm run dbc:verify
 */
import { PublicKey } from '@solana/web3.js';
import { getDbcStatus } from '@/lib/solana/dbc';

const mark = (value: boolean) => (value ? 'PASS' : 'FAIL');

const canSignWithKeypair = (address: string | null): boolean => {
  if (!address) return false;
  try {
    return PublicKey.isOnCurve(new PublicKey(address).toBytes());
  } catch {
    return false;
  }
};

const main = async () => {
  const status = await getDbcStatus();
  const snapshot = status.policy.snapshot;

  console.log(`Cluster: ${status.cluster}`);
  console.log(`DBC program: ${status.programId}`);
  console.log(`SDK: ${status.sdkVersion}`);
  console.log(`Config address: ${status.configAddress ?? 'not set'}`);
  console.log(`Config readable and policy-compliant: ${mark(status.available)}`);
  console.log(`Creation switched on: ${mark(status.createEnabled)}`);
  console.log(`Verified after a Devnet smoke test: ${mark(status.verified)}`);
  console.log(`Minimum creator fee share: ${status.minCreatorTradingFeePercentage}%`);
  console.log(`Partner fee settlement: ${status.platformFeeClaim}`);
  console.log(`Wallet-signed config creation ready: ${mark(status.configCreation.allowed)}`);
  console.log(
    `Expected fee claimer (DBC_FEE_CLAIMER): ${status.configCreation.feeClaimer ?? 'not set'}`,
  );
  console.log(
    `Expected leftover receiver (DBC_LEFTOVER_RECEIVER): ${status.configCreation.leftoverReceiver ?? 'not set'}`,
  );
  console.log(`Migration: ${status.migration}`);

  if (status.configCreation.blockers.length > 0) {
    console.log('\nConfig creation blockers:');
    for (const blocker of status.configCreation.blockers) console.log(`- ${blocker}`);
  }

  if (snapshot) {
    console.log('\nOn-chain PoolConfig:');
    console.log(`  Quote mint: ${snapshot.quoteMint ?? 'unknown'}`);
    console.log(`  Fee claimer (partner): ${snapshot.feeClaimer ?? 'unset'}`);
    console.log(`  Fee claimer can sign claims: ${mark(canSignWithKeypair(snapshot.feeClaimer))}`);
    console.log(`  Leftover receiver: ${snapshot.leftoverReceiver ?? 'unset'}`);
    console.log(`  Creator trading fee: ${snapshot.creatorTradingFeePercentage ?? 'unknown'}%`);
    console.log(`  Pool creation fee: ${snapshot.poolCreationFeeLamports ?? 'unknown'} lamports`);
    console.log(`  Migration option: ${snapshot.migrationOption ?? 'unknown'}`);
    console.log(`  Token type: ${snapshot.tokenType ?? 'unknown'}`);
    console.log(`  Token decimals: ${snapshot.tokenDecimal ?? 'unknown'}`);
    console.log(`  Collect fee mode: ${snapshot.collectFeeMode ?? 'unknown'}`);
    console.log(`  Config version: ${snapshot.version ?? 'unknown'}`);
    console.log(`  First swap with min fee: ${snapshot.enableFirstSwapWithMinFee ?? 'unknown'}`);
  }

  if (status.blockers.length > 0) {
    console.log('\nBlockers:');
    for (const blocker of status.blockers) console.log(`- ${blocker}`);
  }
  if (status.warnings.length > 0) {
    console.log('\nWarnings:');
    for (const warning of status.warnings) console.log(`- ${warning}`);
  }

  if (!status.available) {
    console.log('\nConfiguration is not ready. Creation stays disabled.');
  } else if (!status.createEnabled) {
    console.log('\nConfiguration ready. Creation is still disabled by the operator switch.');
  } else if (!status.verified) {
    console.log('\nCreation enabled. The verified badge waits for a recorded Devnet launch and claim.');
  } else {
    console.log('\nLaunch enabled and verified.');
  }

  process.exitCode = status.available ? 0 : 1;
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
