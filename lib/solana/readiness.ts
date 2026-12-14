import {
  expectedGenesisHash,
  solanaCluster,
  solanaRpcUrl,
  solanaTreasuryAddress,
  solanaUsdcMint,
} from '@/lib/solana/config';
import { isPublicKeyString } from '@/lib/solana/base58';
import { getAccountInfo, getGenesisHash, type RpcAccount } from '@/lib/solana/rpc';
import type { SolanaCluster } from '@/lib/solana/types';

/**
 * Read-only readiness probe for the live Solana configuration.
 *
 * This answers the question the UI cannot answer honestly on its own: can the
 * server actually settle a payment on the configured cluster right now? It
 * never signs, transfers or writes. It never returns the RPC URL (which may
 * carry a provider key), and it never invents a treasury or mint.
 */

export type MintFacts = {
  exists: boolean;
  decimals: number | null;
  program: string | null;
  isMint: boolean;
};

export const readMintFacts = (account: RpcAccount | null): MintFacts => {
  if (!account) return { exists: false, decimals: null, program: null, isMint: false };
  const data = account.data as
    | {
        program?: unknown;
        parsed?: { type?: unknown; info?: { decimals?: unknown } };
      }
    | null
    | undefined;
  const program = typeof data?.program === 'string' ? data.program : null;
  const type = data?.parsed?.type;
  const decimals = data?.parsed?.info?.decimals;
  return {
    exists: true,
    decimals: typeof decimals === 'number' ? decimals : null,
    program,
    isMint: type === 'mint',
  };
};

export type PaymentReadiness = {
  cluster: SolanaCluster;
  rpcConfigured: boolean;
  treasury: {
    configured: boolean;
    valid: boolean;
    address: string | null;
  };
  genesis: {
    reachable: boolean;
    expected: string;
    matches: boolean;
    error?: string;
  };
  usdc: {
    configured: boolean;
    mint: string;
    exists: boolean;
    decimals: number | null;
    program: string | null;
    usable: boolean;
    error?: string;
  };
  solReady: boolean;
  usdcReady: boolean;
  feeRequired: boolean;
  blockers: string[];
  checkedAt: string;
};

export const evaluateReadiness = (input: {
  cluster: SolanaCluster;
  treasuryAddress: string | null;
  usdcMint: string;
  genesisHash: string | null;
  genesisError?: string;
  usdcAccount: RpcAccount | null;
  usdcError?: string;
  feeRequired: boolean;
  checkedAt: string;
}): PaymentReadiness => {
  const expected = expectedGenesisHash(input.cluster);
  const genesisReachable = input.genesisHash !== null;
  const genesisMatches = input.genesisHash === expected;
  const treasuryValid = Boolean(
    input.treasuryAddress && isPublicKeyString(input.treasuryAddress),
  );
  const usdcConfigured = isPublicKeyString(input.usdcMint);
  const mint = readMintFacts(input.usdcAccount);
  const usdcUsable =
    usdcConfigured && mint.exists && mint.isMint && mint.decimals === 6;

  const blockers: string[] = [];
  if (!input.treasuryAddress) {
    blockers.push('SOLANA_TREASURY_ADDRESS is not set, so no payment can be accepted.');
  } else if (!treasuryValid) {
    blockers.push('SOLANA_TREASURY_ADDRESS is not a valid base58 Solana address.');
  }
  if (!genesisReachable) {
    blockers.push(
      `The configured RPC could not be reached${
        input.genesisError ? `: ${input.genesisError}` : '.'
      }`,
    );
  } else if (!genesisMatches) {
    blockers.push(
      `The configured RPC is not on ${input.cluster}; its genesis hash does not match.`,
    );
  }
  if (!usdcConfigured) {
    blockers.push('USDC is disabled because SOLANA_USDC_MINT is missing or invalid.');
  } else if (!mint.exists) {
    blockers.push('The configured USDC mint does not exist on this cluster.');
  } else if (!mint.isMint) {
    blockers.push('The configured USDC address is not a token mint.');
  } else if (mint.decimals !== 6) {
    blockers.push(
      `The configured USDC mint uses ${mint.decimals ?? 'unknown'} decimals; this build requires 6.`,
    );
  }
  if (input.usdcError) blockers.push(`USDC mint lookup failed: ${input.usdcError}`);

  const solReady = treasuryValid && genesisReachable && genesisMatches;
  const usdcReady = solReady && usdcUsable;

  return {
    cluster: input.cluster,
    rpcConfigured: Boolean(solanaRpcUrl()),
    treasury: {
      configured: Boolean(input.treasuryAddress),
      valid: treasuryValid,
      address: treasuryValid ? input.treasuryAddress : null,
    },
    genesis: {
      reachable: genesisReachable,
      expected,
      matches: genesisMatches,
      ...(input.genesisError ? { error: input.genesisError } : {}),
    },
    usdc: {
      configured: usdcConfigured,
      mint: input.usdcMint,
      exists: mint.exists,
      decimals: mint.decimals,
      program: mint.program,
      usable: usdcUsable,
      ...(input.usdcError ? { error: input.usdcError } : {}),
    },
    solReady,
    usdcReady,
    feeRequired: input.feeRequired,
    blockers,
    checkedAt: input.checkedAt,
  };
};

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Public RPCs occasionally drop a connection; one quiet retry avoids a false alarm. */
const attempt = async <T>(work: () => Promise<T>, attempts = 2): Promise<T> => {
  let last: unknown;
  for (let index = 0; index < attempts; index += 1) {
    try {
      return await work();
    } catch (error) {
      last = error;
      if (index < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }
  throw last;
};

export const checkPaymentReadiness = async (): Promise<PaymentReadiness> => {
  const cluster = solanaCluster();
  const treasuryAddress = solanaTreasuryAddress();
  const usdcMint = solanaUsdcMint();
  const feeRequired = process.env.SOLANA_PUBLICATION_FEE_REQUIRED === 'true';

  const [genesis, usdcAccount] = await Promise.all([
    attempt(() => getGenesisHash())
      .then((hash) => ({ hash, error: undefined as string | undefined }))
      .catch((error: unknown) => ({ hash: null, error: message(error) })),
    isPublicKeyString(usdcMint)
      ? attempt(() => getAccountInfo(usdcMint))
          .then((account) => ({ account, error: undefined as string | undefined }))
          .catch((error: unknown) => ({ account: null, error: message(error) }))
      : Promise.resolve({ account: null, error: undefined as string | undefined }),
  ]);

  return evaluateReadiness({
    cluster,
    treasuryAddress,
    usdcMint,
    genesisHash: genesis.hash,
    ...(genesis.error ? { genesisError: genesis.error } : {}),
    usdcAccount: usdcAccount.account,
    ...(usdcAccount.error ? { usdcError: usdcAccount.error } : {}),
    feeRequired,
    checkedAt: new Date().toISOString(),
  });
};
