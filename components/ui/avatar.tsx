import type { Author } from '@/lib/types';

export function Avatar({
  author,
  size = 'md',
  className = '',
}: {
  author: Pick<Author, 'initials' | 'name'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'h-6 w-6 text-[8px]',
    md: 'h-8 w-8 text-[10px]',
    lg: 'h-11 w-11 text-[12px]',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-panel-2 font-mono font-medium tracking-[0.08em] text-paper-dim ${sizes[size]} ${className}`.trim()}
      aria-hidden="true"
    >
      {author.initials}
    </span>
  );
}
