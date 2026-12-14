'use client';

import type { ReactNode } from 'react';
import { SolanaWalletProvider } from '@/components/solana/wallet-provider';
import type { SolanaCluster } from '@/lib/solana/types';

/**
 * Single app-wide wallet boundary.
 *
 * Wallet state is browser-only and must be shared by the public header, the
 * Creator Studio and checkout. Mounting the provider once at the root avoids
 * two competing providers (each with its own discovery listeners and
 * reconnect attempt) and keeps the public site readable without a wallet.
 *
 * Only the public cluster name reaches the client. No key material does.
 */
export function WalletRoot({
  cluster,
  children,
}: {
  cluster: SolanaCluster;
  children: ReactNode;
}) {
  return <SolanaWalletProvider cluster={cluster}>{children}</SolanaWalletProvider>;
}
