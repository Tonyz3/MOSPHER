import Link from 'next/link';
import { formatDate } from '@/lib/format';

type LegalSection = { id: string; title: string; paragraphs: string[] };

export function LegalDoc({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <>
      <header className="border-b border-line">
        <div className="shell py-12 lg:py-16">
          <div className="flex items-center gap-4">
            <span className="eyebrow eyebrow-signal">
              <span className="eyebrow-line" />
              {eyebrow}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
              Updated {formatDate(updated)}
            </span>
          </div>
          <h1 className="mt-5 max-w-3xl font-display text-[clamp(2.4rem,6vw,4.2rem)] leading-[0.96] tracking-[-0.02em] text-paper">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-[13.5px] leading-relaxed text-muted">{intro}</p>
        </div>
      </header>

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14 lg:py-14">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-faint">Contents</p>
          <nav aria-label="Document sections" className="mt-3 border-t border-line">
            {sections.map((section, index) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="flex items-baseline gap-3 border-b border-line py-2.5 text-[11.5px] text-muted transition-colors hover:text-signal"
              >
                <span className="font-mono text-[8px] text-faint">{String(index + 1).padStart(2, '0')}</span>
                {section.title}
              </a>
            ))}
          </nav>
          <Link href="/contact" className="link-underline mt-5 inline-block text-[11px] text-paper">
            Questions? Contact the desk ↗
          </Link>
        </aside>

        <div className="article-body max-w-2xl">
          <div className="border border-line bg-panel/30 p-4 not-prose">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-signal">Preview build</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              This document is a product placeholder for an early build. It is not legal advice and
              has not been reviewed by counsel. Replace it before any commercial launch.
            </p>
          </div>

          {sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-28">
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 30)}>{paragraph}</p>
              ))}
            </section>
          ))}

          <p className="border-t border-line pt-5 font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            MOSPHER · desk@mospher.news
          </p>
        </div>
      </div>
    </>
  );
}
