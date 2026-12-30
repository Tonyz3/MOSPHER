'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Coins,
  ExternalLink,
  Loader2,
  Rocket,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { ArticleToken } from '@/lib/publishing/types';
import type { SolanaCluster } from '@/lib/solana/types';
import type { DbcConfigVerification, DbcLaunchInspection, DbcPoolView, DbcStatus } from '@/lib/solana/dbc';
import { describeDbcConfigTemplate } from '@/lib/solana/dbc-config-template';
import { checkDbcMetadata } from '@/lib/solana/dbc-metadata';
import {
  configPhaseLabel,
  describeConfigPrepareGate,
  describeConfigSignGate,
  describeFeeClaimer,
  type ConfigPhase,
} from '@/lib/solana/dbc-config-ui';
import { launchReadiness } from '@/lib/solana/launch-readiness';
import { useSolanaWallet } from '@/components/solana/wallet-provider';

export type AssociatedToken = ArticleToken & {
  articleTitle: string;
  articleSlug: string;
};

export type TokenLaunchPublication = {
  id: string;
  title: string;
  description: string;
  slug: string;
  coverImageUrl: string | null;
};

const short = (value: string) => `${value.slice(0, 6)}…${value.slice(-6)}`;

const explorer = (value: string, kind: 'address' | 'tx', cluster: SolanaCluster) =>
  `https://explorer.solana.com/${kind}/${value}${
    cluster === 'mainnet-beta' ? '' : `?cluster=${cluster === 'devnet' ? 'devnet' : 'testnet'}`
  }`;

/**
 * Converts a raw lamport string to a SOL display value without going through
 * Number, so a large balance cannot silently lose precision. Only the first
 * four fractional digits are shown; the exact figure stays on the explorer.
 */
const lamportsToSol = (value: string): string | null => {
  try {
    const lamports = BigInt(value);
    const base = BigInt(1_000_000_000);
    const whole = lamports / base;
    const fraction = (lamports % base).toString().padStart(9, '0').slice(0, 4).replace(/0+$/, '');
    const formattedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return fraction ? `${formattedWhole}.${fraction}` : formattedWhole;
  } catch {
    return null;
  }
};

const sumLamports = (values: Array<string | undefined>): bigint =>
  values.reduce((total, value) => {
    try {
      return total + BigInt(value ?? '0');
    } catch {
      return total;
    }
  }, BigInt(0));

const stateLabel = (pool: DbcPoolView) => {
  if (pool.migrated || pool.chainState === 'migrated') return 'Migrated to DAMM v2';
  if (pool.chainState === 'curve-complete') return 'Curve complete · awaiting migration';
  if (pool.chainState === 'bonding-curve') return 'Bonding curve';
  return 'State unavailable';
};

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const base64ToBytes = (value: string) =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

export function CreatorTokenStudio({
  cluster,
  associations,
  publications,
  isAdministrator,
  profileWallet,
}: {
  cluster: SolanaCluster;
  associations: AssociatedToken[];
  publications: TokenLaunchPublication[];
  /** Server-derived: this profile can administer the PoolConfig workflow. */
  isAdministrator: boolean;
  /** The payout wallet linked to the profile, if any. */
  profileWallet: string | null;
}) {
  const wallet = useSolanaWallet();
  const [status, setStatus] = useState<DbcStatus | null>(null);
  const [pools, setPools] = useState<DbcPoolView[] | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [poolError, setPoolError] = useState<string | null>(null);
  const [loading, setLoading] = useState<
    'status' | 'pools' | 'create' | 'upload' | 'verify' | 'prepare' | 'claim' | 'config' | 'partner' | 'partner-claim' | null
  >('status');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [claimingPool, setClaimingPool] = useState<string | null>(null);
  const [createdMint, setCreatedMint] = useState<string | null>(null);
  // The mint keypair and the built transaction wait here until the user
  // explicitly approves them in the wallet. Nothing is signed on build.
  const launchKeypair = useRef<import('@solana/web3.js').Keypair | null>(null);
  const [pendingLaunch, setPendingLaunch] = useState<{
    mintAddress: string;
    transaction: import('@solana/web3.js').Transaction;
    inspection: DbcLaunchInspection;
    metadataUri: string;
    publicationId: string | null;
    name: string;
    symbol: string;
  } | null>(null);
  const [sessionClaims, setSessionClaims] = useState<
    Array<{ pool: string; signature: string; at: string; scope?: 'creator' | 'partner' }>
  >([]);
  const [form, setForm] = useState({ name: '', symbol: '', description: '', publicationId: '' });
  const [logo, setLogo] = useState<File | null>(null);
  const selectedPublication = publications.find((publication) => publication.id === form.publicationId);
  const metadata = checkDbcMetadata({ name: form.name, symbol: form.symbol, uri: 'https://metadata.mospher.news/metadata.json' });
  const metadataTouched = Boolean(form.name.trim() || form.symbol.trim() || form.description.trim());
  const metadataReady = metadata.ok && Boolean(form.description.trim()) && form.description.length <= 500 && Boolean(logo || selectedPublication?.coverImageUrl);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!logo) { setLogoPreview(null); return; }
    const previewUrl = URL.createObjectURL(logo);
    setLogoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [logo]);

  // Wallet-signed PoolConfig creation. The config keypair lives only in this
  // ref: it is never rendered, serialized or sent to the server.
  const configKeypair = useRef<import('@solana/web3.js').Keypair | null>(null);
  const [configPhase, setConfigPhase] = useState<ConfigPhase>('idle');
  const [preparedConfig, setPreparedConfig] = useState<string | null>(null);
  const [preparedTransaction, setPreparedTransaction] = useState<string | null>(null);
  const [configSignature, setConfigSignature] = useState<string | null>(null);
  const [configVerification, setConfigVerification] =
    useState<DbcConfigVerification | null>(null);

  // MOSPHER partner pools, readable only by the on-chain fee claimer.
  const [partnerPools, setPartnerPools] = useState<DbcPoolView[] | null>(null);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading('status');
    setStatusError(null);
    try {
      const response = await fetch('/api/solana/dbc/status', { cache: 'no-store' });
      const payload = (await response.json()) as DbcStatus & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Could not read DBC status.');
      setStatus(payload);
    } catch (caught) {
      setStatusError(caught instanceof Error ? caught.message : 'Could not read DBC status.');
    } finally {
      setLoading(null);
    }
  }, []);

  const loadPools = useCallback(async (creator: string) => {
    setLoading('pools');
    setPoolError(null);
    try {
      const response = await fetch(
        `/api/solana/dbc/pools?creator=${encodeURIComponent(creator)}`,
        { cache: 'no-store' },
      );
      const payload = (await response.json()) as {
        pools?: DbcPoolView[];
        error?: string;
      };
      if (!response.ok || !payload.pools) {
        throw new Error(payload.error ?? 'Could not read creator pools.');
      }
      setPools(payload.pools);
    } catch (caught) {
      setPoolError(caught instanceof Error ? caught.message : 'Could not read creator pools.');
    } finally {
      setLoading(null);
    }
  }, []);

  const loadPartnerPools = useCallback(async (claimer: string) => {
    setLoading('partner');
    setPartnerError(null);
    try {
      const response = await fetch(
        `/api/solana/dbc/partner?feeClaimer=${encodeURIComponent(claimer)}`,
        { cache: 'no-store' },
      );
      const payload = (await response.json()) as {
        pools?: DbcPoolView[];
        error?: string;
      };
      if (!response.ok || !payload.pools) {
        throw new Error(payload.error ?? 'Could not read MOSPHER partner fees.');
      }
      setPartnerPools(payload.pools);
    } catch (caught) {
      setPartnerError(
        caught instanceof Error ? caught.message : 'Could not read MOSPHER partner fees.',
      );
    } finally {
      setLoading(null);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!wallet.connected) {
      setPools(null);
      setPoolError(null);
      launchKeypair.current = null;
      setPendingLaunch(null);
      return;
    }
    void loadPools(wallet.connected.address);
  }, [wallet.connected, loadPools]);

  const creator = wallet.connected?.address ?? null;
  const wrongNetwork = wallet.networkMismatch;
  const createReady = Boolean(status?.createEnabled && creator && !wrongNetwork);
  const readiness = launchReadiness(status);
  const readinessPending = loading === 'status' && !status && !statusError;
  const snapshot = status?.policy.snapshot ?? null;
  const creatorShare = snapshot?.creatorTradingFeePercentage ?? null;
  const configCreation = status?.configCreation ?? null;
  const feeClaimerAddress = snapshot?.feeClaimer ?? null;
  const expectedFeeClaimer = configCreation?.feeClaimer ?? null;
  const feeClaimerSummary = describeFeeClaimer(
    {
      onChain: snapshot?.feeClaimer ?? null,
      expected: expectedFeeClaimer,
      configured: Boolean(status?.configAddress),
    },
    short,
  );
  const isFeeClaimer = Boolean(creator && feeClaimerAddress && creator === feeClaimerAddress);
  const templateRows = describeDbcConfigTemplate();
  const walletProfileMismatch = Boolean(profileWallet && creator && profileWallet !== creator);
  const prepareGate = describeConfigPrepareGate({
    isAdministrator,
    statusLoaded: Boolean(status || statusError),
    statusError,
    creation: configCreation,
    configAddress: status?.configAddress ?? null,
    wallet: creator,
    wrongNetwork,
    profileWallet,
    busy: loading === 'config',
    phase: configPhase,
  });
  const signGate = describeConfigSignGate({
    isAdministrator,
    prepared: Boolean(preparedTransaction),
    phase: configPhase,
    wallet: creator,
    wrongNetwork,
    profileWallet,
    busy: loading === 'config',
  });

  useEffect(() => {
    if (!creator || !isFeeClaimer) {
      setPartnerPools(null);
      setPartnerError(null);
      return;
    }
    void loadPartnerPools(creator);
  }, [creator, isFeeClaimer, loadPartnerPools]);
  const minimumCreatorShare = status?.minCreatorTradingFeePercentage ?? 50;
  const poolCreationFee =
    snapshot?.poolCreationFeeLamports !== null && snapshot?.poolCreationFeeLamports !== undefined
      ? `${lamportsToSol(snapshot.poolCreationFeeLamports) ?? '—'} SOL`
      : 'Defined in PoolConfig';
  const launchButtonLabel =
    loading === 'create'
      ? pendingLaunch
        ? 'Awaiting wallet approval…'
        : 'Building transaction…'
      : pendingLaunch
        ? 'Transaction ready · review below'
        : readiness.state === 'launch-enabled'
          ? !creator
            ? 'Connect wallet to launch'
            : wrongNetwork
              ? 'Switch network to launch'
              : 'Launch token'
          : readiness.state === 'configuration-ready'
            ? 'Launch locked · verification pending'
            : 'Launch locked · preview';

  const totals = useMemo(() => {
    const unclaimed = sumLamports(pools?.map((pool) => pool.creatorFees?.unclaimedQuote) ?? []);
    const claimed = sumLamports(pools?.map((pool) => pool.creatorFees?.claimedQuote) ?? []);
    return { unclaimed, claimed };
  }, [pools]);

  const prepareLaunch = async () => {
    if (!creator || !createReady || loading !== null || pendingLaunch || !metadataReady) return;
    setLoading('create');
    setError(null);
    setNotice(null);
    setCreatedMint(null);
    try {
      const { Keypair, Transaction } = await import('@solana/web3.js');
      setLoading('upload');
      const metadataForm = new FormData();
      metadataForm.set('name', form.name);
      metadataForm.set('symbol', form.symbol);
      metadataForm.set('description', form.description);
      if (form.publicationId) metadataForm.set('publicationId', form.publicationId);
      if (logo) metadataForm.set('image', logo);
      const metadataResponse = await fetch('/api/solana/metadata', { method: 'POST', body: metadataForm });
      const metadataPayload = (await metadataResponse.json()) as { metadataUri?: string; error?: string };
      if (!metadataResponse.ok || !metadataPayload.metadataUri) {
        throw new Error(metadataPayload.error ?? 'Could not host token metadata.');
      }
      setLoading('prepare');
      // The base mint keypair exists only in this browser tab. The DBC program
      // creates the mint on-chain; MOSPHER never receives the secret key.
      const mint = Keypair.generate();
      const response = await fetch('/api/solana/dbc/create', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          creator,
          baseMint: mint.publicKey.toBase58(),
          name: form.name,
          symbol: form.symbol,
          uri: metadataPayload.metadataUri,
        }),
      });
      const payload = (await response.json()) as {
        transaction?: string;
        inspection?: DbcLaunchInspection;
        error?: string;
      };
      if (!response.ok || !payload.transaction || !payload.inspection) {
        throw new Error(payload.error ?? 'Could not build the launch transaction.');
      }

      launchKeypair.current = mint;
      setPendingLaunch({
        mintAddress: mint.publicKey.toBase58(),
        transaction: Transaction.from(base64ToBytes(payload.transaction)),
        inspection: payload.inspection,
        metadataUri: metadataPayload.metadataUri,
        publicationId: form.publicationId || null,
        name: form.name.trim(),
        symbol: form.symbol.trim(),
      });
    } catch (caught) {
      launchKeypair.current = null;
      setPendingLaunch(null);
      setError(caught instanceof Error ? caught.message : 'Could not launch the token.');
    } finally {
      setLoading(null);
    }
  };

  const approveLaunch = async () => {
    const pending = pendingLaunch;
    const mint = launchKeypair.current;
    if (!pending || !mint || !creator || loading !== null) return;
    setLoading('create');
    setError(null);
    setNotice(null);
    try {
      pending.transaction.partialSign(mint);
      const signature = await wallet.sendTransaction(
        bytesToBase64(
          pending.transaction.serialize({
            requireAllSignatures: false,
            verifySignatures: false,
          }),
        ),
      );
      launchKeypair.current = null;
      setPendingLaunch(null);
      setCreatedMint(pending.mintAddress);

      const registerResponse = await fetch('/api/solana/dbc/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mint: pending.mintAddress,
          creator,
          signature,
          metadataUri: pending.metadataUri,
          name: pending.name,
          symbol: pending.symbol,
          publicationId: pending.publicationId,
        }),
      });
      const registerPayload = await registerResponse.json() as { error?: string };
      if (!registerResponse.ok) {
        throw new Error(registerPayload.error ?? 'The transaction was sent, but MOSPHER could not verify and register it yet.');
      }

      setNotice(`Launch confirmed (${short(signature)}). Your token is registered${pending.publicationId ? ' with its publication' : ''}.`);
      setForm({ name: '', symbol: '', description: '', publicationId: '' });
      setLogo(null);
      window.setTimeout(() => {
        if (creator) void loadPools(creator);
      }, 2500);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not launch the token.');
    } finally {
      setLoading(null);
    }
  };

  const cancelLaunch = () => {
    launchKeypair.current = null;
    setPendingLaunch(null);
    setError(null);
  };

  const claim = async (pool: DbcPoolView) => {
    if (!creator) return;
    setLoading('claim');
    setClaimingPool(pool.pool);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/solana/dbc/claim', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pool: pool.pool, creator }),
      });
      const payload = (await response.json()) as { transaction?: string; error?: string };
      if (!response.ok || !payload.transaction) {
        throw new Error(payload.error ?? 'Could not build the claim transaction.');
      }
      const signature = await wallet.sendTransaction(payload.transaction);
      setSessionClaims((current) => [
        { pool: pool.pool, signature, at: new Date().toISOString() },
        ...current,
      ]);
      setNotice(`Creator fee claim submitted (${short(signature)}).`);
      window.setTimeout(() => {
        if (creator) void loadPools(creator);
      }, 2500);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not claim creator fees.');
    } finally {
      setLoading(null);
      setClaimingPool(null);
    }
  };

  const verifyConfig = useCallback(
    async (signature: string, config: string) => {
      const deadline = Date.now() + 90_000;
      while (Date.now() < deadline) {
        const response = await fetch('/api/solana/dbc/config/confirm', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ signature, config, payer: creator }),
        });
        const payload = (await response.json()) as DbcConfigVerification & {
          error?: string;
        };
        if (!response.ok) {
          throw new Error(payload.error ?? 'Could not verify the configuration transaction.');
        }
        setConfigVerification(payload);
        if (payload.state === 'verified') {
          setConfigPhase('verified');
          setNotice('PoolConfig verified on Devnet against the immutable MOSPHER template.');
          return;
        }
        if (payload.state === 'failed' || payload.state === 'confirmed') {
          setConfigPhase('confirmed');
          setError(
            `The transaction is confirmed but the PoolConfig did not verify: ${payload.blockers.join(' ')}`,
          );
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
      }
      setConfigPhase('confirmed');
      setError(
        'The transaction is confirmed but verification timed out. Do not treat the signature as proof; retry verification after the Devnet RPC catches up.',
      );
    },
    [creator],
  );

  const prepareConfig = async () => {
    if (!creator || !prepareGate.enabled) return;
    setLoading('config');
    setError(null);
    setNotice(null);
    setConfigVerification(null);
    setConfigSignature(null);
    try {
      const { Keypair } = await import('@solana/web3.js');
      // The fresh config account must sign its own allocation. This keypair is
      // created here, partial-signs in this tab, and is never transmitted.
      const generated = Keypair.generate();
      const response = await fetch('/api/solana/dbc/config/prepare', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payer: creator, config: generated.publicKey.toBase58() }),
      });
      const payload = (await response.json()) as {
        transaction?: string;
        config?: string;
        requiredSigners?: string[];
        error?: string;
      };
      if (!response.ok || !payload.transaction) {
        throw new Error(payload.error ?? 'Could not prepare the configuration transaction.');
      }
      configKeypair.current = generated;
      setPreparedConfig(payload.config ?? generated.publicKey.toBase58());
      setPreparedTransaction(payload.transaction);
      setConfigPhase('prepared');
      setNotice(
        'Configuration transaction prepared. Nothing has been sent; review it, then approve it in your wallet.',
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Could not prepare the configuration transaction.',
      );
    } finally {
      setLoading(null);
    }
  };

  const signConfig = async () => {
    if (!creator || !preparedTransaction || !configKeypair.current || !signGate.enabled) return;
    setLoading('config');
    setError(null);
    try {
      const { Transaction } = await import('@solana/web3.js');
      const transaction = Transaction.from(base64ToBytes(preparedTransaction));
      transaction.partialSign(configKeypair.current);
      setConfigPhase('awaiting-approval');
      const signature = await wallet.sendTransaction(
        bytesToBase64(
          transaction.serialize({ requireAllSignatures: false, verifySignatures: false }),
        ),
      );
      setConfigSignature(signature);
      setConfigPhase('submitted');
      setNotice(`Configuration submitted (${short(signature)}). Verifying on Devnet…`);
      await verifyConfig(signature, preparedConfig ?? '');
    } catch (caught) {
      setConfigPhase('prepared');
      setError(
        caught instanceof Error ? caught.message : 'The configuration transaction was not sent.',
      );
    } finally {
      setLoading(null);
    }
  };

  const claimPartner = async (pool: DbcPoolView) => {
    if (!creator || !isFeeClaimer) return;
    setLoading('partner-claim');
    setClaimingPool(pool.pool);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/solana/dbc/claim-partner', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pool: pool.pool, feeClaimer: creator }),
      });
      const payload = (await response.json()) as { transaction?: string; error?: string };
      if (!response.ok || !payload.transaction) {
        throw new Error(payload.error ?? 'Could not build the partner claim transaction.');
      }
      const signature = await wallet.sendTransaction(payload.transaction);
      setSessionClaims((current) => [
        { pool: pool.pool, signature, at: new Date().toISOString(), scope: 'partner' },
        ...current,
      ]);
      setNotice(`MOSPHER partner fee claim submitted (${short(signature)}).`);
      window.setTimeout(() => {
        if (creator) void loadPartnerPools(creator);
      }, 2500);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Could not claim MOSPHER partner fees.',
      );
    } finally {
      setLoading(null);
      setClaimingPool(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <span className="text-signal">Tokens</span>
          </div>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            Creator tokens and on-chain fees.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Launch an optional token on Meteora&apos;s Dynamic Bonding Curve and read the fees the
            program has actually accrued. A story never requires a token, and a token is never
            presented as support for MOSPHER.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={loading !== null}
            className="btn btn-outline h-8 px-3 text-[9.5px] disabled:opacity-40"
          >
            <Loader2 size={11} className={loading === 'status' ? 'animate-spin' : ''} />
            Refresh status
          </button>
          <button
            type="button"
            onClick={() => creator && loadPools(creator)}
            disabled={!creator || loading !== null}
            className="btn btn-outline h-8 px-3 text-[9.5px] disabled:opacity-40"
          >
            <Loader2 size={11} className={loading === 'pools' ? 'animate-spin' : ''} />
            Refresh pools
          </button>
        </div>
      </div>

      {!wallet.connected && (
        <div className="flex items-start gap-2 border border-signal/30 bg-signal/[0.05] px-4 py-3">
          <Wallet size={14} className="mt-0.5 shrink-0 text-signal" />
          <p className="text-[11.5px] leading-relaxed text-muted">
            Connect a Solana wallet to read the pools it created and to sign any launch or claim.
            Reading public on-chain data needs no signature; creating or claiming always does.
          </p>
        </div>
      )}

      {wrongNetwork && (
        <div className="flex items-start gap-2 border border-down/40 bg-down/[0.05] px-4 py-3">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-down" />
          <p className="text-[11.5px] leading-relaxed text-muted">
            Your wallet is on a different network. MOSPHER is configured for {cluster}; switch the
            wallet network before signing.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: 'Unclaimed creator fees',
            value: pools ? `${lamportsToSol(totals.unclaimed.toString()) ?? '—'} SOL` : '—',
            meta: 'Read from the DBC program',
          },
          {
            label: 'Claimed to date',
            value: pools ? `${lamportsToSol(totals.claimed.toString()) ?? '—'} SOL` : '—',
            meta: 'Cumulative, on-chain',
          },
          {
            label: 'Eligible volume',
            value: 'Not published',
            meta: 'The program stores fees, not volume',
          },
          {
            label: 'Created pools',
            value: pools ? String(pools.length) : '—',
            meta: 'Bonding-curve pools by this wallet',
          },
        ].map((item) => (
          <div key={item.label} className="border border-line bg-panel/30 p-3.5">
            <p className="font-mono text-[7.5px] uppercase tracking-[0.14em] text-faint">
              {item.label}
            </p>
            <p className="tnum mt-2.5 font-display text-[1.15rem] leading-none text-paper-dim">
              {item.value}
            </p>
            <p className="mt-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-faint">
              {item.meta}
            </p>
          </div>
        ))}
      </div>

      <section className="border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            <Rocket size={12} className="text-signal" /> Meteora launch capability
          </h2>
          <span
            className={`font-mono text-[8px] uppercase tracking-[0.12em] ${
              readiness.state === 'launch-enabled'
                ? 'text-up'
                : readiness.state === 'configuration-ready'
                  ? 'text-signal'
                  : 'text-faint'
            }`}
          >
            {readinessPending ? 'Checking…' : readiness.label}
          </span>
        </div>

        {!readinessPending && (
          <div
            className={`space-y-1 border-b border-line px-4 py-3 ${
              readiness.state === 'launch-enabled'
                ? 'bg-up/[0.04]'
                : readiness.state === 'configuration-ready'
                  ? 'bg-signal/[0.04]'
                  : 'bg-panel/20'
            }`}
          >
            <p className="text-[11px] leading-relaxed text-paper-dim">{readiness.headline}</p>
            <p className="text-[10px] leading-relaxed text-faint">{readiness.detail}</p>
          </div>
        )}

        {statusError && (
          <p className="border-b border-line px-4 py-3 text-[10.5px] text-down">{statusError}</p>
        )}

        {loading === 'status' && !status ? (
          <p className="px-4 py-6 text-[11px] text-faint">Checking the DBC program and policy…</p>
        ) : status ? (
          <div className="space-y-3 px-4 py-3">
            <dl className="grid grid-cols-1 gap-2 text-[10.5px] sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                  Program
                </dt>
                <dd className="font-mono text-[9px] text-paper-dim">{short(status.programId)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                  Cluster
                </dt>
                <dd className="font-mono text-[9px] text-paper-dim">{status.cluster}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                  PoolConfig
                </dt>
                <dd className="font-mono text-[9px] text-paper-dim">
                  {status.configAddress ? short(status.configAddress) : 'Not configured'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                <dt className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                  Migration
                </dt>
                <dd className="font-mono text-[9px] text-paper-dim">
                  {status.migration === 'manual-on-devnet' ? 'Manual on devnet' : 'Keeper'}
                </dd>
              </div>
            </dl>

            {(status.blockers.length > 0 || status.warnings.length > 0) && (
              <div className="space-y-1.5">
                {status.blockers.map((blocker) => (
                  <p
                    key={blocker}
                    className="flex items-start gap-1.5 border-l-2 border-down/60 bg-down/[0.04] px-2.5 py-1.5 text-[10px] leading-relaxed text-muted"
                  >
                    <AlertTriangle size={11} className="mt-0.5 shrink-0 text-down" />
                    {blocker}
                  </p>
                ))}
                {status.warnings.map((warning) => (
                  <p
                    key={warning}
                    className="flex items-start gap-1.5 border-l-2 border-signal/40 bg-signal/[0.03] px-2.5 py-1.5 text-[10px] leading-relaxed text-faint"
                  >
                    <ShieldCheck size={11} className="mt-0.5 shrink-0 text-signal" />
                    {warning}
                  </p>
                ))}
              </div>
            )}

            <div className="rounded-xs border border-line/60 px-3 py-2.5">
              <p className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-faint">
                Creator fee terms
              </p>
              <dl className="mt-1.5 grid grid-cols-1 gap-1 text-[10px] sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-faint">Creator trading-fee share</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {creatorShare === null
                      ? `Configured in PoolConfig · minimum ${minimumCreatorShare}%`
                      : `${creatorShare}% · minimum ${minimumCreatorShare}%`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-faint">Pool-creation fee</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">{poolCreationFee}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-faint">Quote asset</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {snapshot?.quoteMint ? short(snapshot.quoteMint) : 'Wrapped SOL (expected)'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-faint">On-chain partner fee claimer</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">{feeClaimerSummary}</dd>
                </div>
              </dl>
              <p className="mt-1.5 text-[9px] leading-relaxed text-faint">
                Meteora&apos;s protocol fee is taken first; the remainder is split between the pool
                creator and the config&apos;s partner by the creator share above. Partner fees
                accrue to the fee-claimer wallet and are claimed below with that wallet; creators
                and partners are checked separately by the program.
              </p>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="label flex items-center justify-between gap-2">
                  Token name
                  <span
                    className={`font-mono text-[7px] ${
                      metadata.bytes.name > metadata.max.nameBytes ? 'text-down' : 'text-faint'
                    }`}
                  >
                    {metadata.bytes.name}/{metadata.max.nameBytes} B
                  </span>
                </span>
                <input
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  disabled={loading !== null || Boolean(pendingLaunch)}
                  maxLength={32}
                  placeholder="MOSPHER Notes"
                  className="mt-1 h-8 w-full rounded-xs border border-line bg-ink-raised px-2 font-mono text-[10px] text-paper outline-none placeholder:text-faint/50 focus:border-paper disabled:opacity-50"
                />
              </label>
              <label className="block">
                <span className="label flex items-center justify-between gap-2">
                  Symbol
                  <span
                    className={`font-mono text-[7px] ${
                      metadata.bytes.symbol > metadata.max.symbolBytes ? 'text-down' : 'text-faint'
                    }`}
                  >
                    {metadata.bytes.symbol}/{metadata.max.symbolBytes} B
                  </span>
                </span>
                <input
                  value={form.symbol}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, symbol: event.target.value.toUpperCase() }))
                  }
                  disabled={loading !== null || Boolean(pendingLaunch)}
                  maxLength={10}
                  placeholder="MPH"
                  className="mt-1 h-8 w-full rounded-xs border border-line bg-ink-raised px-2 font-mono text-[10px] text-paper outline-none placeholder:text-faint/50 focus:border-paper disabled:opacity-50"
                />
              </label>
              <label className="block">
                <span className="label flex items-center justify-between gap-2">
                  Token description
                  <span
                    className={`font-mono text-[7px] ${form.description.length > 500 ? 'text-down' : 'text-faint'}`}
                  >
                    {form.description.length}/500
                  </span>
                </span>
                <textarea
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  disabled={loading === 'create' || Boolean(pendingLaunch)}
                  maxLength={501}
                  rows={3}
                  placeholder="What is this token for?"
                  className="mt-1 w-full rounded-xs border border-line bg-ink-raised px-2 py-2 font-mono text-[10px] text-paper outline-none placeholder:text-faint/50 focus:border-paper disabled:opacity-50"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="label">Publication (optional)</span>
                <select
                  value={form.publicationId}
                  onChange={(event) => {
                    const publicationId = event.target.value;
                    const publication = publications.find((item) => item.id === publicationId);
                    setForm((current) => ({
                      ...current,
                      publicationId,
                      description: current.description.trim() ? current.description : publication?.description ?? '',
                    }));
                  }}
                  disabled={loading !== null || Boolean(pendingLaunch)}
                  className="mt-1 h-8 w-full rounded-xs border border-line bg-ink-raised px-2 font-mono text-[10px] text-paper outline-none focus:border-paper disabled:opacity-50"
                >
                  <option value="">Standalone token</option>
                  {publications.map((publication) => (
                    <option key={publication.id} value={publication.id}>{publication.title}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Token logo · PNG, JPEG, WebP or GIF · up to 5 MB</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => setLogo(event.target.files?.[0] ?? null)}
                  disabled={loading !== null || Boolean(pendingLaunch)}
                  className="mt-1 block h-8 w-full text-[9px] text-paper file:mr-2 file:h-8 file:border file:border-line file:bg-ink-raised file:px-2 file:font-mono file:text-[9px]"
                />
              </label>
            </div>
            {selectedPublication?.coverImageUrl && !logo && (
              <p className="mt-1 text-[9px] text-faint">The publication cover will be reused as the token logo. Upload an image to replace it.</p>
            )}
            {(logo || selectedPublication?.coverImageUrl) && (
              <div className="mt-2 flex items-center gap-2 border border-line bg-panel/30 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoPreview ?? selectedPublication?.coverImageUrl ?? ''} alt="Token preview" className="h-12 w-12 rounded object-cover" />
                <div><p className="text-[10px] text-paper">{form.name.trim() || 'Token preview'} {form.symbol && `· ${form.symbol}`}</p><p className="text-[9px] text-faint">{form.description || 'Add a description to complete the preview.'}</p></div>
              </div>
            )}

            <p
              className={`text-[9px] leading-relaxed ${
                metadataTouched && !metadata.ok ? 'text-down' : 'text-faint'
              }`}
            >
              {metadataTouched && !metadata.ok
                ? metadata.blockers.join(' ')
                : 'Add a name, symbol, description and logo. MOSPHER hosts and verifies your metadata automatically; the generated HTTPS URI must fit Metaplex’s 200-byte limit. The DBC program still creates the SPL mint and on-chain metadata.'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void prepareLaunch()}
                disabled={
                  !createReady ||
                  loading !== null ||
                  pendingLaunch !== null ||
                  !metadataReady
                }
                className="btn btn-signal h-8 px-3 text-[9.5px] disabled:opacity-40"
              >
                <Rocket size={11} />
                {loading === 'upload' ? 'Uploading logo · generating metadata…' : loading === 'prepare' ? 'Verifying metadata · preparing launch transaction…' : launchButtonLabel}
              </button>
              <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                The DBC program creates the mint · your wallet and the new mint keypair sign
              </span>
            </div>

            {pendingLaunch && (
              <div className="space-y-2 border border-signal/40 bg-signal/[0.04] px-3 py-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
                  Review before wallet approval
                </p>
                <dl className="grid grid-cols-1 gap-1 text-[10px] sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-faint">New mint</dt>
                    <dd className="font-mono text-[9px] text-paper-dim">
                      {short(pendingLaunch.inspection.mint)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-faint">PoolConfig</dt>
                    <dd className="font-mono text-[9px] text-paper-dim">
                      {short(pendingLaunch.inspection.poolConfig)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-faint">Payer</dt>
                    <dd className="font-mono text-[9px] text-paper-dim">
                      {short(pendingLaunch.inspection.payer)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-faint">Network fee</dt>
                    <dd className="font-mono text-[9px] text-paper-dim">
                      {pendingLaunch.inspection.networkFeeLamports === null
                        ? '—'
                        : `${lamportsToSol(String(pendingLaunch.inspection.networkFeeLamports)) ?? '—'} SOL`}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-faint">Estimated total cost</dt>
                    <dd className="font-mono text-[9px] text-paper-dim">
                      {pendingLaunch.inspection.estimatedCostLamports === null
                        ? '—'
                        : `${lamportsToSol(String(pendingLaunch.inspection.estimatedCostLamports)) ?? '—'} SOL`}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-faint">Required signers</dt>
                    <dd className="text-right font-mono text-[9px] text-paper-dim">
                      creator wallet + new mint keypair
                    </dd>
                  </div>
                </dl>
                <p className="text-[9px] leading-relaxed text-faint">
                  Nothing is signed yet. The transaction already passed a read-only simulation. Your
                  wallet will show the same payer, mint and DBC program; approve only if they match,
                  otherwise discard.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void approveLaunch()}
                    disabled={loading !== null || wrongNetwork}
                    className="btn btn-signal h-8 px-3 text-[9.5px] disabled:opacity-40"
                  >
                    <Wallet size={11} />
                    Approve in wallet
                  </button>
                  <button
                    type="button"
                    onClick={cancelLaunch}
                    disabled={loading !== null}
                    className="btn btn-outline h-8 px-3 text-[9.5px] disabled:opacity-40"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {createdMint && (
              <p className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
                New mint:
                <a
                  href={explorer(createdMint, 'address', cluster)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 font-mono text-[9px] text-signal hover:text-paper"
                >
                  {short(createdMint)} <ExternalLink size={9} />
                </a>
              </p>
            )}

            <p className="text-[9.5px] leading-relaxed text-faint">
              Creator claims are signed by the current on-chain pool creator. MOSPHER partner fees
              are separate: they belong to the configured fee-claimer wallet, which signs its own
              claim in the partner section below. Neither wallet can claim the other&apos;s fees.
            </p>
          </div>
        ) : null}
      </section>

      <section className="border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            <ShieldCheck size={12} className="text-signal" /> Meteora PoolConfig setup
          </h2>
          <span
            className={`font-mono text-[8px] uppercase tracking-[0.12em] ${
              configPhase === 'verified'
                ? 'text-up'
                : configPhase === 'confirmed'
                  ? 'text-down'
                  : configPhase === 'idle'
                    ? 'text-faint'
                    : 'text-signal'
            }`}
          >
            {status?.configAddress && configPhase === 'idle'
              ? 'Configured'
              : configPhaseLabel(configPhase)}
          </span>
        </div>

        <div className="space-y-3 px-4 py-3">
          <p className="text-[10.5px] leading-relaxed text-faint">
            This is a one-time, immutable template for Devnet. The connected wallet pays and signs;
            a fresh PoolConfig keypair is generated in this browser and discarded after signing.
            MOSPHER never asks for a seed phrase, a private key or a keypair file.
          </p>

          {status?.configAddress ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
              <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                PoolConfig
              </span>
              <a
                href={explorer(status.configAddress, 'address', cluster)}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 font-mono text-[9px] text-signal hover:text-paper"
              >
                {short(status.configAddress)} <ExternalLink size={9} />
              </a>
            </div>
          ) : configCreation ? (
            <div className="space-y-2">
              <dl className="grid grid-cols-1 gap-1 text-[10px] sm:grid-cols-2">
                {templateRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5"
                  >
                    <dt className="text-faint">{row.label}</dt>
                    <dd className="text-right font-mono text-[9px] text-paper-dim">{row.value}</dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                  <dt className="text-faint">Partner fee claimer (target)</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {configCreation.feeClaimer ? short(configCreation.feeClaimer) : 'Not set'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                  <dt className="text-faint">Leftover receiver (target)</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {configCreation.leftoverReceiver
                      ? short(configCreation.leftoverReceiver)
                      : 'Not set'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                  <dt className="text-faint">Minimum payer balance</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {lamportsToSol(configCreation.estimatedRequiredLamports) ?? '—'} SOL
                  </dd>
                </div>
              </dl>

              {configCreation.blockers.length > 0 && (
                <div className="space-y-1.5">
                  {configCreation.blockers.map((blocker) => (
                    <p
                      key={blocker}
                      className="flex items-start gap-1.5 border-l-2 border-down/60 bg-down/[0.04] px-2.5 py-1.5 text-[10px] leading-relaxed text-muted"
                    >
                      <AlertTriangle size={11} className="mt-0.5 shrink-0 text-down" />
                      {blocker}
                    </p>
                  ))}
                </div>
              )}

              <dl className="grid grid-cols-1 gap-1 text-[10px] sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                  <dt className="text-faint">Connected wallet</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {creator ? short(creator) : 'Not connected'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border border-line/60 px-2.5 py-1.5">
                  <dt className="text-faint">Linked payout wallet</dt>
                  <dd className="font-mono text-[9px] text-paper-dim">
                    {profileWallet ? short(profileWallet) : 'Not linked · any wallet allowed'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void prepareConfig()}
                  disabled={!prepareGate.enabled}
                  aria-describedby={
                    !prepareGate.enabled && prepareGate.reason
                      ? 'config-prepare-reason'
                      : undefined
                  }
                  className="btn btn-outline h-8 px-3 text-[9.5px] disabled:opacity-40"
                >
                  <Loader2
                    size={11}
                    className={loading === 'config' ? 'animate-spin' : ''}
                  />
                  Prepare config transaction
                </button>
                <button
                  type="button"
                  onClick={() => void signConfig()}
                  disabled={!signGate.enabled}
                  aria-describedby={
                    !signGate.enabled && signGate.reason ? 'config-sign-reason' : undefined
                  }
                  className="btn btn-signal h-8 px-3 text-[9.5px] disabled:opacity-40"
                >
                  <ShieldCheck size={11} /> Review &amp; sign in wallet
                </button>
              </div>

              {!prepareGate.enabled && prepareGate.reason && (
                <p
                  id="config-prepare-reason"
                  className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted"
                >
                  <AlertTriangle size={11} className="mt-0.5 shrink-0 text-down" />
                  {prepareGate.reason}
                </p>
              )}
              {!signGate.enabled &&
                signGate.reason &&
                (preparedTransaction || configPhase !== 'idle') && (
                  <p
                    id="config-sign-reason"
                    className="flex items-start gap-1.5 text-[10px] leading-relaxed text-faint"
                  >
                    <ShieldCheck size={11} className="mt-0.5 shrink-0 text-signal" />
                    {signGate.reason}
                  </p>
                )}
              {walletProfileMismatch && (
                <p className="text-[9px] leading-relaxed text-faint">
                  The configuration payer must be the payout wallet linked to this profile.
                  Switch wallets in the header, or update the linked payout wallet first.
                </p>
              )}

              {preparedConfig && (
                <div className="space-y-1.5 border border-line/60 px-2.5 py-2">
                  <p className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                    Reviewed transaction
                  </p>
                  <p className="text-[10px] leading-relaxed text-muted">
                    New config account{' '}
                    <span className="font-mono text-[9px] text-paper-dim">
                      {short(preparedConfig)}
                    </span>
                    . Signers: your connected wallet (payer) and this browser&apos;s config keypair.
                    Nothing is sent until you approve it in the wallet.
                  </p>
                  {configSignature && (
                    <a
                      href={explorer(configSignature, 'tx', cluster)}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 font-mono text-[9px] text-signal hover:text-paper"
                    >
                      {short(configSignature)} <ExternalLink size={9} />
                    </a>
                  )}
                </div>
              )}

              {configVerification && configVerification.state === 'pending' && (
                <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-signal">
                  <Loader2 size={11} className="animate-spin" /> Reading the confirmed config…
                </p>
              )}

              {configVerification && configVerification.state === 'verified' && (
                <div className="space-y-1.5 border-l-2 border-up/60 bg-up/[0.04] px-2.5 py-2">
                  <p className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-up">
                    <Check size={11} /> Configuration verified
                  </p>
                  <p className="text-[10px] leading-relaxed text-muted">
                    Fee claimer{' '}
                    <span className="font-mono text-[9px] text-paper-dim">
                      {short(configVerification.snapshot?.feeClaimer ?? '')}
                    </span>
                    , creator share {configVerification.snapshot?.creatorTradingFeePercentage ?? '—'}%
                    and zero pool-creation fee were read back from Devnet. Token launching stays
                    off until an operator records the config and a verified launch.
                  </p>
                  <p className="font-mono text-[8px] leading-relaxed text-faint">
                    Next: set SOLANA_DBC_CONFIG_ADDRESS={configVerification.config} and keep
                    SOLANA_DBC_ENABLE_CREATE=false.
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </section>

      <section className="border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            <Coins size={12} className="text-signal" /> Your created tokens
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            On-chain only
          </span>
        </div>

        {poolError && <p className="border-b border-line px-4 py-3 text-[10.5px] text-down">{poolError}</p>}

        {!creator ? (
          <p className="px-4 py-8 text-center text-[11px] leading-relaxed text-faint">
            Connect a wallet to read the bonding-curve pools it created.
          </p>
        ) : loading === 'pools' && !pools ? (
          <p className="px-4 py-6 text-[11px] text-faint">Reading pools from the DBC program…</p>
        ) : !pools || pools.length === 0 ? (
          <p className="px-4 py-8 text-center text-[11px] leading-relaxed text-faint">
            No bonding-curve pool was created by this wallet on {cluster}. Created tokens appear here
            after their launch transaction confirms.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {pools.map((pool) => {
              const unclaimed = pool.creatorFees?.unclaimedQuote ?? '0';
              const claimable = sumLamports([unclaimed]) > BigInt(0);
              return (
                <li key={pool.pool} className="px-4 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-signal">
                        {stateLabel(pool)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <a
                          href={explorer(pool.baseMint, 'address', cluster)}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 font-mono text-[9px] text-paper hover:text-signal"
                        >
                          Mint {short(pool.baseMint)} <ExternalLink size={9} />
                        </a>
                        <a
                          href={explorer(pool.pool, 'address', cluster)}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 font-mono text-[9px] text-faint hover:text-signal"
                        >
                          Pool {short(pool.pool)} <ExternalLink size={9} />
                        </a>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 font-mono text-[9px]">
                      <span className="text-faint">
                        Creator share{' '}
                        <span className="text-paper-dim">
                          {pool.creatorTradingFeePercentage === null
                            ? '—'
                            : `${pool.creatorTradingFeePercentage}%`}
                        </span>
                      </span>
                      <span className="text-faint">
                        Curve{' '}
                        <span className="text-paper-dim">
                          {pool.curveProgress === null
                            ? '—'
                            : `${Math.min(100, Math.max(0, pool.curveProgress * 100)).toFixed(1)}%`}
                        </span>
                      </span>
                      <span className="text-faint">
                        Unclaimed{' '}
                        <span className={claimable ? 'text-up' : 'text-paper-dim'}>
                          {lamportsToSol(unclaimed) ?? '—'} SOL
                        </span>
                      </span>
                      <span className="text-faint">
                        Claimed{' '}
                        <span className="text-paper-dim">
                          {lamportsToSol(pool.creatorFees?.claimedQuote ?? '0') ?? '—'} SOL
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-2">
                    <p className="text-[9px] leading-relaxed text-faint">
                      Fees are read from the pool account. Base-token fees:{' '}
                      {pool.creatorFees?.unclaimedBase && pool.creatorFees.unclaimedBase !== '0'
                        ? `${pool.creatorFees.unclaimedBase} base units`
                        : 'none accrued'}
                      . Volume is not stored by the program, so it is not estimated.
                    </p>
                    <button
                      type="button"
                      onClick={() => void claim(pool)}
                      disabled={!claimable || loading !== null || wrongNetwork}
                      className="btn btn-outline h-7 px-2.5 text-[8.5px] disabled:opacity-40"
                    >
                      {claimingPool === pool.pool ? (
                        <>
                          <Loader2 size={10} className="animate-spin" /> Claiming…
                        </>
                      ) : (
                        <>
                          <Coins size={10} /> Claim creator fees
                        </>
                      )}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border border-line">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            <ShieldCheck size={12} className="text-signal" /> MOSPHER partner fees
          </h2>
          <span
            className={`font-mono text-[8px] uppercase tracking-[0.12em] ${
              isFeeClaimer ? 'text-up' : 'text-faint'
            }`}
          >
            {isFeeClaimer ? 'Fee-claimer wallet connected' : 'Fee-claimer wallet only'}
          </span>
        </div>

        {!snapshot ? (
          <p className="px-4 py-6 text-[11px] leading-relaxed text-faint">
            {status?.configAddress
              ? 'The configured PoolConfig could not be read on this RPC right now, so partner fees cannot be shown. No balance is invented.'
              : 'Partner fees become readable once the MOSPHER PoolConfig exists. No balance is invented before then.'}
          </p>
        ) : !isFeeClaimer ? (
          <div className="space-y-1 px-4 py-4">
            <p className="text-[11px] leading-relaxed text-muted">
              MOSPHER&apos;s partner share accrues to the on-chain fee claimer{' '}
              <span className="font-mono text-[9px] text-paper-dim">
                {feeClaimerAddress ? short(feeClaimerAddress) : expectedFeeClaimer ? short(expectedFeeClaimer) : 'not set'}
              </span>
              . Connect that wallet to see and claim it.
            </p>
            <p className="text-[9.5px] leading-relaxed text-faint">
              Creator earnings above are separate: a creator can never claim partner fees and the
              fee claimer can never claim creator fees. The program checks the signer for both.
            </p>
          </div>
        ) : (
          <div className="space-y-2 px-4 py-3">
            <p className="text-[9.5px] leading-relaxed text-faint">
              Every pool created from the configured PoolConfig is listed here. Figures come from
              the DBC program, not a MOSPHER ledger.
            </p>
            {partnerError && <p className="text-[10.5px] text-down">{partnerError}</p>}
            {loading === 'partner' && !partnerPools ? (
              <p className="py-3 text-[11px] text-faint">Reading partner pools from Devnet…</p>
            ) : !partnerPools || partnerPools.length === 0 ? (
              <p className="py-3 text-[11px] leading-relaxed text-faint">
                No pool has been created from this PoolConfig on {cluster} yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {partnerPools.map((pool) => {
                  const unclaimed = pool.partnerFees?.unclaimedQuote ?? '0';
                  const claimable = sumLamports([unclaimed]) > BigInt(0);
                  return (
                    <li key={pool.pool} className="py-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-signal">
                            {stateLabel(pool)}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <a
                              href={explorer(pool.pool, 'address', cluster)}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 font-mono text-[9px] text-paper hover:text-signal"
                            >
                              Pool {short(pool.pool)} <ExternalLink size={9} />
                            </a>
                            <span className="font-mono text-[9px] text-faint">
                              Mint {short(pool.baseMint)}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 font-mono text-[9px]">
                          <span className="text-faint">
                            Unclaimed{' '}
                            <span className={claimable ? 'text-up' : 'text-paper-dim'}>
                              {lamportsToSol(unclaimed) ?? '—'} SOL
                            </span>
                          </span>
                          <span className="text-faint">
                            Partner claimed{' '}
                            <span className="text-paper-dim">
                              {lamportsToSol(pool.partnerFees?.claimedQuote ?? '0') ?? '—'} SOL
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => void claimPartner(pool)}
                            disabled={!claimable || loading !== null || wrongNetwork}
                            className="btn btn-outline h-7 px-2.5 text-[8.5px] disabled:opacity-40"
                          >
                            {claimingPool === pool.pool && loading === 'partner-claim' ? (
                              <>
                                <Loader2 size={10} className="animate-spin" /> Claiming…
                              </>
                            ) : (
                              <>
                                <ShieldCheck size={10} /> Claim partner fees
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[9px] leading-relaxed text-faint">
                        Base-token partner fees:{' '}
                        {pool.partnerFees?.unclaimedBase && pool.partnerFees.unclaimedBase !== '0'
                          ? `${pool.partnerFees.unclaimedBase} base units`
                          : 'none accrued'}
                        . The claim is fixed to the fee-claimer wallet; no arbitrary receiver is
                        accepted.
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {sessionClaims.length > 0 && (
        <section className="border border-line">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
              Claims signed in this session
            </h2>
          </div>
          <ul className="divide-y divide-line">
            {sessionClaims.map((entry) => (
              <li
                key={entry.signature}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 font-mono text-[9px]"
              >
                <span className="text-faint">
                  {entry.scope === 'partner' ? 'Partner pool' : 'Creator pool'}{' '}
                  {short(entry.pool)}
                </span>
                <a
                  href={explorer(entry.signature, 'tx', cluster)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 text-signal hover:text-paper"
                >
                  {short(entry.signature)} <ArrowUpRight size={9} />
                </a>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-2.5 text-[9px] leading-relaxed text-faint">
            On-chain claim history is not indexed by MOSPHER. Cumulative claimed fees above come from
            the pool account; this list only records transactions signed in this browser session.
          </p>
        </section>
      )}

      <section className="border border-line">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">
            Publication associations
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            {associations.length} attached
          </span>
        </div>
        {associations.length === 0 ? (
          <p className="px-4 py-6 text-[11px] leading-relaxed text-faint">
            No story has an associated token yet. Open a story in the editor and use the SPL token
            association panel to attach a verified mint.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {associations.map((token) => (
              <li
                key={`${token.articleSlug}:${token.mint}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-paper">
                    {token.symbol ?? 'Unknown symbol'}{' '}
                    <span className="text-faint">· {token.name ?? 'Mint-only metadata'}</span>
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                    {token.articleTitle} · {short(token.mint)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={`/news/${token.articleSlug}`}
                    className="font-mono text-[8px] uppercase tracking-[0.1em] text-signal hover:text-paper"
                  >
                    Story
                  </a>
                  <a
                    href={explorer(token.mint, 'address', token.cluster)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-mono text-[8px] text-faint hover:text-signal"
                  >
                    Mint <ExternalLink size={9} />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="border-l-2 border-down/60 bg-down/5 px-3 py-2 text-[11px] text-down">
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="inline-flex items-start gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-up"
        >
          <Check size={11} className="mt-0.5 shrink-0" /> {notice}
        </p>
      )}

      <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-faint">
        <ShieldCheck size={11} className="mt-0.5 shrink-0 text-signal" />
        MOSPHER never creates a token for you, never holds a private key or seed phrase, and never
        signs a launch or claim. Trading fees are paid by traders to the pool, not by MOSPHER, and
        only accrue on the curve and post-graduation venue described above. Buying a token is never
        support for MOSPHER or its journalists.
      </p>
    </div>
  );
}
