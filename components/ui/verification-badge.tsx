import { verificationMeta } from '@/lib/verification';
import type { Verification } from '@/lib/types';

const tones: Record<Verification, string> = {
  confirmed: 'border-up/35 text-up',
  developing: 'border-signal/40 text-signal',
  unverified: 'border-line-strong text-muted',
  disputed: 'border-down/35 text-down',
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
      <span
        className={`h-1 w-1 rounded-full bg-current ${status === 'developing' ? 'animate-blink' : ''}`}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
