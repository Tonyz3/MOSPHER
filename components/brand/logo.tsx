import Link from 'next/link';

type LogoProps = {
  className?: string;
  markOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
};

const sizes = {
  sm: { mark: 'h-6 w-6', text: 'text-[13px] tracking-[0.16em]', gap: 'gap-2' },
  md: { mark: 'h-7 w-7', text: 'text-[16px] tracking-[0.18em]', gap: 'gap-2.5' },
  lg: { mark: 'h-10 w-10', text: 'text-[clamp(1.4rem,2.4vw,1.85rem)] tracking-[0.16em]', gap: 'gap-3' },
};

export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
      role="presentation"
    >
      <circle cx="16" cy="16" r="12.4" stroke="currentColor" strokeWidth="1.2" opacity="0.85" />
      <path
        d="M4.35 11.4c6.2 3.5 17.1 3.5 23.3 0"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.45"
      />
      <path
        d="M4.35 20.6c6.2-3.5 17.1-3.5 23.3 0"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.45"
      />
      <circle cx="16" cy="16" r="2.6" className="fill-signal" />
    </svg>
  );
}

export function Logo({ className = '', markOnly = false, size = 'md' }: LogoProps) {
  const scale = sizes[size];
  return (
    <Link
      href="/"
      aria-label="MOSPHER — home"
      className={`group inline-flex items-center text-paper ${scale.gap} ${className}`}
    >
      <LogoMark className={`${scale.mark} transition-transform duration-500 group-hover:rotate-[18deg]`} />
      {!markOnly && (
        <span className={`font-display font-semibold uppercase leading-none ${scale.text}`}>
          Mospher
        </span>
      )}
    </Link>
  );
}
