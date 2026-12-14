import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertTriangle, ArrowUpRight, CheckCircle2, Landmark, ShieldCheck } from 'lucide-react';
import { WalletPanel } from '@/components/solana/wallet-panel';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { listMyPaymentRecords } from '@/lib/solana/payments';
import { publicSolanaConfig } from '@/lib/solana/config';
import { buildMetadata } from '@/lib/seo';
import type { PaymentAsset } from '@/lib/solana/types';

export const metadata = buildMetadata({
  title: 'Payout wallet',
  path: '/studio/payouts',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const amountLabel = (amount: string, asset: PaymentAsset) =>
  `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: asset === 'SOL' ? 6 : 2,
  }).format(Number(amount))} ${asset}`;

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-6)}`;

/**
 * Payout wallet surface.
 *
 * This page links a wallet for future creator payouts using the same
 * server-verified signature challenge as the profile. It is deliberately
 * explicit that no payout ledger or execution path exists yet: MOSPHER will
 * not show invented balances, will not treat publication fees as earnings and
 * never pays out automatically.
 */
export default async function StudioPayoutsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/payouts');

  const records = await listMyPaymentRecords();
  const config = publicSolanaConfig();

  const confirmedFees = records.filter((record) => record.displayStatus === 'Confirmed');
  const verified = Boolean(profile.walletAddress);
  const assets = config.usdcConfigured ? ['SOL', 'USDC'] : ['SOL'];

  const steps = [
    {
      title: 'Link a payout wallet',
      done: verified,
      body: 'Connect a Solana wallet and sign the server-issued message. The signature proves ownership; it never authorises a transfer.',
    },
    {
      title: 'Wait for a confirmed earnings ledger',
      done: false,
      body: 'Payouts need a settled ledger of creator earnings. That ledger is not live in this build, so no balance is available to withdraw.',
    },
    {
      title: 'Manual payout review',
      done: false,
      body: 'When execution exists, each payout will require an operator review and an explicit transfer. Nothing is paid automatically.',
    },
  ];

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <Link href="/studio" className="hover:text-paper">
              Studio
            </Link>
            <span>/</span>
            <span className="text-signal">Payouts</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            The wallet you would be paid to.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Verify the wallet that should receive creator payouts. This is the same ownership proof
            used across MOSPHER: a signed challenge, verified on the server before anything is
            stored. It does not move funds.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button href="/studio/payments" variant="outline">
            Payment history
          </Button>
          <Button href="/studio/profile" variant="signal">
            Profile
          </Button>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-3 border border-signal/30 bg-signal/[0.05] px-4 py-3">
        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-signal" />
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">
            Payout execution is not enabled
          </p>
          <p className="mt-1 max-w-3xl text-[11.5px] leading-relaxed text-muted">
            This build has no creator earnings ledger and no automated payout path. Linking a wallet
            prepares the destination only. MOSPHER never pays out automatically and never treats a
            publication fee as creator earnings.
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: 'Available to withdraw',
            value: 'Not available',
            meta: 'No earnings ledger',
          },
          { label: 'Pending payout', value: 'Not available', meta: 'No payout queue' },
          {
            label: 'Paid out',
            value: '0 recorded',
            meta: 'Nothing has been paid',
          },
        ].map((item) => (
          <div key={item.label} className="border border-line bg-panel/30 p-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              {item.label}
            </p>
            <p className="tnum mt-3 font-display text-[1.35rem] leading-none text-paper-dim">
              {item.value}
            </p>
            <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              {item.meta}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <WalletPanel
          profile={profile}
          cluster={config.cluster}
          title="Payout wallet"
          description="A payout destination must be a Solana wallet you control. Signing the challenge proves ownership without approving any transfer, and the server verifies the signature before saving the address. MOSPHER never asks for a seed phrase or private key."
        />

        <div className="mt-6 space-y-4 lg:mt-0">
          <section className="border border-line">
            <div className="border-b border-line px-4 py-3">
              <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                <Landmark size={12} className="text-signal" /> Supported rails
              </h2>
            </div>
            <dl className="divide-y divide-line text-[10.5px]">
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Network
                </dt>
                <dd className="text-paper-dim">{config.cluster}</dd>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Assets
                </dt>
                <dd className="text-paper-dim">{assets.join(' · ')}</dd>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Ownership proof
                </dt>
                <dd className="text-paper-dim">Ed25519 challenge</dd>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Payout mode
                </dt>
                <dd className="text-signal">Manual only</dd>
              </div>
            </dl>
            <p className="border-t border-line px-4 py-3 text-[10px] leading-relaxed text-faint">
              {config.usdcConfigured
                ? 'USDC uses the configured mint for this cluster. SOL transfers need no mint.'
                : 'No USDC mint is configured for this cluster, so only SOL is listed.'}
            </p>
          </section>

          <section className="border border-line">
            <div className="border-b border-line px-4 py-3">
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
                Process and eligibility
              </h2>
            </div>
            <ol className="divide-y divide-line">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-2.5 px-4 py-3">
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[8px] ${
                      step.done
                        ? 'border-up/40 bg-up/10 text-up'
                        : 'border-line text-faint'
                    }`}
                  >
                    {step.done ? <CheckCircle2 size={10} /> : index + 1}
                  </span>
                  <div>
                    <p className="text-[10.5px] text-paper">{step.title}</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-faint">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      <section className="mt-4 border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Fee receipts you paid
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            Not earnings · {confirmedFees.length} confirmed
          </span>
        </div>
        {confirmedFees.length === 0 ? (
          <p className="px-4 py-8 text-center text-[11px] leading-relaxed text-faint">
            No confirmed fee receipts. These records would show fees you paid to MOSPHER, never
            creator earnings.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line">
                  {['Reference', 'Amount', 'Purpose', 'Confirmed', 'Signature'].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-2 font-mono text-[8px] font-normal uppercase tracking-[0.14em] text-faint"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {confirmedFees.map((record) => (
                  <tr key={record.intent.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3 font-mono text-[9px] text-paper">
                      {short(record.intent.reference)}
                    </td>
                    <td className="tnum px-4 py-3 font-mono text-[10px] text-paper">
                      {amountLabel(record.intent.amount, record.intent.asset)}
                    </td>
                    <td className="px-4 py-3 text-[10.5px] capitalize text-paper-dim">
                      {record.intent.purpose.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-faint">
                      {record.payment ? formatDate(record.payment.verifiedAt) : formatDate(record.intent.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {record.payment ? (
                        <a
                          href={record.explorerUrl ?? '#'}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 font-mono text-[9px] text-signal hover:text-paper"
                        >
                          {short(record.payment.signature)} <ArrowUpRight size={10} />
                        </a>
                      ) : (
                        <span className="font-mono text-[9px] text-faint">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="mt-4 flex items-start gap-1.5 text-[10px] leading-relaxed text-faint">
        <ShieldCheck size={11} className="mt-0.5 shrink-0 text-signal" />
        Wallet addresses and signatures are public on Solana. MOSPHER stores the verified address to
        route a future payout, and never stores a private key or seed phrase.
      </p>
    </div>
  );
}
