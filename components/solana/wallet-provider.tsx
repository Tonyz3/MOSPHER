'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { encodeBase58 } from '@/lib/solana/base58';
import type { SolanaCluster } from '@/lib/solana/types';
import {
  clusterFromWalletChain,
  describeWalletError,
  isWalletAddress,
} from '@/lib/solana/wallet-utils';

/**
 * Solana wallet connection.
 *
 * Two transports are supported, in this order:
 *
 * 1. Injected providers (Phantom, Solflare, Backpack) for the best signing
 *    compatibility.
 * 2. The Solana Wallet Standard for any other installed wallet that exposes
 *    `standard:connect` plus signing features.
 *
 * Every wallet approval happens inside the wallet. MOSPHER never asks for a
 * seed phrase or private key, never receives one, and only ever sees a public
 * address and signatures.
 *
 * WalletConnect/Reown is intentionally not used: the project already ships
 * `@solana/web3.js` v1 and the injected + Wallet Standard transports, while
 * AppKit would add a second connection stack, a project id, relay traffic and a
 * React 19 peer-dependency surface. Mobile browsers are supported through the
 * wallet's own universal browse link (see `WalletConnect`).
 */

type InjectedPublicKey = { toBase58(): string } | string;

type InjectedProvider = {
  publicKey?: InjectedPublicKey | null;
  chain?: string;
  network?: string;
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
    options?: { preflightCommitment?: string },
  ): Promise<{ signature?: Uint8Array } | Uint8Array | string>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  off?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
};

type StandardAccount = {
  address: string;
  publicKey: Uint8Array;
  chains?: string[];
};

type StandardWallet = {
  name: string;
  icon?: string;
  chains?: string[];
  accounts?: StandardAccount[];
  features: Record<string, unknown>;
};

type StandardConnectFeature = {
  connect(input?: { silent?: boolean }): Promise<{ accounts: StandardAccount[] }>;
};
type StandardDisconnectFeature = { disconnect(): Promise<void> };
type StandardEventsFeature = {
  on(
    event: 'change',
    handler: (properties: { accounts?: StandardAccount[]; chains?: string[] }) => void,
  ): () => void;
};
type StandardSignMessageFeature = {
  signMessage(input: {
    account: StandardAccount;
    message: Uint8Array;
  }): Promise<{ signature: Uint8Array }[]>;
};
type StandardSignAndSendFeature = {
  signAndSendTransaction(input: {
    account: StandardAccount;
    transaction: Uint8Array;
    chain?: string;
    options?: { preflightCommitment?: string };
  }): Promise<{ signature: Uint8Array }[]>;
};

export type ConnectedWallet = {
  id: string;
  name: string;
  address: string;
  network: SolanaCluster | null;
};

export type WalletOption = {
  id: string;
  name: string;
  kind: 'injected' | 'standard';
  icon?: string;
  canSignMessage: boolean;
  canSendTransaction: boolean;
};

type Adapter = {
  option: WalletOption;
  connect(options?: { onlyIfTrusted?: boolean }): Promise<ConnectedWallet>;
  disconnect(): Promise<void>;
  signMessage?(message: Uint8Array): Promise<string>;
  signAndSendTransaction?(base64: string): Promise<string>;
  watch?(handlers: {
    onAccount(address: string | null): void;
    onDisconnect(): void;
  }): () => void;
};

type WalletContextValue = {
  /** The cluster MOSPHER is configured for. Never a secret. */
  cluster: SolanaCluster;
  wallets: WalletOption[];
  connected: ConnectedWallet | null;
  connectingId: string | null;
  error: string | null;
  network: SolanaCluster | null;
  networkMismatch: boolean;
  accountChanged: boolean;
  clearAccountChanged(): void;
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

const readSignature = (value: unknown): string | null => {
  if (typeof value === 'string' && value.length > 0) return value;
  if (value instanceof Uint8Array) return encodeBase58(value);
  if (value && typeof value === 'object' && 'signature' in value) {
    return readSignature((value as { signature: unknown }).signature);
  }
  return null;
};

const base64ToBytes = (value: string) =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

const chainForCluster = (cluster: SolanaCluster): string =>
  `solana:${cluster === 'mainnet-beta' ? 'mainnet' : cluster}`;

const networkOf = (...values: unknown[]): SolanaCluster | null => {
  for (const value of values) {
    const cluster = clusterFromWalletChain(value);
    if (cluster) return cluster;
  }
  return null;
};

const pickAccount = (
  accounts: StandardAccount[] | undefined,
  chain: string | undefined,
): StandardAccount | null => {
  if (!accounts || accounts.length === 0) return null;
  if (chain) {
    const exact = accounts.find((account) => account.chains?.includes(chain));
    if (exact) return exact;
  }
  return accounts[0];
};

const injectedAdapter = (
  id: string,
  name: string,
  provider: InjectedProvider,
): Adapter => ({
  option: {
    id,
    name,
    kind: 'injected',
    canSignMessage: Boolean(provider.signMessage),
    canSendTransaction: Boolean(provider.signAndSendTransaction),
  },
  async connect(options) {
    const response = await provider.connect(
      options?.onlyIfTrusted ? { onlyIfTrusted: true } : undefined,
    );
    const address =
      toAddress((response as { publicKey?: unknown } | undefined)?.publicKey) ??
      toAddress(provider.publicKey);
    if (!isWalletAddress(address)) {
      throw new Error('The wallet did not return a valid Solana address.');
    }
    return {
      id,
      name,
      address,
      network: networkOf(provider.chain, provider.network),
    };
  },
  async disconnect() {
    await provider.disconnect?.();
  },
  ...(provider.signMessage
    ? {
        async signMessage(message: Uint8Array) {
          const result = await provider.signMessage!(message, 'utf8');
          const signature = readSignature(result);
          if (!signature) throw new Error('The wallet did not return a signature.');
          return signature;
        },
      }
    : {}),
  ...(provider.signAndSendTransaction
    ? {
        async signAndSendTransaction(base64: string) {
          const { Transaction } = await import('@solana/web3.js');
          const transaction = Transaction.from(base64ToBytes(base64));
          const result = await provider.signAndSendTransaction!(transaction, {
            preflightCommitment: 'confirmed',
          });
          const signature = readSignature(result);
          if (!signature) {
            throw new Error('The wallet did not return a transaction signature.');
          }
          return signature;
        },
      }
    : {}),
  watch(handlers) {
    const onAccountChanged = (...args: unknown[]) => {
      const value = args[0];
      const next =
        toAddress(value) ??
        toAddress((value as { publicKey?: unknown } | undefined)?.publicKey);
      handlers.onAccount(next);
    };
    const onDisconnect = () => handlers.onDisconnect();
    provider.on?.('accountChanged', onAccountChanged);
    provider.on?.('disconnect', onDisconnect);
    return () => {
      const remove = provider.off ?? provider.removeListener;
      remove?.call(provider, 'accountChanged', onAccountChanged);
      remove?.call(provider, 'disconnect', onDisconnect);
    };
  },
});

const standardAdapter = (
  wallet: StandardWallet,
  cluster: SolanaCluster,
): Adapter | null => {
  const connectFeature = wallet.features['standard:connect'] as
    | StandardConnectFeature
    | undefined;
  if (!connectFeature || typeof connectFeature.connect !== 'function') return null;

  const disconnectFeature = wallet.features['standard:disconnect'] as
    | StandardDisconnectFeature
    | undefined;
  const eventsFeature = wallet.features['standard:events'] as
    | StandardEventsFeature
    | undefined;
  const signMessageFeature = wallet.features['solana:signMessage'] as
    | StandardSignMessageFeature
    | undefined;
  const signAndSendFeature = wallet.features['solana:signAndSendTransaction'] as
    | StandardSignAndSendFeature
    | undefined;

  const preferredChain = chainForCluster(cluster);
  const chains = wallet.chains ?? [];
  const chain = chains.includes(preferredChain)
    ? preferredChain
    : chains.find((entry) => entry.startsWith('solana:'));

  const id = `standard:${wallet.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  let activeAccount: StandardAccount | null =
    wallet.accounts?.find((account) => (chain ? account.chains?.includes(chain) : true)) ??
    wallet.accounts?.[0] ??
    null;

  return {
    option: {
      id,
      name: wallet.name,
      kind: 'standard',
      ...(wallet.icon ? { icon: wallet.icon } : {}),
      canSignMessage: Boolean(signMessageFeature?.signMessage),
      canSendTransaction: Boolean(signAndSendFeature?.signAndSendTransaction),
    },
    async connect(options) {
      const { accounts } = await connectFeature.connect(
        options?.onlyIfTrusted ? { silent: true } : undefined,
      );
      const account = pickAccount(accounts, chain);
      if (!account || !isWalletAddress(account.address)) {
        throw new Error('The wallet did not return a valid Solana address.');
      }
      activeAccount = account;
      return {
        id,
        name: wallet.name,
        address: account.address,
        network: networkOf(account.chains?.[0], chain),
      };
    },
    async disconnect() {
      await disconnectFeature?.disconnect();
    },
    ...(signMessageFeature?.signMessage
      ? {
          async signMessage(message: Uint8Array) {
            const account = activeAccount ?? pickAccount(wallet.accounts, chain);
            if (!account) throw new Error('Connect the wallet again.');
            const [output] = await signMessageFeature.signMessage({ account, message });
            const signature = readSignature(output?.signature);
            if (!signature) throw new Error('The wallet did not return a signature.');
            return signature;
          },
        }
      : {}),
    ...(signAndSendFeature?.signAndSendTransaction
      ? {
          async signAndSendTransaction(base64: string) {
            const account = activeAccount ?? pickAccount(wallet.accounts, chain);
            if (!account) throw new Error('Connect the wallet again.');
            const [output] = await signAndSendFeature.signAndSendTransaction({
              account,
              transaction: base64ToBytes(base64),
              ...(chain ? { chain } : {}),
              options: { preflightCommitment: 'confirmed' },
            });
            const signature = readSignature(output?.signature);
            if (!signature) {
              throw new Error('The wallet did not return a transaction signature.');
            }
            return signature;
          },
        }
      : {}),
    ...(eventsFeature?.on
      ? {
          watch(handlers: {
            onAccount(address: string | null): void;
            onDisconnect(): void;
          }) {
            return eventsFeature.on('change', ({ accounts }) => {
              const account = pickAccount(accounts, chain);
              activeAccount = account;
              handlers.onAccount(account?.address ?? null);
            });
          },
        }
      : {}),
  };
};

const injectedCandidates = (): { id: string; name: string; provider: InjectedProvider }[] => {
  const scope = window as unknown as {
    phantom?: { solana?: InjectedProvider };
    solflare?: InjectedProvider;
    backpack?: InjectedProvider;
    solana?: InjectedProvider;
  };
  const injected = scope.solana;
  const phantom = scope.phantom?.solana ?? (injected?.isPhantom ? injected : undefined);
  return [
    ...(phantom ? [{ id: 'phantom', name: 'Phantom', provider: phantom }] : []),
    ...(scope.solflare ? [{ id: 'solflare', name: 'Solflare', provider: scope.solflare }] : []),
    ...(scope.backpack ? [{ id: 'backpack', name: 'Backpack', provider: scope.backpack }] : []),
    ...(injected && !injected.isPhantom
      ? [{ id: 'injected', name: 'Browser wallet', provider: injected }]
      : []),
  ];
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
  const [accountChanged, setAccountChanged] = useState(false);
  const adapters = useRef(new Map<string, Adapter>());
  const standardWallets = useRef(new Map<string, StandardWallet>());
  const reconnectAttempted = useRef(false);

  const refresh = useCallback(() => {
    const next = new Map<string, Adapter>();
    const seenNames = new Set<string>();

    for (const candidate of injectedCandidates()) {
      const adapter = injectedAdapter(candidate.id, candidate.name, candidate.provider);
      next.set(adapter.option.id, adapter);
      seenNames.add(candidate.name.toLowerCase());
    }

    for (const wallet of standardWallets.current.values()) {
      if (seenNames.has(wallet.name.toLowerCase())) continue;
      const adapter = standardAdapter(wallet, cluster);
      if (!adapter) continue;
      next.set(adapter.option.id, adapter);
      seenNames.add(wallet.name.toLowerCase());
    }

    adapters.current = next;
    setWallets([...next.values()].map((adapter) => adapter.option));
  }, [cluster]);

  useEffect(() => {
    const register = (wallet: StandardWallet) => {
      if (!wallet || typeof wallet.name !== 'string' || !wallet.features) return;
      const key = `${wallet.name}:${wallet.icon ?? ''}`;
      standardWallets.current.set(key, wallet);
      refresh();
    };

    const onRegister = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (typeof detail === 'function') {
        detail({ register });
      } else if (detail && typeof detail.register === 'function') {
        detail.register({ register });
      }
    };

    window.addEventListener('wallet-standard:register-wallet', onRegister as EventListener);
    window.dispatchEvent(
      new CustomEvent('wallet-standard:app-ready', { detail: { register } }),
    );

    const registry = (
      navigator as unknown as {
        wallets?: {
          get?: () => StandardWallet[];
          on?: (
            event: string,
            handler: (...wallets: StandardWallet[]) => void,
          ) => () => void;
        };
      }
    ).wallets;

    const pull = () => {
      if (!registry) return;
      const list = typeof registry.get === 'function' ? registry.get() : [];
      for (const wallet of list) register(wallet);
    };

    pull();
    const off = registry?.on?.('register', (...entries) => {
      for (const wallet of entries) register(wallet);
    });

    // Some wallets finish registering just after hydration.
    const timers = [150, 500, 1200].map((delay) =>
      window.setTimeout(() => {
        pull();
        refresh();
      }, delay),
    );

    refresh();

    return () => {
      window.removeEventListener('wallet-standard:register-wallet', onRegister as EventListener);
      for (const timer of timers) window.clearTimeout(timer);
      off?.();
    };
  }, [refresh]);

  useEffect(() => {
    if (wallets.length === 0 || connected || reconnectAttempted.current) return;
    reconnectAttempted.current = true;
    const savedId = window.localStorage.getItem(STORAGE_KEY);
    if (!savedId) return;
    const adapter = adapters.current.get(savedId);
    if (!adapter) return;
    adapter
      .connect({ onlyIfTrusted: true })
      .then((wallet) => {
        setConnected(wallet);
        setAccountChanged(false);
      })
      .catch(() => {
        // Silent reconnect is best-effort; the user can connect manually.
      });
  }, [wallets, connected]);

  useEffect(() => {
    if (!connected) return;
    const adapter = adapters.current.get(connected.id);
    if (!adapter?.watch) return;
    return adapter.watch({
      onAccount(address) {
        if (!address) {
          setConnected(null);
          setAccountChanged(false);
          window.localStorage.removeItem(STORAGE_KEY);
          return;
        }
        if (address !== connected.address) {
          setConnected((previous) => (previous ? { ...previous, address } : previous));
          setAccountChanged(true);
        }
      },
      onDisconnect() {
        setConnected(null);
        setAccountChanged(false);
        window.localStorage.removeItem(STORAGE_KEY);
      },
    });
  }, [connected]);

  const connect = useCallback(
    async (id: string) => {
      const adapter = adapters.current.get(id);
      if (!adapter) throw new Error('That wallet is not available.');
      setConnectingId(id);
      setError(null);
      try {
        const wallet = await adapter.connect();
        setConnected(wallet);
        setAccountChanged(false);
        window.localStorage.setItem(STORAGE_KEY, id);
        return wallet;
      } catch (caught) {
        const message = describeWalletError(caught);
        setError(message);
        throw new Error(message);
      } finally {
        setConnectingId(null);
      }
    },
    [],
  );

  const disconnect = useCallback(async () => {
    const adapter = connected ? adapters.current.get(connected.id) : undefined;
    try {
      await adapter?.disconnect();
    } catch {
      // Clear local state regardless; the wallet may already be disconnected.
    }
    setConnected(null);
    setAccountChanged(false);
    setError(null);
    window.localStorage.removeItem(STORAGE_KEY);
  }, [connected]);

  const signMessage = useCallback(
    async (message: string) => {
      if (!connected) throw new Error('Connect a wallet first.');
      const adapter = adapters.current.get(connected.id);
      if (!adapter?.signMessage) {
        throw new Error(`${connected.name} does not expose message signing to this page.`);
      }
      try {
        return await adapter.signMessage(new TextEncoder().encode(message));
      } catch (caught) {
        const friendly = describeWalletError(caught);
        setError(friendly);
        throw new Error(friendly);
      }
    },
    [connected],
  );

  const sendTransaction = useCallback(
    async (base64: string) => {
      if (!connected) throw new Error('Connect a wallet first.');
      const adapter = adapters.current.get(connected.id);
      if (!adapter?.signAndSendTransaction) {
        throw new Error(`${connected.name} cannot send transactions from this page.`);
      }
      try {
        return await adapter.signAndSendTransaction(base64);
      } catch (caught) {
        const friendly = describeWalletError(caught);
        setError(friendly);
        throw new Error(friendly);
      }
    },
    [connected],
  );

  const network = connected?.network ?? null;
  const networkMismatch = network !== null && network !== cluster;

  const value = useMemo<WalletContextValue>(
    () => ({
      cluster,
      wallets,
      connected,
      connectingId,
      error,
      network,
      networkMismatch,
      accountChanged,
      clearAccountChanged: () => setAccountChanged(false),
      connect,
      disconnect,
      signMessage,
      sendTransaction,
    }),
    [
      cluster,
      wallets,
      connected,
      connectingId,
      error,
      network,
      networkMismatch,
      accountChanged,
      connect,
      disconnect,
      signMessage,
      sendTransaction,
    ],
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
