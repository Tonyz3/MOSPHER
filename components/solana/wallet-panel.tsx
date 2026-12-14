'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Link2 } from 'lucide-react';
import { CopyButton } from '@/components/solana/copy-button';
import { WalletConnect } from '@/components/solana/wallet-connect';
import { useSolanaWallet } from '@/components/solana/wallet-provider';
import type { PublishingProfile } from '@/lib/publishing/types';
import type { SolanaCluster } from '@/lib/solana/types';

export function WalletPanel({
  profile,
  cluster,
  title = 'Solana wallet',
  description = 'Linking proves you control the wallet by signing a short message. It does not approve a transaction. The server verifies the signature before saving the address. MOSPHER never asks for a seed phrase or private key.',
}: {
  profile: PublishingProfile;
  cluster: SolanaCluster;
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const { connected, signMessage } = useSolanaWallet();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const linked = Boolean(profile.walletAddress);
  const matches = connected && profile.walletAddress === connected.address;

  const link = async () => {
    if (!connected) return;
    setBusy(true);
    setFailure(null);
    setMessage(null);
    try {
      const challengeResponse = await fetch('/api/solana/wallet/challenge', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ walletAddress: connected.address }),
      });
      const challenge = (await challengeResponse.json()) as {
        message?: string;
        error?: string;
      };
      if (!challengeResponse.ok || !challenge.message) {
        throw new Error(challenge.error ?? 'Could not create a wallet challenge.');
      }

      const signature = await signMessage(challenge.message);
      const linkResponse = await fetch('/api/solana/wallet/link', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ walletAddress: connected.address, signature }),
      });
      const payload = (await linkResponse.json()) as { error?: string };
      if (!linkResponse.ok) {
        throw new Error(payload.error ?? 'Could not link the wallet.');
      }
      setMessage('Wallet linked. The signature was verified on the server.');
      router.refresh();
    } catch (caught) {
      setFailure(caught instanceof Error ? caught.message : 'Could not link the wallet.');
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    if (!window.confirm('Unlink this wallet? Wallet-backed actions, including publication fee payments, will be blocked until you link one again.')) {
      return;
    }
    setBusy(true);
    setFailure(null);
    setMessage(null);
    try {
      const response = await fetch('/api/solana/wallet/link', { method: 'DELETE' });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not unlink the wallet.');
      setMessage('Wallet unlinked.');
      router.refresh();
    } catch (caught) {
      setFailure(caught instanceof Error ? caught.message : 'Could not unlink the wallet.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
          {title}
        </h2>
        <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          {cluster}
        </span>
      </div>

      <div className="space-y-3 p-4">
        <p className="text-[11.5px] leading-relaxed text-muted">
          {description}
        </p>

        {linked && (
          <div className="border border-up/30 bg-up/[0.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-up">
                Verified link
              </p>
              <div className="flex items-center gap-2">
                <CopyButton value={profile.walletAddress ?? ''} label="Copy address" />
                <button
                  type="button"
                  onClick={unlink}
                  disabled={busy}
                  className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-down disabled:opacity-50"
                >
                  Unlink
                </button>
              </div>
            </div>
            <p className="mt-1 break-all font-mono text-[10.5px] text-paper">
              {profile.walletAddress}
            </p>
            {profile.walletVerifiedAt && (
              <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Signed {new Date(profile.walletVerifiedAt).toLocaleString('en-GB')}
              </p>
            )}
          </div>
        )}

        <WalletConnect
          cluster={cluster}
          expectedAddress={profile.walletAddress ?? null}
        />

        {connected && !matches && (
          <button
            type="button"
            onClick={link}
            disabled={busy}
            className="btn btn-signal h-8 w-full px-3 text-[10px] disabled:opacity-50"
          >
            <Link2 size={11} /> {busy ? 'Waiting for signature…' : 'Sign to link this wallet'}
          </button>
        )}
        {matches && (
          <p className="inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-up">
            <Check size={11} /> This wallet is linked
          </p>
        )}

        {failure && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[11px] text-down">
            {failure}
          </p>
        )}
        {message && (
          <p role="status" className="border-l-2 border-up/60 bg-up/5 px-3 py-2 text-[11px] text-up">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
