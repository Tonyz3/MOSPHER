import type { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  index,
  title,
  description,
  aside,
  children,
}: {
  eyebrow: string;
  index?: string;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="relative isolate overflow-hidden border-b border-line">
      <div className="pointer-events-none absolute inset-0 grid-overlay opacity-30" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 -top-40 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(29,63,191,0.07),transparent_65%)]" aria-hidden="true" />

      <div className="shell relative py-12 lg:py-16">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-4">
              <span className="eyebrow eyebrow-signal">
                <span className="eyebrow-line" />
                {eyebrow}
              </span>
              {index && <span className="font-mono text-[10px] tracking-[0.2em] text-faint">/ {index}</span>}
            </div>
            <h1 className="mt-5 text-balance font-display text-[clamp(2.6rem,6.2vw,4.5rem)] leading-[0.94] tracking-[-0.028em] text-paper">
              {title}
            </h1>
            {description && (
              <p className="mt-5 max-w-xl text-[0.9375rem] leading-[1.65] text-muted">{description}</p>
            )}
            {children && <div className="mt-6">{children}</div>}
          </div>
          {aside && <div className="shrink-0 lg:pb-1">{aside}</div>}
        </div>
      </div>
    </header>
  );
}
