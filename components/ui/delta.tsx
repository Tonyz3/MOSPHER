import { formatPercent } from '@/lib/format';

export function Delta({
  value,
  size = 'sm',
  showArrow = true,
  className = '',
}: {
  value: number;
  size?: 'xs' | 'sm' | 'md';
  showArrow?: boolean;
  className?: string;
}) {
  const positive = value >= 0;
  const sizes = {
    xs: 'text-[10px]',
    sm: 'text-[11px]',
    md: 'text-[13px]',
  };

  return (
    <span
      className={`tnum inline-flex items-center gap-1 font-mono ${sizes[size]} ${
        positive ? 'text-up' : 'text-down'
      } ${className}`.trim()}
    >
      {showArrow && (
        <svg viewBox="0 0 8 8" className="h-2 w-2" aria-hidden="true">
          <path
            d={positive ? 'M4 1.2 7 6.4H1Z' : 'M4 6.8 1 1.6h6Z'}
            fill="currentColor"
          />
        </svg>
      )}
      {formatPercent(value)}
    </span>
  );
}
