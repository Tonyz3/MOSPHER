import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  configPhaseLabel,
  describeConfigPrepareGate,
  describeConfigSignGate,
  describeFeeClaimer,
  type ConfigPhase,
  type ConfigPrepareGateInput,
} from '@/lib/solana/dbc-config-ui';

/**
 * The Creator Studio must never leave a disabled button unexplained and must
 * never enable Prepare for an unauthorised or mismatched wallet. These are the
 * exact client-side gates; the API still re-checks every rule server-side.
 */

const WALLET = '7mjn9SgNRVQV7BtJk68K94z7DCUa1mLvcCGDrXJn15bw';
const OTHER = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin';

const ready = (overrides: Partial<ConfigPrepareGateInput> = {}): ConfigPrepareGateInput => ({
  isAdministrator: true,
  statusLoaded: true,
  statusError: null,
  creation: { allowed: true, blockers: [] },
  configAddress: null,
  wallet: WALLET,
  wrongNetwork: false,
  profileWallet: null,
  busy: false,
  phase: 'idle',
  ...overrides,
});

describe('Prepare configuration gate', () => {
  it('enables only when admin, readiness, wallet, network and profile all agree', () => {
    const gate = describeConfigPrepareGate(ready());
    assert.equal(gate.enabled, true);
    assert.equal(gate.reason, null);
  });

  it('disables for a non-administrator and explains why', () => {
    const gate = describeConfigPrepareGate(ready({ isAdministrator: false }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /administrator/i);
  });

  it('explains a readiness read failure', () => {
    const gate = describeConfigPrepareGate(
      ready({ statusError: 'RPC unavailable', creation: null, statusLoaded: false }),
    );
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /RPC unavailable/);
  });

  it('explains while readiness is still loading', () => {
    const gate = describeConfigPrepareGate(ready({ statusLoaded: false, creation: null }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /Reading configuration readiness/);
  });

  it('explains a missing readiness payload', () => {
    const gate = describeConfigPrepareGate(ready({ creation: null }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /did not return configuration readiness/);
  });

  it('explains an already-configured PoolConfig', () => {
    const gate = describeConfigPrepareGate(
      ready({ configAddress: '11111111111111111111111111111111' }),
    );
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /already configured/);
  });

  it('surfaces the first environment blocker', () => {
    const gate = describeConfigPrepareGate(
      ready({ creation: { allowed: false, blockers: ['Devnet only', 'Missing role'] } }),
    );
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /Devnet only/);
  });

  it('explains when a transaction is already prepared', () => {
    const gate = describeConfigPrepareGate(ready({ phase: 'prepared' }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /already prepared/);
  });

  it('explains while submitted or already verified', () => {
    assert.match(
      describeConfigPrepareGate(ready({ phase: 'submitted' })).reason ?? '',
      /submitted/,
    );
    assert.match(
      describeConfigPrepareGate(ready({ phase: 'verified' })).reason ?? '',
      /already verified/,
    );
  });

  it('asks for a wallet', () => {
    const gate = describeConfigPrepareGate(ready({ wallet: null }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /Connect the wallet/);
  });

  it('rejects a wrong network with a switch instruction', () => {
    const gate = describeConfigPrepareGate(ready({ wrongNetwork: true }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /Devnet/);
  });

  it('rejects a wallet that does not match the linked payout wallet', () => {
    const gate = describeConfigPrepareGate(
      ready({ wallet: OTHER, profileWallet: WALLET }),
    );
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /does not match the payout wallet/);
  });

  it('allows any connected wallet when the profile has no linked wallet', () => {
    assert.equal(describeConfigPrepareGate(ready({ profileWallet: null })).enabled, true);
  });

  it('explains an in-flight preparation', () => {
    const gate = describeConfigPrepareGate(ready({ busy: true }));
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /Preparing/);
  });

  it('always supplies a reason whenever it is disabled', () => {
    const phases: ConfigPhase[] = [
      'idle',
      'prepared',
      'awaiting-approval',
      'submitted',
      'confirmed',
      'verified',
    ];
    for (const phase of phases) {
      const gate = describeConfigPrepareGate(ready({ phase }));
      if (!gate.enabled) assert.ok(gate.reason, `phase ${phase} must explain itself`);
    }
  });
});

describe('Approve configuration gate', () => {
  const signReady = {
    isAdministrator: true,
    prepared: true,
    phase: 'prepared' as ConfigPhase,
    wallet: WALLET,
    wrongNetwork: false,
    profileWallet: null,
    busy: false,
  };

  it('enables only with a prepared transaction and a valid wallet', () => {
    const gate = describeConfigSignGate(signReady);
    assert.equal(gate.enabled, true);
    assert.equal(gate.reason, null);
  });

  it('asks to prepare first', () => {
    const gate = describeConfigSignGate({ ...signReady, prepared: false });
    assert.equal(gate.enabled, false);
    assert.match(gate.reason ?? '', /Prepare the configuration transaction first/);
  });

  it('blocks non-administrators and mismatched wallets', () => {
    assert.match(
      describeConfigSignGate({ ...signReady, isAdministrator: false }).reason ?? '',
      /administrator/i,
    );
    assert.match(
      describeConfigSignGate({ ...signReady, profileWallet: OTHER }).reason ?? '',
      /does not match/,
    );
  });

  it('blocks a wrong network, a missing wallet and a verified config', () => {
    assert.match(
      describeConfigSignGate({ ...signReady, wrongNetwork: true }).reason ?? '',
      /Devnet/,
    );
    assert.match(
      describeConfigSignGate({ ...signReady, wallet: null }).reason ?? '',
      /Connect the wallet/,
    );
    assert.match(
      describeConfigSignGate({ ...signReady, phase: 'verified' }).reason ?? '',
      /already verified/,
    );
  });

  it('always supplies a reason whenever it is disabled', () => {
    const gate = describeConfigSignGate({ ...signReady, prepared: false });
    assert.equal(gate.enabled, false);
    assert.ok(gate.reason);
  });
});

describe('Configuration phase labels', () => {
  it('labels every phase honestly', () => {
    assert.equal(configPhaseLabel('idle'), 'Not prepared');
    assert.match(configPhaseLabel('prepared'), /approval required/);
    assert.match(configPhaseLabel('awaiting-approval'), /Waiting/);
    assert.match(configPhaseLabel('submitted'), /pending confirmation/);
    assert.match(configPhaseLabel('confirmed'), /verification failed/);
    assert.match(configPhaseLabel('verified'), /Verified on Devnet/);
  });
});

describe('Fee-claimer summary', () => {
  const format = (address: string) => address.slice(0, 4);

  it('prefers the decoded on-chain claimer over the expected value', () => {
    assert.equal(
      describeFeeClaimer(
        { onChain: WALLET, expected: OTHER, configured: true },
        format,
      ),
      '7mjn',
    );
  });

  it('says the configured claimer is unreadable, never "not configured"', () => {
    const label = describeFeeClaimer(
      { onChain: null, expected: OTHER, configured: true },
      format,
    );
    assert.match(label, /Unreadable/);
    assert.match(label, /expected 9xQe/);
    assert.doesNotMatch(label, /Not configured/);
  });

  it('handles a configured config without an expected claimer', () => {
    assert.equal(
      describeFeeClaimer({ onChain: null, expected: null, configured: true }, format),
      'Configured · unreadable',
    );
  });

  it('labels the expected value as expected before a config exists', () => {
    assert.equal(
      describeFeeClaimer({ onChain: null, expected: OTHER, configured: false }, format),
      'Expected 9xQe',
    );
  });

  it('is explicit when nothing is known', () => {
    assert.equal(
      describeFeeClaimer({ onChain: null, expected: null, configured: false }, format),
      'Not set',
    );
  });
});
