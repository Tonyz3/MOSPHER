#!/usr/bin/env node
/**
 * Create MOSPHER's Devnet Meteora Dynamic Bonding Curve PoolConfig.
 *
 * This is an operator tool, not part of the web app. It is a dry run unless
 * `--send --yes` is passed, it refuses every cluster except Devnet, and it
 * never prints key material.
 *
 * Required environment:
 *   DBC_FEE_CLAIMER        Base58 address that can claim partner trading fees.
 *   DBC_LEFTOVER_RECEIVER  Base58 address that can withdraw curve leftovers.
 *
 * Optional:
 *   DBC_OPERATOR_KEYPAIR   Path to a funded Devnet keypair JSON file. When set,
 *                          the CLI can build and (with --send --yes) send the
 *                          creation transaction. When unset, the CLI prints the
 *                          template and points at the wallet-signed workflow in
 *                          /studio/tokens, which needs no local keypair at all.
 *   DBC_ALLOW_TREASURY_AS_CLAIMER=true
 *                          Required only if DBC_FEE_CLAIMER is the same address
 *                          as SOLANA_TREASURY_ADDRESS. Reusing a payment
 *                          destination as a fee signer must be explicit.
 *
 * Run with:
 *   npm run dbc:config              # print parameters and costs; sends nothing
 *   npm run dbc:config -- --send --yes
 *
 * See docs/METEORA_DBC.md for the parameter rationale and the post-creation
 * verification procedure.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
} from '@solana/web3.js';
import {
  CollectFeeMode,
  DynamicBondingCurveClient,
  MigrationFeeOption,
  MigrationOption,
  TokenType,
} from '@meteora-ag/dynamic-bonding-curve-sdk';
import {
  buildDbcConfigCurve,
  DBC_PROGRAM_ID,
  DBC_QUOTE_MINT,
  evaluateDbcPolicy,
  normaliseDbcConfig,
  type DbcConfigSnapshot,
} from '@/lib/solana/dbc';
import {
  DBC_CONFIG_BALANCE_BUFFER_LAMPORTS,
  DBC_CONFIG_TEMPLATE as TEMPLATE,
  DBC_POOL_CONFIG_ACCOUNT_SIZE,
} from '@/lib/solana/dbc-config-template';
import {
  expectedGenesisHash,
  solanaCluster,
  solanaRpcUrl,
  solanaTreasuryAddress,
} from '@/lib/solana/config';

/**
 * One-time, reviewed launch template. It lives in
 * `lib/solana/dbc-config-template.ts` because the wallet-signed web workflow
 * must create byte-identical configs. Changing any value changes the economy of
 * every pool created from this config, so it is a constant rather than an
 * environment variable. A new decision means a new PoolConfig and address.
 */

const ZERO_PUBKEY = '11111111111111111111111111111111';

const fail = (message: string): never => {
  throw new Error(message);
};

const requireEnv = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) return fail(`${name} is required. See the header of this script.`);
  return value;
};

const parsePublicKey = (name: string, value: string): PublicKey => {
  try {
    return new PublicKey(value);
  } catch {
    return fail(`${name} is not a valid base58 Solana address.`);
  }
};

const loadKeypair = (path: string): Keypair => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(resolve(path), 'utf8'));
  } catch {
    return fail('DBC_OPERATOR_KEYPAIR could not be read as a Solana keypair JSON file.');
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 64 ||
    !parsed.every((value) => Number.isInteger(value) && value >= 0 && value <= 255)
  ) {
    return fail('DBC_OPERATOR_KEYPAIR must contain exactly 64 byte values.');
  }
  return Keypair.fromSecretKey(Uint8Array.from(parsed));
};

const curveParameters = () => buildDbcConfigCurve();

const printParameters = (input: {
  payer: string;
  feeClaimer: string;
  leftoverReceiver: string;
  config: string;
}) => {
  const lamports = (sol: number) => Math.round(sol * LAMPORTS_PER_SOL);
  console.log('PoolConfig parameters (one-time, immutable):');
  console.log(`  Config account:        ${input.config} (fresh keypair, not yet created)`);
  console.log(`  Payer:                 ${input.payer}`);
  console.log(`  Partner fee claimer:   ${input.feeClaimer}`);
  console.log(`  Leftover receiver:     ${input.leftoverReceiver}`);
  console.log(`  Quote mint:            ${DBC_QUOTE_MINT} (wrapped SOL, Devnet)`);
  console.log(`  Token program:         SPL Token (not Token-2022)`);
  console.log(`  Base decimals:         ${TEMPLATE.tokenBaseDecimal}`);
  console.log(
    `  Total supply:          ${TEMPLATE.totalTokenSupply.toLocaleString('en-US')} tokens, ` +
      `${TEMPLATE.totalTokenSupply * 10 ** TEMPLATE.tokenBaseDecimal} base units`,
  );
  console.log(`  Leftover supply:       ${TEMPLATE.leftover} (fixed supply)`);
  console.log(`  Supply on migration:   ${TEMPLATE.percentageSupplyOnMigration}%`);
  console.log(
    `  Migration threshold:   ${TEMPLATE.migrationQuoteThresholdSol} SOL ` +
      `(${lamports(TEMPLATE.migrationQuoteThresholdSol)} lamports)`,
  );
  console.log('  Migration target:      DAMM v2');
  console.log(
    `  Migration fee:         ${MigrationFeeOption[TEMPLATE.migrationFeeOption]} ` +
      '(0.25%)',
  );
  console.log(
    `  Bonding-curve fee:     ${TEMPLATE.baseFee.startingFeeBps} bps ` +
      `(${TEMPLATE.baseFee.startingFeeBps / 100}%) -> ` +
      `${TEMPLATE.baseFee.endingFeeBps} bps (${TEMPLATE.baseFee.endingFeeBps / 100}%) ` +
      `over ${TEMPLATE.baseFee.numberOfPeriod} periods / ` +
      `${TEMPLATE.baseFee.totalDurationSeconds}s`,
  );
  console.log(`  Dynamic fee:           ${TEMPLATE.dynamicFeeEnabled ? 'on' : 'off'}`);
  console.log('  Fee collection:        quote token (SOL)');
  console.log(
    `  Creator trading share: ${TEMPLATE.creatorTradingFeePercentage}% of the non-protocol fee`,
  );
  console.log(
    `  Partner trading share: ${100 - TEMPLATE.creatorTradingFeePercentage}% of the non-protocol fee`,
  );
  console.log(`  Pool creation fee:     ${TEMPLATE.poolCreationFeeSol} SOL`);
  console.log('  First swap with min fee: off');
  console.log('  Token update authority: creator (metadata only, no mint authority)');
  console.log(
    '  Locked migration LP:   100% to the pool creator, 0% to the partner',
  );
  console.log('  Locked vesting:        none');
  console.log('  Activation:            timestamp');
};

const printCosts = (input: {
  feeLamports: number;
  rentLamports: number;
  balanceLamports: number;
}) => {
  const required = input.feeLamports + input.rentLamports + DBC_CONFIG_BALANCE_BUFFER_LAMPORTS;
  console.log('\nExpected cost:');
  console.log(`  Transaction fee:       ${input.feeLamports} lamports (2 signatures)`);
  console.log(
    `  PoolConfig rent:       ${input.rentLamports} lamports ` +
      `(${DBC_POOL_CONFIG_ACCOUNT_SIZE} bytes, locked while the account exists)`,
  );
  console.log(`  Safety buffer:         ${DBC_CONFIG_BALANCE_BUFFER_LAMPORTS} lamports`);
  console.log(`  Required balance:      ${required} lamports (${required / LAMPORTS_PER_SOL} SOL)`);
  console.log(
    `  Payer balance:         ${input.balanceLamports} lamports ` +
      `(${input.balanceLamports / LAMPORTS_PER_SOL} SOL)`,
  );
  return required;
};

const assertSnapshot = (snapshot: DbcConfigSnapshot) => {
  const checks: Array<[string, boolean]> = [
    ['quote mint is wrapped SOL', snapshot.quoteMint === DBC_QUOTE_MINT],
    ['migration is DAMM v2', snapshot.migrationOption === MigrationOption.MET_DAMM_V2],
    ['token type is SPL Token', snapshot.tokenType === TokenType.SPLToken],
    [
      'token decimals are 6-9',
      snapshot.tokenDecimal !== null &&
        snapshot.tokenDecimal >= 6 &&
        snapshot.tokenDecimal <= 9,
    ],
    ['fees are collected in the quote token', snapshot.collectFeeMode === CollectFeeMode.QuoteToken],
    ['config version is current', snapshot.version === 1],
    ['first-swap-with-min-fee is off', snapshot.enableFirstSwapWithMinFee !== true],
    [
      `creator trading share is ${TEMPLATE.creatorTradingFeePercentage}%`,
      snapshot.creatorTradingFeePercentage === TEMPLATE.creatorTradingFeePercentage,
    ],
    ['pool creation fee is zero', snapshot.poolCreationFeeLamports === '0'],
    ['fee claimer is set', Boolean(snapshot.feeClaimer) && snapshot.feeClaimer !== ZERO_PUBKEY],
    [
      'leftover receiver is set',
      Boolean(snapshot.leftoverReceiver) && snapshot.leftoverReceiver !== ZERO_PUBKEY,
    ],
  ];

  const failed = checks.filter(([, ok]) => !ok);
  for (const [label, ok] of checks) console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (failed.length > 0) {
    fail(
      `On-chain PoolConfig does not match the template:\n${failed
        .map(([label]) => `- ${label}`)
        .join('\n')}`,
    );
  }
};

const main = async () => {
  const args = new Set(process.argv.slice(2));
  const unknownArgs = [...args].filter((arg) => arg !== '--send' && arg !== '--yes');
  if (unknownArgs.length > 0) fail(`Unknown argument(s): ${unknownArgs.join(', ')}`);
  const shouldSend = args.has('--send');
  const confirmed = args.has('--yes');

  const cluster = solanaCluster();
  if (cluster !== 'devnet') {
    fail(`This script is Devnet-only. SOLANA_CLUSTER is ${cluster}.`);
  }

  const connection = new Connection(solanaRpcUrl(), 'confirmed');
  const genesis = await connection.getGenesisHash();
  if (genesis !== expectedGenesisHash('devnet')) {
    fail(
      'The configured RPC is not Devnet (genesis hash mismatch). Refusing to build a config.',
    );
  }

  const program = new PublicKey(DBC_PROGRAM_ID);
  const programAccount = await connection.getAccountInfo(program, 'confirmed');
  if (!programAccount?.executable) {
    fail(`The DBC program ${DBC_PROGRAM_ID} is not executable on this RPC.`);
  }

  const operatorPath = process.env.DBC_OPERATOR_KEYPAIR?.trim();
  const payer = operatorPath ? loadKeypair(operatorPath) : null;
  const feeClaimer = parsePublicKey('DBC_FEE_CLAIMER', requireEnv('DBC_FEE_CLAIMER'));
  const leftoverReceiver = parsePublicKey(
    'DBC_LEFTOVER_RECEIVER',
    requireEnv('DBC_LEFTOVER_RECEIVER'),
  );

  if (feeClaimer.equals(PublicKey.default)) {
    fail('DBC_FEE_CLAIMER cannot be the default (all-zero) address.');
  }
  if (!PublicKey.isOnCurve(feeClaimer.toBytes())) {
    fail(
      'DBC_FEE_CLAIMER is off the ed25519 curve, so no keypair can sign partner fee claims. ' +
        'Use the address of a wallet whose keypair you control; otherwise the partner share ' +
        'would be permanently unclaimable.',
    );
  }
  if (leftoverReceiver.equals(PublicKey.default)) {
    fail('DBC_LEFTOVER_RECEIVER cannot be the default (all-zero) address.');
  }

  const treasury = solanaTreasuryAddress();
  if (
    treasury &&
    feeClaimer.toBase58() === treasury &&
    process.env.DBC_ALLOW_TREASURY_AS_CLAIMER !== 'true'
  ) {
    fail(
      'DBC_FEE_CLAIMER is the publication-fee treasury. Partner fee claims need a ' +
        'signing wallet, and reusing a payment destination must be explicit. Set ' +
        'DBC_ALLOW_TREASURY_AS_CLAIMER=true only after deciding that is intended.',
    );
  }
  if (payer && feeClaimer.equals(payer.publicKey)) {
    console.log(
      'Note: the operator payer is also the partner fee claimer. This is allowed on Devnet; ' +
        'the same key must sign fee claims.\n',
    );
  }
  if (feeClaimer.equals(leftoverReceiver)) {
    console.log(
      'Note: the partner fee claimer and leftover receiver are the same address.\n',
    );
  }

  if (!payer) {
    if (shouldSend) {
      fail(
        'DBC_OPERATOR_KEYPAIR is not set. Use the wallet-signed PoolConfig workflow at ' +
          '/studio/tokens (no local keypair required), or set a funded Devnet keypair for this CLI path.',
      );
    }
    const rent = await connection.getMinimumBalanceForRentExemption(
      DBC_POOL_CONFIG_ACCOUNT_SIZE,
    );
    const estimate = rent + 10_000 + DBC_CONFIG_BALANCE_BUFFER_LAMPORTS;
    printParameters({
      payer: '(connected wallet, wallet-signed workflow)',
      feeClaimer: feeClaimer.toBase58(),
      leftoverReceiver: leftoverReceiver.toBase58(),
      config: '(generated in the browser, never sent to the server)',
    });
    console.log(`\nCluster: ${cluster} (genesis ${genesis})`);
    console.log(`DBC program: ${DBC_PROGRAM_ID}`);
    console.log(
      '\nNo DBC_OPERATOR_KEYPAIR is set, so this CLI stops before building a transaction.',
    );
    console.log(
      'Wallet-signed creation needs no local keypair: open /studio/tokens, connect the payer',
    );
    console.log(
      'wallet, review the template, and approve the transaction in the wallet.',
    );
    console.log(
      `\nExpected minimum balance: ${estimate} lamports (${estimate / LAMPORTS_PER_SOL} SOL).`,
    );
    console.log(
      'The app checks live rent, the signature fee and the connected wallet balance before building.',
    );
    return;
  }

  const curve = await curveParameters();
  const config = Keypair.generate();
  const client = new DynamicBondingCurveClient(connection, 'confirmed');

  const transaction = await client.partner.createConfig2({
    ...curve,
    config: config.publicKey,
    feeClaimer,
    leftoverReceiver,
    quoteMint: new PublicKey(DBC_QUOTE_MINT),
    payer: payer.publicKey,
  });
  transaction.feePayer = payer.publicKey;

  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
  transaction.recentBlockhash = blockhash;

  printParameters({
    payer: payer.publicKey.toBase58(),
    feeClaimer: feeClaimer.toBase58(),
    leftoverReceiver: leftoverReceiver.toBase58(),
    config: config.publicKey.toBase58(),
  });
  console.log(`\nCluster: ${cluster} (genesis ${genesis})`);
  console.log(`DBC program: ${DBC_PROGRAM_ID}`);

  const message = transaction.compileMessage();
  const feeResult = await connection.getFeeForMessage(message, 'confirmed');
  const feeLamports = feeResult.value ?? 0;
  const rentLamports = await connection.getMinimumBalanceForRentExemption(
    DBC_POOL_CONFIG_ACCOUNT_SIZE,
  );
  const balanceLamports = await connection.getBalance(payer.publicKey, 'confirmed');
  const required = printCosts({ feeLamports, rentLamports, balanceLamports });

  if (balanceLamports < required) {
    const shortfall = `The payer is underfunded by ${required - balanceLamports} lamports ` +
      '(rent + fee + safety buffer). Fund it from the Devnet faucet before sending.';
    if (shouldSend) fail(`${shortfall} No transaction was sent.`);
    console.log(`\nWARNING: ${shortfall}`);
  }

  if (!shouldSend) {
    console.log('\nDRY RUN. No transaction was sent.');
    console.log('Review the addresses and parameters, then re-run with:');
    console.log('  npm run dbc:config -- --send --yes');
    return;
  }

  if (!confirmed) {
    fail(
      'Refusing to send without --yes. Review the printed parameters first, then run ' +
        '`npm run dbc:config -- --send --yes`.',
    );
  }

  transaction.partialSign(payer, config);
  const signature = await connection.sendRawTransaction(transaction.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  const confirmation = await connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    'confirmed',
  );
  if (confirmation.value.err) {
    fail(`Transaction landed with an error: ${JSON.stringify(confirmation.value.err)}`);
  }

  console.log(`\nConfig created.`);
  console.log(`  Signature: ${signature}`);
  console.log(
    `  Explorer:  https://explorer.solana.com/tx/${signature}?cluster=devnet`,
  );
  console.log(`  Config:    ${config.publicKey.toBase58()}`);
  console.log(
    `  Explorer:  https://explorer.solana.com/address/${config.publicKey.toBase58()}?cluster=devnet`,
  );

  const raw = await client.state.getPoolConfig(config.publicKey);
  if (!raw) fail('The transaction confirmed but the PoolConfig account could not be decoded.');

  const snapshot = normaliseDbcConfig(config.publicKey.toBase58(), raw);
  console.log('\nOn-chain verification:');
  assertSnapshot(snapshot);

  const policy = evaluateDbcPolicy({
    cluster: 'devnet',
    configAddress: config.publicKey.toBase58(),
    snapshot,
    quoteMint: DBC_QUOTE_MINT,
    minCreatorTradingFeePercentage: 50,
  });
  console.log(`  MOSPHER policy:        ${policy.ok ? 'PASS' : 'FAIL'}`);
  for (const blocker of policy.blockers) console.log(`  BLOCKER  ${blocker}`);
  for (const warning of policy.warnings) console.log(`  WARNING  ${warning}`);
  if (!policy.ok) fail('The PoolConfig exists but does not pass MOSPHER policy.');

  console.log('\nNext steps (do not turn on creation yet):');
  console.log(`  1. Add to .env.local: SOLANA_DBC_CONFIG_ADDRESS=${config.publicKey.toBase58()}`);
  console.log('  2. Keep SOLANA_DBC_ENABLE_CREATE=false and SOLANA_DBC_VERIFIED=false.');
  console.log('  3. Run: npm run dbc:verify');
  console.log('  4. For an approved smoke test only, set SOLANA_DBC_ENABLE_CREATE=true (verification stays false); launch and claim with a funded Devnet wallet.');
  console.log('  5. On success keep creation on and set SOLANA_DBC_VERIFIED=true; on failure set both back to false.');
};

main().catch((error) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
