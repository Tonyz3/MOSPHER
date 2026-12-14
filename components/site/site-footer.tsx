import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { NewsletterForm } from '@/components/site/newsletter-form';
import { site } from '@/lib/content/site';

const columns = [
  { title: 'Read', links: site.footer.read },
  { title: 'Desks', links: site.footer.desks },
  { title: 'Company', links: site.footer.company },
  { title: 'Account', links: site.footer.account },
  { title: 'Legal', links: site.footer.legal },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-ink-raised/40">
      <div className="shell py-14 lg:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Logo size="lg" />
            <p className="mt-6 max-w-sm font-display text-[clamp(1.5rem,2.6vw,1.9rem)] leading-[1.15] text-paper">
              Intelligence moves markets.
              <br />
              <span className="italic text-signal">So does a correction.</span>
            </p>
            <p className="mt-4 max-w-xs text-[12px] leading-relaxed text-muted">
              An independent crypto publication for readers who want the story, the numbers and the
              source trail in the same place.
            </p>
          </div>

          <div className="lg:col-span-4 lg:col-start-9">
            <NewsletterForm />
          </div>
        </div>

        <div className="hairline my-12" />

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-5">
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[12px] text-muted transition-colors hover:text-paper"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-[10px] text-faint md:flex-row md:items-center md:justify-between">
          <p>© 2026 MOSPHER. All rights reserved.</p>
          <p className="font-mono uppercase tracking-[0.12em]">
            Preview build · Sample editorial · Data labelled at source
          </p>
          <div className="flex items-center gap-4">
            <Link href="/rss.xml" className="transition-colors hover:text-paper">
              RSS
            </Link>
            <span className="font-mono uppercase tracking-[0.14em]">Built for Solana</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
