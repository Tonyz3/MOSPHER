import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="shell flex h-16 items-center justify-between">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper"
          >
            <ArrowLeft size={11} /> Back to site
          </Link>
        </div>
      </header>

      <main className="relative flex flex-1 items-center overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-overlay opacity-30" aria-hidden="true" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(29,63,191,0.09),transparent_62%)]" aria-hidden="true" />

        <div className="shell relative grid grid-cols-1 w-full gap-10 py-16 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              Error 404
            </span>
            <h1 className="mt-5 font-display text-[clamp(3.2rem,10vw,7rem)] leading-[0.9] tracking-[-0.03em] text-paper">
              Off the <em className="italic text-signal">wire.</em>
            </h1>
            <p className="mt-5 max-w-md text-[13.5px] leading-relaxed text-muted">
              This page is not in the record. It may have been moved, corrected or never published.
              The signal is still live — start from the front page or search the archive.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button href="/">Back to the front page</Button>
              <Button href="/news" variant="outline">
                Read the wire
              </Button>
            </div>
          </div>

          <div className="border border-line bg-panel/30 p-4 lg:min-w-[240px]">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">Try instead</p>
            <ul className="mt-3 divide-y divide-line">
              {[
                { label: 'The Wire', href: '/news' },
                { label: 'Market snapshot', href: '/markets' },
                { label: 'Event tracker', href: '/events' },
                { label: 'Editorial standards', href: '/standards' },
              ].map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="group flex items-center justify-between py-2.5 text-[11.5px] text-paper-dim hover:text-signal"
                  >
                    {link.label}
                    <ArrowUpRight size={12} className="text-faint group-hover:text-signal" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="shell flex h-14 items-center justify-between font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
          <span>© 2026 MOSPHER</span>
          <span>Where news meets markets</span>
        </div>
      </footer>
    </div>
  );
}
