'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, Search, X } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { MarketTicker } from '@/components/site/market-ticker';
import { SearchDialog } from '@/components/site/search-dialog';
import { Button } from '@/components/ui/button';
import { site } from '@/lib/content/site';
import type { MarketAsset, MarketMode } from '@/lib/types';

export function SiteHeader({ assets, mode }: { assets: MarketAsset[]; mode: MarketMode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((current) => !current);
        return;
      }
      if (event.key === '/' && !typing) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-50 border-b border-line bg-ink/85 backdrop-blur-md">
        <div
          className={`overflow-hidden transition-all duration-300 ${
            scrolled ? 'max-h-0 opacity-0' : 'max-h-9 opacity-100'
          }`}
          aria-hidden={scrolled}
        >
          <MarketTicker assets={assets} mode={mode} />
        </div>

        <div className="shell flex h-16 items-center justify-between gap-6">
          <div className="flex items-center gap-10">
            <Logo />
            <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
              {site.nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative py-2 text-[13px] transition-colors ${
                    isActive(item.href) ? 'text-paper' : 'text-muted hover:text-paper'
                  }`}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-0 -bottom-px h-px origin-left bg-signal transition-transform duration-300 ${
                      isActive(item.href) ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group flex h-9 items-center gap-2 rounded-xs border border-line px-2.5 text-muted transition-colors hover:border-line-strong hover:text-paper"
              aria-label="Search MOSPHER"
            >
              <Search size={14} strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden text-[12px] sm:inline">Search</span>
              <kbd
                aria-hidden="true"
                className="ml-1 hidden border-l border-line pl-2 font-mono text-[9px] text-faint md:inline"
              >
                ⌘K
              </kbd>
            </button>

            <Link
              href="/login"
              className="hidden px-2 text-[13px] text-muted transition-colors hover:text-paper md:block"
            >
              Sign in
            </Link>

            <Button href="/studio" className="hidden h-9 px-3.5 text-[12px] sm:inline-flex">
              Open Studio
              <ArrowUpRight size={13} />
            </Button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xs border border-line text-paper lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu size={17} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-ink lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="shell flex h-16 shrink-0 items-center justify-between border-b border-line">
            <Logo />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-xs border border-line text-paper"
              aria-label="Close menu"
              autoFocus
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div className="shell flex min-h-0 flex-1 flex-col overflow-y-auto py-8">
            <nav aria-label="Mobile primary">
              <ul className="divide-y divide-line border-y border-line">
                {site.nav.map((item, index) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group flex items-baseline justify-between py-4"
                      onClick={() => setMenuOpen(false)}
                    >
                      <span className="font-display text-[2rem] leading-none text-paper group-hover:text-signal">
                        {item.label}
                      </span>
                      <span className="font-mono text-[10px] tracking-[0.18em] text-faint">
                        0{index + 1}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="mt-8 grid gap-3">
              <Button href="/signup" variant="primary" className="w-full" onClick={() => setMenuOpen(false)}>
                Create an account
              </Button>
              <Button href="/studio" variant="outline" className="w-full" onClick={() => setMenuOpen(false)}>
                Open Creator Studio
              </Button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="flex h-11 w-full items-center justify-center gap-2 border border-line text-[13px] text-muted"
              >
                <Search size={14} /> Search MOSPHER
              </button>
            </div>

            <div className="mt-auto pt-10">
              <div className="flex items-center justify-between border-t border-line pt-5">
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-faint">
                  {site.tagline}
                </span>
                <Link href="/login" className="text-[12px] text-muted" onClick={() => setMenuOpen(false)}>
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
