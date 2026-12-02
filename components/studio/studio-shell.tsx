'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Coins,
  FileText,
  LayoutDashboard,
  Menu,
  PenLine,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Logo, LogoMark } from '@/components/brand/logo';
import { Avatar } from '@/components/ui/avatar';

const nav = [
  { label: 'Overview', href: '/studio', icon: LayoutDashboard },
  { label: 'New story', href: '/studio/new', icon: PenLine },
  { label: 'Drafts', href: '/studio#drafts', icon: FileText },
  { label: 'Verification', href: '/studio#verification', icon: ShieldCheck },
  { label: 'Payouts', href: '/studio#payouts', icon: Coins },
  { label: 'Audience', href: '/studio#audience', icon: BarChart3 },
];

const external = [
  { label: 'Event tracker', href: '/events', icon: Activity },
  { label: 'Back to site', href: '/', icon: ArrowLeft },
];

export function StudioShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const current = nav.find((item) => item.href === pathname)?.label ?? 'New story';

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
        <Logo size="sm" />
        <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-faint">
          Studio
        </span>
      </div>

      <div className="border-b border-line p-3">
        <div className="flex items-center gap-2.5 rounded-xs border border-line bg-panel/50 px-2.5 py-2">
          <Avatar author={{ initials: 'AN', name: 'Ada Nwosu' }} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-paper">Ada Nwosu</p>
            <p className="truncate font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              Pro workspace
            </p>
          </div>
          <Settings size={12} className="shrink-0 text-faint" />
        </div>
      </div>

      <nav aria-label="Studio" className="flex-1 overflow-y-auto p-2">
        <p className="px-2 pb-2 pt-2 font-mono text-[8px] uppercase tracking-[0.16em] text-faint">
          Workspace
        </p>
        {nav.map((item) => {
          const active = item.href === pathname;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`mb-0.5 flex items-center gap-2.5 rounded-xs px-2.5 py-2 text-[12px] transition-colors ${
                active
                  ? 'bg-panel-2 text-paper'
                  : 'text-muted hover:bg-panel/60 hover:text-paper'
              }`}
            >
              <item.icon size={14} strokeWidth={1.7} className={active ? 'text-signal' : ''} />
              {item.label}
              {active && <span className="ml-auto h-1 w-1 rounded-full bg-signal" />}
            </Link>
          );
        })}

        <p className="px-2 pb-2 pt-5 font-mono text-[8px] uppercase tracking-[0.16em] text-faint">
          Publication
        </p>
        {external.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="mb-0.5 flex items-center gap-2.5 rounded-xs px-2.5 py-2 text-[12px] text-muted transition-colors hover:bg-panel/60 hover:text-paper"
          >
            <item.icon size={14} strokeWidth={1.7} />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <div className="border border-line bg-panel/40 p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Next payout</span>
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-up">Settled</span>
          </div>
          <p className="tnum mt-1.5 font-display text-lg leading-none text-paper">12.40 SOL</p>
          <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            Fri 05 Dec · splits applied
          </p>
        </div>
        <p className="mt-3 flex items-center gap-1.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-faint">
          <LogoMark className="h-3 w-3" /> Demo workspace
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ink">
      <div className="lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh border-r border-line bg-ink-raised/30 lg:block">
          {sidebar}
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-ink/85 px-4 backdrop-blur-md lg:px-6">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-xs border border-line text-paper lg:hidden"
              aria-label="Open studio menu"
            >
              <Menu size={15} />
            </button>

            <div className="flex min-w-0 items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em]">
              <span className="text-faint">Studio</span>
              <span className="text-line-strong">/</span>
              <span className="truncate text-paper-dim">{current}</span>
            </div>

            <span className="ml-2 hidden rounded-full border border-signal/30 bg-signal/5 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-signal sm:block">
              Preview
            </span>

            <div className="ml-auto flex items-center gap-3">
              <Link
                href="/"
                className="hidden items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint transition-colors hover:text-paper sm:inline-flex"
              >
                View site <ArrowUpRight size={11} />
              </Link>
              <span className="hidden h-5 w-px bg-line sm:block" />
              <Link href="/news" className="flex items-center gap-2">
                <Avatar author={{ initials: 'AN', name: 'Ada Nwosu' }} size="sm" />
                <span className="hidden text-[11px] text-paper-dim md:block">Ada Nwosu</span>
              </Link>
            </div>
          </header>

          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Studio menu">
          <button
            type="button"
            className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div className="relative h-full w-[min(84vw,280px)] border-r border-line bg-ink">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-xs border border-line text-paper"
              aria-label="Close studio menu"
            >
              <X size={15} />
            </button>
            {sidebar}
          </div>
        </div>
      )}
    </div>
  );
}
