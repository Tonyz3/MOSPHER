/**
 * Client-safe launch readiness copy.
 *
 * This module deliberately has no imports. The DBC status endpoint pulls the
 * Meteora SDK and the Solana RPC on the server, so client components receive
 * only plain JSON and map it to one of three honest states:
 *
 * - `preview`: no usable PoolConfig, so nothing can be submitted;
 * - `configuration-ready`: the config passed policy but creation is switched off;
 * - `launch-enabled`: the operator has enabled creation.
 *
 * A null status (still loading or failed to load) is treated as `preview`, never
 * as enabled.
 */
export type LaunchState = 'preview' | 'configuration-ready' | 'launch-enabled';

export type LaunchReadiness = {
  state: LaunchState;
  label: string;
  headline: string;
  detail: string;
};

export type LaunchStatusInput =
  | {
      available: boolean;
      createEnabled: boolean;
      verified?: boolean;
    }
  | null
  | undefined;

export const launchReadiness = (status: LaunchStatusInput): LaunchReadiness => {
  if (status?.available && status.createEnabled) {
    return {
      state: 'launch-enabled',
      label: status.verified ? 'Launch enabled · verified' : 'Launch enabled',
      headline: 'Meteora launches are enabled on this Devnet workspace.',
      detail:
        'Your wallet signs the launch transaction. MOSPHER never creates, funds or signs a token for you. Publishing a story still never requires a token.',
    };
  }

  if (status?.available) {
    return {
      state: 'configuration-ready',
      label: 'Configuration ready',
      headline: 'The Devnet PoolConfig passed MOSPHER policy.',
      detail:
        'Creation is still switched off until a verified Devnet launch is recorded. The launch form is a preview and cannot submit a transaction yet.',
    };
  }

  return {
    state: 'preview',
    label: 'Preview',
    headline: 'Meteora token launches are being prepared.',
    detail:
      'The Devnet PoolConfig and verification are pending, so nothing can be submitted yet. You can review the launch form and fee terms below; no token is created by previewing.',
  };
};
