/**
 * Pure disabled-state logic for the wallet-signed PoolConfig workflow.
 *
 * The Creator Studio renders one Prepare button and one approval button. Every
 * reason a button cannot be used is decided here so it can be tested without a
 * browser and so the UI can always explain itself instead of leaving a control
 * mysteriously greyed out.
 *
 * These helpers do not decide authorisation. The API routes still call
 * `requireAdministrator` and re-check the wallet/profile match server-side; this
 * only mirrors those rules for the person looking at the page.
 */

export type ConfigPhase =
  | 'idle'
  | 'prepared'
  | 'awaiting-approval'
  | 'submitted'
  | 'confirmed'
  | 'verified';

export type ConfigCreationReadiness = {
  allowed: boolean;
  blockers: string[];
};

export type ConfigPrepareGateInput = {
  /** Server-derived: the signed-in profile can administer monetisation. */
  isAdministrator: boolean;
  /** A status request has completed (successfully or not). */
  statusLoaded: boolean;
  statusError: string | null;
  creation: ConfigCreationReadiness | null;
  /** Set once a real PoolConfig is recorded; creation is then closed. */
  configAddress: string | null;
  /** Connected wallet public key, if any. */
  wallet: string | null;
  wrongNetwork: boolean;
  /** The payout wallet linked to the profile, if any. */
  profileWallet: string | null;
  /** A config transaction request is in flight. */
  busy: boolean;
  phase: ConfigPhase;
};

export type ConfigActionGate = {
  enabled: boolean;
  /** Always set when `enabled` is false. */
  reason: string | null;
};

const ADMIN_REASON =
  'Only an administrator editor can create the MOSPHER PoolConfig. This account is not authorised; ask an administrator to sign in.';

const MISMATCH_REASON =
  'The connected wallet does not match the payout wallet linked to this profile. The configuration payer must be the linked wallet.';

export const describeConfigPrepareGate = (
  input: ConfigPrepareGateInput,
): ConfigActionGate => {
  const blocked = (reason: string): ConfigActionGate => ({ enabled: false, reason });

  if (!input.isAdministrator) return blocked(ADMIN_REASON);
  if (input.statusError) {
    return blocked(`Configuration readiness could not be read: ${input.statusError}`);
  }
  if (!input.statusLoaded) return blocked('Reading configuration readiness from the server…');
  if (!input.creation) {
    return blocked('The server did not return configuration readiness. Refresh the status and try again.');
  }
  if (input.configAddress) {
    return blocked('A PoolConfig is already configured, so a second one cannot be created here.');
  }
  if (!input.creation.allowed) {
    const detail = input.creation.blockers[0];
    return blocked(
      detail
        ? `Configuration creation is blocked: ${detail}`
        : 'Configuration creation is blocked by the current environment.',
    );
  }
  if (input.phase === 'prepared' || input.phase === 'awaiting-approval') {
    return blocked('A configuration transaction is already prepared below. Review and approve it, or start again after it is resolved.');
  }
  if (input.phase === 'submitted') {
    return blocked('The configuration transaction is submitted and being verified. Wait for the result.');
  }
  if (input.phase === 'verified') {
    return blocked('This PoolConfig is already verified. No second configuration is needed.');
  }
  if (!input.wallet) {
    return blocked('Connect the wallet that should pay for and sign the configuration transaction.');
  }
  if (input.wrongNetwork) {
    return blocked('Switch the wallet to Devnet before preparing the configuration transaction.');
  }
  if (input.profileWallet && input.profileWallet !== input.wallet) return blocked(MISMATCH_REASON);
  if (input.busy) return blocked('Preparing the configuration transaction…');
  return { enabled: true, reason: null };
};

export type ConfigSignGateInput = {
  isAdministrator: boolean;
  prepared: boolean;
  phase: ConfigPhase;
  wallet: string | null;
  wrongNetwork: boolean;
  profileWallet: string | null;
  busy: boolean;
};

export const describeConfigSignGate = (input: ConfigSignGateInput): ConfigActionGate => {
  const blocked = (reason: string): ConfigActionGate => ({ enabled: false, reason });

  if (!input.isAdministrator) return blocked(ADMIN_REASON);
  if (input.phase === 'verified') return blocked('This configuration is already verified.');
  if (!input.prepared) return blocked('Prepare the configuration transaction first.');
  if (!input.wallet) return blocked('Connect the wallet that will approve the transaction.');
  if (input.wrongNetwork) return blocked('Switch the wallet to Devnet before approving.');
  if (input.profileWallet && input.profileWallet !== input.wallet) return blocked(MISMATCH_REASON);
  if (input.phase === 'awaiting-approval') return blocked('Waiting for the wallet to approve…');
  if (input.phase === 'submitted') {
    return blocked('The transaction is submitted and being verified. Wait for the result.');
  }
  if (input.busy) return blocked('Waiting for the wallet…');
  return { enabled: true, reason: null };
};

export const configPhaseLabel = (phase: ConfigPhase): string => {
  switch (phase) {
    case 'prepared':
      return 'Prepared · wallet approval required';
    case 'awaiting-approval':
      return 'Waiting for wallet approval';
    case 'submitted':
      return 'Submitted · pending confirmation';
    case 'confirmed':
      return 'Confirmed · verification failed';
    case 'verified':
      return 'Verified on Devnet';
    default:
      return 'Not prepared';
  }
};

/**
 * Describes the partner fee claimer without ever confusing the expected
 * template value with the decoded on-chain one, or an unreadable config with a
 * missing config.
 *
 * The label is deliberately not "Not configured" when a config is registered:
 * that wording previously appeared while the setup terms showed a target
 * address, which read like a contradiction.
 */
export const describeFeeClaimer = (
  input: {
    /** Decoded from the on-chain PoolConfig, if it could be read. */
    onChain: string | null;
    /** The expected value from DBC_FEE_CLAIMER, if set. */
    expected: string | null;
    /** SOLANA_DBC_CONFIG_ADDRESS is set. */
    configured: boolean;
  },
  format: (address: string) => string = (address) => address,
): string => {
  if (input.onChain) return format(input.onChain);
  if (input.configured) {
    return input.expected
      ? `Unreadable · expected ${format(input.expected)}`
      : 'Configured · unreadable';
  }
  if (input.expected) return `Expected ${format(input.expected)}`;
  return 'Not set';
};
