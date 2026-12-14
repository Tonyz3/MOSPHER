'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CircleDollarSign, Landmark, Settings, ShieldCheck, Wallet, X } from 'lucide-react';
import { WalletConnect } from '@/components/solana/wallet-connect';
import { useSolanaWallet } from '@/components/solana/wallet-provider';
import { clusterLabel, shortenAddress } from '@/lib/solana/wallet-utils';

/**
 * Visible wallet entry point.
 *
 * The public header, the mobile menu and the Studio header all render this.
 * It is only an action: reading MOSPHER never requires a wallet. The popover
 * reuses the shared `WalletConnect` surface, so discovery, errors, account
 * changes and the mobile hand-off stay in one place.
 */
export function WalletMenu({
  full = false,
  compact = false,
}: {
  full?: boolean;
  compact?: boolean;
}) {
  const { connected, network, networkMismatch, cluster } = useSolanaWallet();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const statusDot = networkMismatch ? 'bg-down' : connected ? 'bg-up' : 'bg-faint';

  return (
    <div className={`relative ${full ? 'w-full' : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center justify-center gap-2 border border-line text-[11px] text-paper-dim transition-colors hover:border-line-strong hover:text-paper ${
          full ? 'h-11 w-full' : 'h-9 px-3'
        } ${compact ? 'px-2.5' : ''}`}
      >
        <Wallet size={13} strokeWidth={1.75} aria-hidden="true" />
        {connected ? (
          <>
            <span className="font-mono text-[10px] tracking-[0.04em]">
              {shortenAddress(connected.address)}
            </span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${statusDot}`}
              aria-label={`${network ? clusterLabel(network) : clusterLabel(cluster)} network`}
            />
          </>
        ) : (
          <span>Connect wallet</span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close wallet menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[85] bg-ink/60 sm:hidden"
          />
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Wallet"
            className="fixed inset-x-2 bottom-2 z-[90] max-h-[85vh] overflow-y-auto border border-line bg-ink p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[370px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                  Solana wallet
                </p>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  {clusterLabel(cluster)} · Injected + Wallet Standard
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close wallet menu"
                className="flex h-7 w-7 shrink-0 items-center justify-center border border-line text-faint hover:text-paper"
              >
                <X size={13} />
              </button>
            </div>

            <div className="mt-3">
              <WalletConnect cluster={cluster} compact />
            </div>

            {connected && (
              <div className="mt-3 grid gap-1 border-t border-line pt-3">
                <Link
                  href="/studio/payments"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xs px-2 py-2 text-[11.5px] text-muted transition-colors hover:bg-panel/60 hover:text-paper"
                >
                  <CircleDollarSign size={13} className="text-signal" /> Creator payments
                </Link>
                <Link
                  href="/studio/payouts"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xs px-2 py-2 text-[11.5px] text-muted transition-colors hover:bg-panel/60 hover:text-paper"
                >
                  <Landmark size={13} className="text-signal" /> Payout wallet
                </Link>
                <Link
                  href="/studio/profile"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-xs px-2 py-2 text-[11.5px] text-muted transition-colors hover:bg-panel/60 hover:text-paper"
                >
                  <Settings size={13} className="text-signal" /> Wallet &amp; profile
                </Link>
              </div>
            )}

            <p className="mt-3 flex items-start gap-1.5 border-t border-line pt-3 text-[9.5px] leading-relaxed text-faint">
              <ShieldCheck size={11} className="mt-0.5 shrink-0 text-signal" />
              Reading MOSPHER never requires a wallet. MOSPHER never asks for a seed phrase or
              private key.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
