import { PublishingError } from '@/lib/publishing/errors';
import { solanaRpcUrl } from '@/lib/solana/config';

/**
 * Small JSON-RPC client.
 *
 * Deliberately not a full SDK on the server: verification needs a handful of
 * read methods, and keeping them explicit makes every trust boundary visible.
 * Transaction construction still uses @solana/web3.js in transaction.ts.
 */

type RpcErrorShape = { code?: number; message?: string; data?: unknown };

export interface RpcAccount {
  lamports: number;
  owner: string;
  executable: boolean;
  rentEpoch?: number;
  data: unknown;
}

interface RpcResponse<T> {
  jsonrpc: string;
  id: number | string;
  result?: T;
  error?: RpcErrorShape;
}

export interface RpcContext<T> {
  context: { slot: number };
  value: T;
}

const RPC_TIMEOUT_MS = 12_000;

export class SolanaRpcError extends Error {
  readonly code: number | undefined;
  constructor(message: string, code?: number) {
    super(message);
    this.name = 'SolanaRpcError';
    this.code = code;
  }
}

export const rpcRequest = async <T>(
  method: string,
  params: unknown[],
  endpoint = solanaRpcUrl(),
): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RPC_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 'mospher', method, params }),
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new PublishingError(
        'UPSTREAM',
        `The Solana RPC returned HTTP ${response.status}. Nothing was verified or written.`,
      );
    }

    const payload = (await response.json()) as RpcResponse<T>;
    if (payload.error) {
      throw new SolanaRpcError(
        payload.error.message ?? 'Solana RPC request failed.',
        payload.error.code,
      );
    }
    if (payload.result === undefined) {
      throw new PublishingError('UPSTREAM', 'The Solana RPC returned no result.');
    }
    return payload.result;
  } catch (error) {
    if (error instanceof PublishingError) throw error;
    if (error instanceof SolanaRpcError) {
      throw new PublishingError(
        'UPSTREAM',
        `Solana RPC error: ${error.message}`,
      );
    }
    if ((error as Error).name === 'AbortError') {
      throw new PublishingError(
        'UPSTREAM',
        'The Solana RPC did not respond in time. Nothing was verified or written.',
      );
    }
    throw new PublishingError(
      'UPSTREAM',
      'Could not reach the Solana RPC. Nothing was verified or written.',
    );
  } finally {
    clearTimeout(timer);
  }
};

/** Used to prove that a custom RPC URL belongs to the configured cluster. */
export const getGenesisHash = async (): Promise<string> =>
  rpcRequest<string>('getGenesisHash', []);

export const getAccountInfo = async (
  address: string,
  encoding: 'jsonParsed' | 'base64' = 'jsonParsed',
): Promise<RpcAccount | null> => {
  const result = await rpcRequest<RpcContext<RpcAccount | null>>('getAccountInfo', [
    address,
    { encoding, commitment: 'confirmed' },
  ]);
  return result.value;
};

export interface ParsedTransactionMeta {
  err: unknown;
  fee: number;
  preBalances: number[];
  postBalances: number[];
  preTokenBalances?: {
    accountIndex: number;
    mint: string;
    owner?: string;
    uiTokenAmount: { amount: string; decimals: number; uiAmountString?: string };
  }[];
  postTokenBalances?: {
    accountIndex: number;
    mint: string;
    owner?: string;
    uiTokenAmount: { amount: string; decimals: number; uiAmountString?: string };
  }[];
  logMessages?: string[];
}

export interface ParsedTransactionInstruction {
  program?: string;
  programId?: string;
  parsed?: unknown;
  data?: string;
  accounts?: string[];
}

export interface ParsedTransaction {
  blockTime: number | null;
  slot: number;
  meta: ParsedTransactionMeta | null;
  transaction: {
    signatures: string[];
    message: {
      accountKeys: { pubkey: string; signer: boolean; writable: boolean }[];
      instructions: ParsedTransactionInstruction[];
    };
  };
}

export const getParsedTransaction = async (
  signature: string,
): Promise<ParsedTransaction | null> =>
  rpcRequest<ParsedTransaction | null>('getTransaction', [
    signature,
    {
      encoding: 'jsonParsed',
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    },
  ]);

/** Confirmation can lag submission; retry briefly without claiming success early. */
export const waitForParsedTransaction = async (
  signature: string,
  attempts = 4,
): Promise<ParsedTransaction | null> => {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const transaction = await getParsedTransaction(signature);
    if (transaction) return transaction;
    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
  return null;
};
