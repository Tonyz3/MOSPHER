'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { encodeBase58 } from '@/lib/solana/base58';
import type { SolanaCluster } from '@/lib/solana/types';

/**
 * Injected-wallet connection.
 *
 * This intentionally supports the wallets that inject a provider object into
 * the page (Phantom, Solflare, Backpack and compatible Wallet Standard
 * wallets). It does not claim WalletConnect or mobile-app support; those need a
 * different transport and are documented as a limitation.
 */

type InjectedPublicKey = { toBase58(): string } | string;

type InjectedProvider = {
  publicKey?: InjectedPublicKey | null;
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  connect(options?: { onlyIfTrusted?: boolean }): Promise<unknown>;
  disconnect?(): Promise<void>;
  signMessage?(
    message: Uint8Array,
    display?: string,
  ): Promise<{ signature?: Uint8Array } | Uint8Array>;
  signAndSendTransaction?(
    transaction: unknown,
    options?: { skipPreflight?: boolean; preflightCommitment?: string },
  ): Promise<{ signature?: Uint8Array | string } | Uint8Array | string>;
};

declare global {
  interface Window {
    solana?: InjectedProvider;
    phantom?: { solana?: InjectedProvider };
    solflare?: InjectedProvider;
    backpack?: InjectedProvider;
  }
}

export type WalletOption = {
  id: string;
  name: string;
  provider: InjectedProvider;
};

type ConnectedWallet = {
  id: string;
  name: string;
  address: string;
};

type WalletContextValue = {
  wallets: WalletOption[];
  connected: ConnectedWallet | null;
  connectingId: string | null;
  error: string | null;
  connect(id: string): Promise<ConnectedWallet>;
  disconnect(): Promise<void>;
  signMessage(message: string): Promise<string>;
  sendTransaction(base64: string): Promise<string>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

const STORAGE_KEY = 'mospher.wallet';

const toAddress = (value: unknown): string | null => {
  if (typeof value === 'string' && value.length >= 32) return value;
  if (value && typeof value === 'object' && 'toBase58' in value) {
    try {
      return (value as { toBase58(): string }).toBase58();
    } catch {
      return null;
    }
  }
  return null;
};

const detectWallets = (): WalletOption[] => {
  const candidates: { id: string; name: string; provider?: InjectedProvider }[] = [
    {
      id: 'phantom',
      name: 'Phantom',
      provider:
        window.phantom?.solana ?? (window.solana?.isPhantom ? window.solana : undefined),
    },
    { id: 'solflare', name: 'Solflare', provider: window.solflare },
    { id: 'backpack', name: 'Backpack', provider: window.backpack },
    {
      id: 'injected',
      name: 'Browser wallet',
      provider: window.solana?.isPhantom ? undefined : window.solana,
    },
  ];

  const seen = new Set<InjectedProvider>();
  return candidates.flatMap((candidate) => {
    if (!candidate.provider || seen.has(candidate.provider)) return [];
    seen.add(candidate.provider);
    return [{ id: candidate.id, name: candidate.name, provider: candidate.provider }];
  });
};

const readSignature = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (value instanceof Uint8Array) return encodeBase58(value);
  if (value && typeof value === 'object' && 'signature' in value) {
    return readSignature((value as { signature: unknown }).signature);
  }
  return null;
};

const base64ToBytes = (value: string) =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

const friendlyError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  if (/reject|denied|cancel/i.test(message)) return 'The wallet request was cancelled.';
  if (/not installed|not found|undefined/i.test(message)) {
    return 'That wallet is not available in this browser.';
  }
  return message || 'The wallet request failed.';
};

export function SolanaWalletProvider({
  children,
  cluster,
}: {
  children: ReactNode;
  cluster: SolanaCluster;
}) {
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  const [connected, setConnected] = useState<ConnectedWallet | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const detected = detectWallets();
    setWallets(detected);

    // Silent reconnect only. `onlyIfTrusted` never opens an approval popup.
    const savedId = window.localStorage.getItem(STORAGE_KEY);
    const saved = detected.find((wallet) => wallet.id === savedId);
    if (!saved) return;
    saved.provider
      .connect({ onlyIfTrusted: true })
      .then((response) => {
        const address =
          toAddress((response as { publicKey?: unknown } | undefined)?.publicKey) ??
          toAddress(saved.provider.publicKey);
        if (address) {
          setConnected({ id: saved.id, name: saved.name, address });
        }
      })
      .catch(() => {
        // Silent reconnect is best-effort; the user can connect manually.
      });
  }, []);

  const connect = useCallback(
    async (id: string) => {
      const option = wallets.find((wallet) => wallet.id === id);
      if (!option) throw new Error('That wallet is not available.');
      setConnectingId(id);
      setError(null);
      try {
        const response = await option.provider.connect();
        const address =
          toAddress((response as { publicKey?: unknown } | undefined)?.publicKey) ??
          toAddress(option.provider.publicKey);
        if (!address) throw new Error('The wallet did not return a public key.');
        const next = { id: option.id, name: option.name, address };
        setConnected(next);
        window.localStorage.setItem(STORAGE_KEY, option.id);
        return next;
      } catch (caught) {
        const message = friendlyError(caught);
        setError(message);
        throw new Error(message);
      } finally {
        setConnectingId(null);
      }
    },
    [wallets],
  );

  const disconnect = useCallback(async () => {
    const option = wallets.find((wallet) => wallet.id === connected?.id);
    try {
      await option?.provider.disconnect?.();
    } catch {
      // Clear local state regardless; the wallet may already be disconnected.
    }
    setConnected(null);
    setError(null);
    window.localStorage.removeItem(STORAGE_KEY);
  }, [connected?.id, wallets]);

  const signMessage = useCallback(
    async (message: string) => {
      if (!connected) throw new Error('Connect a wallet first.');
      const option = wallets.find((wallet) => wallet.id === connected.id);
      if (!option?.provider.signMessage) {
        throw new Error(`${connected.name} does not expose message signing to this page.`);
      }
      try {
        const result = await option.provider.signMessage(
          new TextEncoder().encode(message),
          'utf8',
        );
        const signature = readSignature(result);
        if (!signature) throw new Error('The wallet did not return a signature.');
        return signature;
      } catch (caught) {
        const friendly = friendlyError(caught);
        setError(friendly);
        throw new Error(friendly);
      }
    },
    [connected, wallets],
  );

  const sendTransaction = useCallback(
    async (base64: string) => {
      if (!connected) throw new Error('Connect a wallet first.');
      const option = wallets.find((wallet) => wallet.id === connected.id);
      if (!option?.provider.signAndSendTransaction) {
        throw new Error(`${connected.name} cannot send transactions from this page.`);
      }
      try {
        const { Transaction } = await import('@solana/web3.js');
        const transaction = Transaction.from(base64ToBytes(base64));
        const result = await option.provider.signAndSendTransaction(transaction, {
          preflightCommitment: 'confirmed',
        });
        const signature = readSignature(result);
        if (!signature) throw new Error('The wallet did not return a transaction signature.');
        return signature;
      } catch (caught) {
        const friendly = friendlyError(caught);
        setError(friendly);
        throw new Error(friendly);
      }
    },
    [connected, wallets],
  );

  const value = useMemo<WalletContextValue>(
    () => ({
      wallets,
      connected,
      connectingId,
      error,
      connect,
      disconnect,
      signMessage,
      sendTransaction,
    }),
    [wallets, connected, connectingId, error, connect, disconnect, signMessage, sendTransaction],
  );

  return (
    <WalletContext.Provider value={value}>
      <div data-wallet-cluster={cluster} className="contents">
        {children}
      </div>
    </WalletContext.Provider>
  );
}

export const useSolanaWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useSolanaWallet must be used inside SolanaWalletProvider.');
  }
  return context;
};
