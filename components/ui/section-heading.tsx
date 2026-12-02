import type { ReactNode } from 'react';

type SectionHeadingProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  index?: string;
  action?: ReactNode;
  className?: string;
  id?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  index,
  action,
  className = '',
  id,
}: SectionHeadingProps) {
  return (
    <div
      id={id}
      className={`flex flex-col gap-6 md:flex-row md:items-end md:justify-between ${className}`}
    >
      <div className="max-w-2xl">
        <div className="flex items-center gap-4">
          <span className="eyebrow eyebrow-signal">
            <span className="eyebrow-line" />
            {eyebrow}
          </span>
          {index && <span className="font-mono text-[10px] tracking-[0.2em] text-faint">/ {index}</span>}
        </div>
        <h2 className="mt-4 max-w-3xl text-balance font-display text-[clamp(2.15rem,4.4vw,3.25rem)] leading-[0.97] tracking-[-0.022em] text-paper">
          {title}
        </h2>
        {description && (
          <p className="mt-4 max-w-xl text-[0.9375rem] leading-[1.65] text-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0 md:pb-1">{action}</div>}
    </div>
  );
}
