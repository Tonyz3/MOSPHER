import { verificationMeta } from '@/lib/verification';
import type { Verification } from '@/lib/types';

const tones: Record<Verification, string> = {
  verified: 'border-up/35 text-up',
  unverified: 'border-line-strong text-muted',
  disputed: 'border-down/40 text-down',
  corrected: 'border-signal/45 text-signal',
  retracted: 'border-down/50 text-down',
};

export function VerificationBadge({
  status,
  withTooltip = true,
  className = '',
}: {
  status: Verification;
  withTooltip?: boolean;
  className?: string;
}) {
  const meta = verificationMeta[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] ${tones[status]} ${className}`.trim()}
      title={withTooltip ? meta.description : undefined}
    >
      <span className="h-1 w-1 rounded-full bg-current" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
