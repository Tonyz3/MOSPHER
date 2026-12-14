import { verificationMeta } from '@/lib/verification';
import type { Verification } from '@/lib/types';

const order: Verification[] = ['verified', 'unverified', 'disputed', 'corrected', 'retracted'];

const toneClass: Record<Verification, string> = {
  verified: 'bg-up',
  unverified: 'bg-line-strong',
  disputed: 'bg-down',
  corrected: 'bg-signal',
  retracted: 'bg-down',
};

export function StandardsLadder() {
  return (
    <ol className="grid grid-cols-1 border-t border-line sm:grid-cols-2 lg:grid-cols-5">
      {order.map((status, index) => {
        const meta = verificationMeta[status];
        return (
          <li
            key={status}
            className="border-b border-line py-5 pr-4 sm:border-r sm:last:border-r-0 lg:border-b-0 lg:pl-4 lg:first:pl-0"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-paper-dim">
                <span className={`h-1.5 w-1.5 rounded-full ${toneClass[status]}`} />
                {meta.label}
              </span>
              <span className="font-mono text-[9px] text-faint">0{index + 1}</span>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-muted">{meta.description}</p>
          </li>
        );
      })}
    </ol>
  );
}
