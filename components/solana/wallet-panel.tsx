'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, Link2, Wallet } from 'lucide-react';
import type { PublishingProfile } from '@/lib/publishing/types';
import type { SolanaCluster } from '@/lib/solana/types';
import { useSolanaWallet } from '@/components/solana/wallet-provider';

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

export function WalletPanel({
  profile,
  cluster,
}: {
  profile: PublishingProfile;
  cluster: SolanaCluster;
}) {
  const router = useRouter();
  const { wallets, connected, connectingId, connect, disconnect, signMessage, error } =
    useSolanaWallet();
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
    if (!window.confirm('Unlink this wallet? Publication fee payments will be blocked until you link one again.')) {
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
        <div className="flex items-center gap-2">
          <Wallet size={14} className="text-signal" />
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Solana wallet
          </h2>
        </div>
        <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          {cluster}
        </span>
      </div>

      <div className="space-y-3 p-4">
        <p className="text-[11.5px] leading-relaxed text-muted">
          Linking proves you control the wallet by signing a short message. It does not approve a
          transaction. The server verifies the signature before saving the address.
        </p>

        {!linked && !connected && (
          <div className="border border-line bg-panel/30 p-3">
            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              Linked wallet
            </p>
            <p className="mt-1 text-[11.5px] text-paper-dim">None yet.</p>
          </div>
        )}

        {linked && (
          <div className="border border-up/30 bg-up/[0.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-up">
                Verified link
              </p>
              <button
                type="button"
                onClick={unlink}
                disabled={busy}
                className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-down disabled:opacity-50"
              >
                Unlink
              </button>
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

        {wallets.length === 0 ? (
          <div className="border border-line bg-panel/30 p-3">
            <p className="flex items-center gap-1.5 text-[11px] text-paper">
              <AlertTriangle size={12} className="text-signal" /> No injected wallet detected
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
              Install a browser wallet such as{' '}
              <a
                href="https://phantom.app"
                target="_blank"
                rel="noreferrer noopener"
                className="text-signal underline decoration-signal/40 underline-offset-2"
              >
                Phantom
              </a>{' '}
              or{' '}
              <a
                href="https://solflare.com"
                target="_blank"
                rel="noreferrer noopener"
                className="text-signal underline decoration-signal/40 underline-offset-2"
              >
                Solflare
              </a>
              , then reload. WalletConnect and mobile wallets are not supported in this build.
            </p>
          </div>
        ) : !connected ? (
          <div className="flex flex-wrap gap-2">
            {wallets.map((wallet) => (
              <button
                key={wallet.id}
                type="button"
                onClick={() => connect(wallet.id).catch(() => undefined)}
                disabled={connectingId !== null}
                className="btn btn-outline h-8 px-3 text-[10px] disabled:opacity-50"
              >
                {connectingId === wallet.id ? 'Connecting…' : `Connect ${wallet.name}`}
              </button>
            ))}
          </div>
        ) : (
          <div className="border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Connected · {connected.name}
                </p>
                <p className="mt-1 font-mono text-[10.5px] text-paper">
                  {short(connected.address)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => disconnect()}
                className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint hover:text-paper"
              >
                Disconnect
              </button>
            </div>

            {!matches && (
              <button
                type="button"
                onClick={link}
                disabled={busy}
                className="btn btn-signal mt-3 h-8 px-3 text-[10px] disabled:opacity-50"
              >
                <Link2 size={11} /> {busy ? 'Waiting for signature…' : 'Sign to link this wallet'}
              </button>
            )}
            {matches && (
              <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-up">
                <Check size={11} /> This wallet is linked
              </p>
            )}
            {linked && !matches && (
              <p className="mt-2 text-[10px] leading-relaxed text-signal">
                The connected wallet differs from the verified link. Link it to replace the current
                address.
              </p>
            )}
          </div>
        )}

        {(failure || error) && (
          <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[11px] text-down">
            {failure ?? error}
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
