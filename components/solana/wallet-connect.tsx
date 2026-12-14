'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, ChevronRight, Wallet } from 'lucide-react';
import { CopyButton } from '@/components/solana/copy-button';
import { useSolanaWallet } from '@/components/solana/wallet-provider';
import type { SolanaCluster } from '@/lib/solana/types';
import {
  clusterLabel,
  isMobileUserAgent,
  shortenAddress,
  walletBrowseDeepLink,
  walletInstallUrl,
} from '@/lib/solana/wallet-utils';

const MOBILE_WALLETS = [
  { id: 'phantom', name: 'Phantom' },
  { id: 'solflare', name: 'Solflare' },
  { id: 'backpack', name: 'Backpack' },
];

/**
 * Shared connect/disconnect surface.
 *
 * The parent owns what happens after connection (linking, paying). This
 * component only handles discovery, connection, account changes, network
 * warnings and the mobile hand-off into a wallet's in-app browser.
 */
export function WalletConnect({
  cluster,
  expectedAddress = null,
  compact = false,
}: {
  cluster: SolanaCluster;
  expectedAddress?: string | null;
  compact?: boolean;
}) {
  const {
    wallets,
    connected,
    connectingId,
    connect,
    disconnect,
    error,
    network,
    networkMismatch,
    accountChanged,
    clearAccountChanged,
  } = useSolanaWallet();
  const [mobile, setMobile] = useState(false);
  const [pageUrl, setPageUrl] = useState('');

  useEffect(() => {
    setMobile(isMobileUserAgent(navigator.userAgent));
    setPageUrl(window.location.href);
  }, []);

  const mismatch = Boolean(
    connected && expectedAddress && connected.address !== expectedAddress,
  );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          <Wallet size={11} /> Wallet
        </span>
        <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
          {connected && network ? clusterLabel(network) : clusterLabel(cluster)}
        </span>
      </div>

      {!connected && wallets.length === 0 && (
        <div className="border border-line bg-panel/30 p-3">
          <p className="flex items-center gap-1.5 text-[11px] text-paper">
            <AlertTriangle size={12} className="text-signal" /> No Solana wallet detected
          </p>
          {mobile ? (
            <>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                Open this page inside a wallet to connect. The wallet keeps the key; MOSPHER never
                sees it.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MOBILE_WALLETS.map((wallet) => {
                  const href = pageUrl
                    ? walletBrowseDeepLink(wallet.id, pageUrl)
                    : null;
                  if (!href) return null;
                  return (
                    <a
                      key={wallet.id}
                      href={href}
                      className="btn btn-outline h-8 px-3 text-[10px]"
                      rel="noreferrer noopener"
                    >
                      Open {wallet.name} <ChevronRight size={11} />
                    </a>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                Install a browser wallet, then reload. Wallet Standard wallets are detected
                automatically.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {MOBILE_WALLETS.map((wallet) => {
                  const href = walletInstallUrl(wallet.id);
                  if (!href) return null;
                  return (
                    <a
                      key={wallet.id}
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="btn btn-outline h-8 px-3 text-[10px]"
                    >
                      Get {wallet.name} <ChevronRight size={11} />
                    </a>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {!connected && wallets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {wallets.map((wallet) => (
            <button
              key={wallet.id}
              type="button"
              onClick={() => connect(wallet.id).catch(() => undefined)}
              disabled={connectingId !== null}
              title={
                wallet.canSendTransaction
                  ? `Connect ${wallet.name}`
                  : `${wallet.name} cannot sign transactions here`
              }
              className="btn btn-outline h-8 px-3 text-[10px] disabled:opacity-50"
            >
              {connectingId === wallet.id ? 'Connecting…' : `Connect ${wallet.name}`}
            </button>
          ))}
        </div>
      )}

      {connected && (
        <div className="border border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                Connected · {connected.name}
              </p>
              <p className="mt-1 font-mono text-[10.5px] text-paper">
                {shortenAddress(connected.address)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <CopyButton value={connected.address} label="Copy address" />
              <button
                type="button"
                onClick={() => disconnect()}
                className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper"
              >
                Disconnect
              </button>
            </div>
          </div>
          {!compact && (
            <p className="mt-1.5 break-all font-mono text-[8.5px] text-faint">
              {connected.address}
            </p>
          )}
        </div>
      )}

      {accountChanged && connected && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-l-2 border-signal/60 bg-signal/5 px-2.5 py-2 text-[10px] leading-relaxed text-signal">
          This wallet changed account to {shortenAddress(connected.address)}. Re-link or reconnect
          if that was not intended.
          <button
            type="button"
            onClick={clearAccountChanged}
            className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper"
          >
            Dismiss
          </button>
        </p>
      )}

      {networkMismatch && (
        <p className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10px] leading-relaxed text-down">
          The wallet is reporting {network ? clusterLabel(network) : 'another network'}, but MOSPHER
          is configured for {clusterLabel(cluster)}. Switch the wallet network before paying.
        </p>
      )}

      {mismatch && (
        <p className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10px] leading-relaxed text-down">
          The connected wallet does not match the verified payer{' '}
          {shortenAddress(expectedAddress ?? '')}. Reconnect that wallet or re-link this one.
        </p>
      )}

      {error && (
        <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-2.5 py-2 text-[10px] leading-relaxed text-down">
          {error}
        </p>
      )}
    </div>
  );
}
