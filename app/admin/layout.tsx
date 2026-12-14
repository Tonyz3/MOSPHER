import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { canAdministerMonetisation } from '@/lib/publishing/auth';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/admin/monetisation');
  if (profile.role !== 'editor') redirect('/studio');

  return (
    <div className="min-h-dvh bg-ink">
      <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Logo size="sm" />
          <span className="hidden rounded-full border border-line px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-faint sm:inline">
            Editorial admin
          </span>
          <span
            className={`ml-1 hidden items-center gap-1 font-mono text-[8px] uppercase tracking-[0.1em] sm:flex ${
              canAdministerMonetisation(profile) ? 'text-up' : 'text-signal'
            }`}
          >
            <ShieldCheck size={11} />
            {canAdministerMonetisation(profile) ? 'Authorised' : 'Read-only editor'}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/admin/ai"
              className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-faint hover:text-paper"
            >
              AI usage
            </Link>
            <Link
              href="/studio/payments"
              className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-faint hover:text-paper"
            >
              <span className="sm:hidden">Payments</span>
              <span className="hidden sm:inline">Creator payments</span>
            </Link>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
            >
              <ArrowLeft size={11} /> Studio
            </Link>
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
