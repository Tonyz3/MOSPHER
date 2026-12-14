import { isPublicKeyString } from '@/lib/solana/base58';
import type { SolanaCluster } from '@/lib/solana/types';

/**
 * Pure wallet helpers shared by the client provider and the UI.
 *
 * Nothing here touches `window`, a wallet provider or a secret. Keeping the
 * formatting, chain mapping and error translation pure means they can be unit
 * tested without a browser or a real wallet.
 */

export const shortenAddress = (address: string, leading = 4, trailing = 4): string => {
  if (address.length <= leading + trailing + 1) return address;
  return `${address.slice(0, leading)}…${address.slice(-trailing)}`;
};

export const shortenSignature = (signature: string, leading = 8, trailing = 8): string =>
  shortenAddress(signature, leading, trailing);

export const clusterLabel = (cluster: SolanaCluster): string => {
  if (cluster === 'mainnet-beta') return 'Mainnet';
  if (cluster === 'testnet') return 'Testnet';
  return 'Devnet';
};

/**
 * Wallet Standard chains look like `solana:devnet`, `solana:testnet` and
 * `solana:mainnet`. Injected wallets are less consistent and may expose
 * `devnet`, `mainnet-beta` or nothing at all.
 */
export const clusterFromWalletChain = (chain: unknown): SolanaCluster | null => {
  if (typeof chain !== 'string') return null;
  const value = chain.trim().toLowerCase();
  if (value === 'solana:mainnet' || value === 'mainnet' || value === 'mainnet-beta') {
    return 'mainnet-beta';
  }
  if (value === 'solana:testnet' || value === 'testnet') return 'testnet';
  if (value === 'solana:devnet' || value === 'devnet') return 'devnet';
  return null;
};

export const walletNetworkMatches = (
  chain: unknown,
  cluster: SolanaCluster,
): boolean | null => {
  const network = clusterFromWalletChain(chain);
  if (!network) return null;
  return network === cluster;
};

export const explorerAddressUrl = (address: string, cluster: SolanaCluster): string => {
  const suffix = cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`;
  return `https://explorer.solana.com/address/${address}${suffix}`;
};

export const explorerTransactionUrl = (signature: string, cluster: SolanaCluster): string => {
  const suffix = cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
};

export const isMobileUserAgent = (userAgent: string): boolean =>
  /android|iphone|ipad|ipod|mobile|samsungbrowser/i.test(userAgent);

export type KnownWalletId = 'phantom' | 'solflare' | 'backpack';

export const walletInstallUrl = (id: string): string | null => {
  if (id === 'phantom') return 'https://phantom.app/download';
  if (id === 'solflare') return 'https://solflare.com/download';
  if (id === 'backpack') return 'https://backpack.app/download';
  return null;
};

/**
 * Universal browse links let a mobile browser open the current MOSPHER page
 * inside the wallet's in-app browser, where the provider is injected. This is a
 * hand-off, not a WalletConnect session: the wallet still shows its own approval
 * sheet and MOSPHER never sees a key.
 */
export const walletBrowseDeepLink = (id: string, pageUrl: string): string | null => {
  const target = encodeURIComponent(pageUrl);
  if (id === 'phantom') return `https://phantom.app/ul/browse/${target}`;
  if (id === 'solflare') return `https://solflare.com/ul/v1/browse/${target}`;
  if (id === 'backpack') return `https://backpack.app/ul/browse/${target}`;
  return null;
};

const REJECTION = /reject|denied|cancel|4001|user refused/i;
const NOT_INSTALLED = /not installed|not found|undefined|no provider|not available/i;
const LOCKED = /locked|unlock/i;
const INSUFFICIENT = /insufficient|0x1|not enough/i;
const UNSUPPORTED = /unsupported|does not (expose|support)|cannot (sign|send)/i;

export const describeWalletError = (error: unknown): string => {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : '';

  if (REJECTION.test(raw)) return 'The wallet request was cancelled. Nothing was sent.';
  if (NOT_INSTALLED.test(raw)) return 'That wallet is not available in this browser.';
  if (LOCKED.test(raw)) return 'Unlock the wallet, then try again.';
  if (INSUFFICIENT.test(raw)) {
    return 'The wallet does not hold enough SOL or USDC for this payment and its network fee.';
  }
  if (UNSUPPORTED.test(raw)) {
    return 'That wallet does not support this action. Try Phantom, Solflare or Backpack.';
  }
  return raw.trim() || 'The wallet request failed. Nothing was sent.';
};

/** Validate a wallet-reported address without trusting the wallet UI. */
export const isWalletAddress = (value: unknown): value is string =>
  typeof value === 'string' && isPublicKeyString(value);

export const addressExplorerLabel = (address: string, cluster: SolanaCluster): string =>
  `${shortenAddress(address)} on ${clusterLabel(cluster)}`;
