import { AlertTriangle, Lock } from 'lucide-react';
import type { PumpFunStatus } from '@/lib/solana/types';

/**
 * Pump.fun is shown as prepared-but-unavailable. There is no launch button that
 * pretends to work: the panel explains exactly what is missing and which server
 * settings a future, verified integration would require.
 */
export function PumpFunPanel({ status }: { status: PumpFunStatus }) {
  return (
    <section className="border border-line">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
          Pump.fun launch
        </h2>
        <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.12em] text-signal">
          <Lock size={9} /> Not live
        </span>
      </div>
      <div className="space-y-2.5 p-3">
        <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
          <AlertTriangle size={11} className="mt-0.5 shrink-0 text-signal" />
          Prepared, not implemented. This build cannot mint or launch a token, and no API is called.
        </p>
        <p className="text-[9.5px] leading-relaxed text-faint">
          A launch moves real money. It will only be enabled behind a verified transaction builder
          and a tested contract, never a simulated success state.
        </p>
        <div className="border-t border-line pt-2">
          <p className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-faint">
            Required server settings (not set)
          </p>
          <ul className="mt-1 space-y-0.5">
            {status.requiredEnv.map((name) => (
              <li key={name} className="font-mono text-[8px] text-paper-dim">
                {name}
              </li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          disabled
          title="Pump.fun launch is not implemented in this build."
          className="btn btn-outline h-8 w-full cursor-not-allowed text-[9.5px] opacity-40"
        >
          Launch unavailable
        </button>
      </div>
    </section>
  );
}
