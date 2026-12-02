import { verificationMeta } from '@/lib/verification';
import type { Verification } from '@/lib/types';

const order: Verification[] = ['confirmed', 'developing', 'unverified', 'disputed'];

const toneClass: Record<Verification, string> = {
  confirmed: 'bg-up',
  developing: 'bg-signal',
  unverified: 'bg-faint',
  disputed: 'bg-down',
};

export function StandardsLadder() {
  return (
    <ol className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
      {order.map((status, index) => {
        const meta = verificationMeta[status];
        return (
          <li
            key={status}
            className="border-b border-line py-6 pr-5 sm:border-r sm:last:border-r-0 lg:border-b-0 lg:pl-6 lg:first:pl-0"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-paper-dim">
                <span className={`h-1.5 w-1.5 rounded-full ${toneClass[status]}`} />
                {meta.label}
              </span>
              <span className="font-mono text-[9px] text-faint">0{index + 1}</span>
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">{meta.description}</p>
          </li>
        );
      })}
    </ol>
  );
}
