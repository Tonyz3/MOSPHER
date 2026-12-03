import { PublishingError } from '@/lib/publishing/errors';
import type { PumpFunStatus } from '@/lib/solana/types';

/**
 * Pump.fun launch integration is intentionally *prepared*, not implemented.
 *
 * There is no public, versioned Pump.fun launch API that this project has
 * verified, and a token launch moves real money. Claiming support before the
 * contract, fee accounts and failure modes are tested would be exactly the kind
 * of fake success state MOSPHER forbids. This module therefore exposes a
 * capability record and a hard failure path. When a verified integration
 * exists, it should be added behind the same interface and the status fields
 * below flipped only with tests and an audited transaction builder.
 */
export const getPumpFunStatus = (): PumpFunStatus => ({
  available: false,
  prepared: true,
  verified: false,
  reason:
    'Pump.fun launch is prepared but not implemented. No launch transaction is built or sent, and no API is called. This build cannot mint or launch a token.',
  requiredEnv: ['PUMPFUN_API_BASE_URL', 'PUMPFUN_API_KEY', 'PUMPFUN_LAUNCH_VERIFIED=true'],
});

export class PumpFunUnavailableError extends PublishingError {
  constructor() {
    super(
      'NOT_IMPLEMENTED',
      'Pump.fun launch is not implemented in this build. Nothing was prepared, signed or sent.',
    );
    this.name = 'PumpFunUnavailableError';
  }
}

/** Always throws. A future implementation must verify the launch on-chain before returning. */
export const launchPumpFunToken = async (): Promise<never> => {
  throw new PumpFunUnavailableError();
};
