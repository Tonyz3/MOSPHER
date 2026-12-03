'use client';

import type { ReactNode } from 'react';
import { SolanaWalletProvider } from '@/components/solana/wallet-provider';
import type { SolanaCluster } from '@/lib/solana/types';

/**
 * Client boundary for the studio. The server layout passes only the public
 * cluster name; the provider keeps wallet state in the browser and never
 * receives a secret.
 */
export function StudioWalletBoundary({
  cluster,
  children,
}: {
  cluster: SolanaCluster;
  children: ReactNode;
}) {
  return <SolanaWalletProvider cluster={cluster}>{children}</SolanaWalletProvider>;
}
