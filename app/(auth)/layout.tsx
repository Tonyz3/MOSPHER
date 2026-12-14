import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo, LogoMark } from '@/components/brand/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-dvh lg:grid-cols-[1fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-line lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 grid-overlay opacity-50" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-40 top-1/3 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(29,63,191,0.10),transparent_62%)]" aria-hidden="true" />

        <div className="relative p-8">
          <Logo size="md" />
        </div>

        <div className="relative px-8 pb-10">
          <LogoMark className="h-14 w-14 text-paper/30" />
          <blockquote className="mt-8 max-w-md font-display text-[clamp(2.2rem,4.2vw,3.4rem)] leading-[1.02] tracking-[-0.02em] text-paper">
            The signal is not the noise.
            <br />
            <span className="italic text-signal">It is the part you can check.</span>
          </blockquote>
          <p className="mt-5 max-w-sm text-[12px] leading-relaxed text-muted">
            Independent crypto reporting, market context and a verifiable source trail — in one
            record.
          </p>

          <div className="mt-8 grid max-w-sm grid-cols-3 gap-4 border-t border-line pt-5">
            {[
              { value: '08', label: 'Stories' },
              { value: '05', label: 'Events' },
              { value: '05', label: 'States' },
            ].map((stat) => (
              <div key={stat.label}>
                <p className="tnum font-display text-2xl leading-none text-paper">{stat.value}</p>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <main className="relative flex flex-col">
        <div className="flex items-center justify-between p-5 lg:p-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper"
          >
            <ArrowLeft size={11} /> Back to site
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-sm">{children}</div>
        </div>

        <div className="px-5 pb-6 text-center font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
          © 2026 MOSPHER · Preview build
        </div>
      </main>
    </div>
  );
}
