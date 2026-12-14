'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, Search, X } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { MarketTicker } from '@/components/site/market-ticker';
import { SearchDialog } from '@/components/site/search-dialog';
import { WalletMenu } from '@/components/solana/wallet-menu';
import { site } from '@/lib/content/site';
import type { MarketAsset, MarketMode } from '@/lib/types';

export function SiteHeader({
  assets,
  mode,
  updatedAt,
  editionDate,
}: {
  assets: MarketAsset[];
  mode: MarketMode;
  updatedAt?: string;
  editionDate: string;
}) {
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

      <header className="sticky top-0 z-50 border-b border-line bg-ink/95 backdrop-blur-md">
        <div
          className={`hidden overflow-hidden border-b border-line/70 transition-all duration-300 sm:block ${
            scrolled ? 'max-h-0 opacity-0' : 'max-h-8 opacity-100'
          }`}
          aria-hidden={scrolled}
          inert={scrolled}
        >
          <div className="shell flex h-8 items-center justify-between gap-4 font-mono text-[9px] uppercase tracking-[0.13em] text-faint">
            <div className="flex items-center gap-4">
              <span className="text-paper-dim">{site.edition}</span>
              <span className="hidden h-3 w-px bg-line md:block" aria-hidden="true" />
              <span className="hidden md:block">{editionDate}</span>
              <span className="hidden h-3 w-px bg-line lg:block" aria-hidden="true" />
              <span className="hidden lg:block">Independent · Solana-native</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className={`h-1 w-1 rounded-full ${mode === 'live' ? 'bg-up' : 'bg-faint'}`} />
                {mode === 'live' ? 'Live data' : 'Sample data'}
              </span>
              <span className="hidden h-3 w-px bg-line sm:block" aria-hidden="true" />
              <Link href="/standards" className="hidden transition-colors hover:text-paper sm:block">
                Standards
              </Link>
              <Link href="/contact" className="hidden transition-colors hover:text-paper md:block">
                Contact
              </Link>
              <a href="/rss.xml" className="hidden transition-colors hover:text-paper sm:block">
                RSS
              </a>
            </div>
          </div>
        </div>

        <div
          className={`shell flex items-center justify-between gap-5 transition-[height] duration-300 ${
            scrolled
              ? 'h-[var(--height-nav-compact)]'
              : 'h-[var(--height-nav)] lg:h-[var(--height-nav-wide)]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-4">
            <Logo size="lg" />
            <span className="hidden border-l border-line pl-4 font-mono text-[9px] uppercase leading-[1.7] tracking-[0.14em] text-faint lg:block">
              {site.tagline}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-9 items-center gap-2 border border-line px-3 text-muted transition-colors hover:border-line-strong hover:text-paper sm:flex"
              aria-label="Search MOSPHER"
            >
              <Search size={14} strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden text-[11px] md:inline">Search</span>
              <kbd
                aria-hidden="true"
                className="ml-1 hidden border-l border-line pl-2 font-mono text-[9px] text-faint xl:inline"
              >
                ⌘K
              </kbd>
            </button>

            <Link
              href="/login"
              className="hidden px-2 text-[12px] text-muted transition-colors hover:text-paper md:block"
            >
              Sign in
            </Link>

            <div className="hidden md:block">
              <WalletMenu />
            </div>

            <Link href="/studio" className="btn btn-primary hidden h-9 px-4 text-[11px] sm:inline-flex">
              Publish
              <ArrowUpRight size={13} />
            </Link>

            <div className="md:hidden">
              <WalletMenu compact />
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center border border-line text-paper md:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu size={17} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="border-t border-line">
          <div
            className={`shell no-scrollbar flex items-center gap-6 overflow-x-auto transition-[height] duration-300 max-lg:scroll-fade-r ${
              scrolled ? 'h-9' : 'h-10'
            }`}
          >
            <nav
              aria-label="Primary"
              className="flex h-full min-w-max items-center gap-5 md:min-w-0 md:flex-1 md:justify-between md:gap-2"
            >
              {site.nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex h-full shrink-0 items-center text-[12.5px] transition-colors ${
                    isActive(item.href)
                      ? 'font-medium text-paper'
                      : 'text-muted hover:text-paper'
                  }`}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-0 bottom-0 h-[2px] origin-left bg-signal transition-transform duration-300 ${
                      isActive(item.href) ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </Link>
              ))}
            </nav>
            <div className="ml-auto hidden shrink-0 items-center gap-2 pl-4 font-mono text-[9px] uppercase tracking-[0.12em] text-faint xl:flex">
              <span className="h-1 w-1 rounded-full bg-signal" aria-hidden="true" />
              {assets.length} assets · {mode === 'live' ? 'CoinGecko' : 'labelled sample'}
            </div>
          </div>
        </div>

        <div
          className={`surface-dark overflow-hidden border-t border-line transition-all duration-300 ${
            scrolled ? 'max-h-0 opacity-0' : 'max-h-9 opacity-100'
          }`}
          aria-hidden={scrolled}
          inert={scrolled}
        >
          <MarketTicker assets={assets} mode={mode} updatedAt={updatedAt} />
        </div>
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-[80] flex flex-col bg-ink lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="shell flex h-16 shrink-0 items-center justify-between border-b border-line">
            <Logo />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="flex h-9 w-9 items-center justify-center border border-line text-paper"
              aria-label="Close menu"
              autoFocus
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div className="shell flex min-h-0 flex-1 flex-col overflow-y-auto py-7">
            <nav aria-label="Mobile primary">
              <ul className="divide-y divide-line border-y border-line">
                {site.nav.map((item, index) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group flex items-baseline justify-between py-3.5"
                      onClick={() => setMenuOpen(false)}
                    >
                      <span className="font-display text-[1.65rem] leading-none text-paper group-hover:text-signal">
                        {item.label}
                      </span>
                      <span className="font-mono text-[9px] tracking-[0.18em] text-faint">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="mt-7 grid gap-2.5">
              <Link
                href="/studio"
                className="btn btn-primary w-full"
                onClick={() => setMenuOpen(false)}
              >
                Publish in Creator Studio
                <ArrowUpRight size={14} />
              </Link>
              <Link
                href="/signup"
                className="btn btn-outline w-full"
                onClick={() => setMenuOpen(false)}
              >
                Create a free account
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="flex h-11 w-full items-center justify-center gap-2 border border-line text-[12px] text-muted"
              >
                <Search size={14} /> Search MOSPHER
              </button>
              <WalletMenu full />
            </div>

            <div className="mt-auto pt-10">
              <div className="flex items-center justify-between border-t border-line pt-4">
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">
                  {site.tagline}
                </span>
                <Link
                  href="/login"
                  className="text-[12px] text-muted"
                  onClick={() => setMenuOpen(false)}
                >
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
