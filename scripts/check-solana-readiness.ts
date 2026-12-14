#!/usr/bin/env node
/**
 * Print the live Solana payment readiness without exposing secrets.
 *
 * Run with: npm run solana:verify
 */
import { checkPaymentReadiness } from '@/lib/solana/readiness';

const main = async () => {
  const readiness = await checkPaymentReadiness();
  const mark = (value: boolean) => (value ? 'PASS' : 'FAIL');

  console.log(`Cluster: ${readiness.cluster}`);
  console.log(`Treasury configured: ${mark(readiness.treasury.valid)}`);
  if (readiness.treasury.address) console.log(`Treasury: ${readiness.treasury.address}`);
  console.log(`RPC genesis matches: ${mark(readiness.genesis.matches)}`);
  console.log(`USDC mint usable: ${mark(readiness.usdc.usable)}`);
  if (readiness.usdc.mint) console.log(`USDC mint: ${readiness.usdc.mint}`);
  console.log(`SOL payments ready: ${mark(readiness.solReady)}`);
  console.log(`USDC payments ready: ${mark(readiness.usdcReady)}`);
  console.log(`Mandatory publication fee: ${readiness.feeRequired ? 'on' : 'off'}`);

  if (readiness.blockers.length > 0) {
    console.log('\nBlockers:');
    for (const blocker of readiness.blockers) console.log(`- ${blocker}`);
  }

  // Let Node close its HTTP keep-alive sockets. Calling process.exit() here can
  // trip a libuv assertion on Windows while undici still holds a handle.
  process.exitCode = readiness.solReady ? 0 : 1;
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
