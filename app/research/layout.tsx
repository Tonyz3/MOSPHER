import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BookOpen, Search } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Research',
  description: 'Source-grounded AI research for MOSPHER editors.',
  path: '/research',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

export default async function ResearchLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/research');

  return (
    <div className="min-h-dvh bg-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Logo size="sm" />
          <span className="hidden rounded-full border border-line px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-faint sm:inline">
            Research desk
          </span>
          <nav className="ml-auto flex shrink-0 items-center gap-2 sm:gap-4">
            <Link
              href="/research"
              className="hidden items-center gap-1 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-muted hover:text-paper sm:inline-flex"
            >
              <Search size={11} /> Research
            </Link>
            <Link
              href="/research/library"
              className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-muted hover:text-paper"
            >
              <BookOpen size={11} /> Library
            </Link>
            <Link
              href="/studio"
              className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
            >
              Studio
            </Link>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
