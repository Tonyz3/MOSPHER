'use client';

import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function EventsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="shell py-20 lg:py-28">
      <span className="eyebrow eyebrow-signal">
        <span className="eyebrow-line" />
        Event tracker
      </span>
      <h1 className="mt-5 max-w-2xl font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[0.98] tracking-[-0.02em] text-paper">
        The record didn’t load.
      </h1>
      <p className="mt-5 max-w-xl text-[14px] leading-relaxed text-muted">
        Something failed before the event record could render. MOSPHER is showing no entries at all
        rather than an incomplete or invented timeline. Try again, or read the reporting while the
        store recovers.
      </p>

      <div className="mt-8 flex flex-wrap gap-2.5">
        <Button onClick={reset} variant="primary">
          Try again
          <RotateCcw size={14} />
        </Button>
        <Link href="/news" className="btn btn-outline">
          Read the reporting
        </Link>
      </div>

      {error.digest ? (
        <p className="mt-8 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
          Reference {error.digest}
        </p>
      ) : null}
    </div>
  );
}
