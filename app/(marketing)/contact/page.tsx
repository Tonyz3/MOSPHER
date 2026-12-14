import { Mail, MessageSquare, ShieldAlert } from 'lucide-react';
import { ContactForm } from '@/components/site/contact-form';
import { PageHeader } from '@/components/site/page-header';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Contact',
  description:
    'Send a correction, a news tip or a creator application to the MOSPHER desk. We read everything and respond to corrections within one business day.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        index="—"
        title={
          <>
            Send the <em className="italic text-signal">signal.</em>
          </>
        }
        description="Corrections, tips, creator applications and membership questions all reach the same desk. If it matters, tell us why — and bring a source."
      />

      <div className="shell grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12 lg:py-14">
        <ContactForm />

        <aside className="space-y-4">
          <div className="border border-line p-4">
            <div className="flex items-center gap-2">
              <ShieldAlert size={13} className="text-signal" />
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Corrections</h2>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Include the exact claim, the story and a source. Corrections are logged and dated.
              Response within one business day.
            </p>
          </div>

          <div className="border border-line p-4">
            <div className="flex items-center gap-2">
              <MessageSquare size={13} className="text-signal" />
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">News tips</h2>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              Material is treated as background unless you explicitly agree to be named. Encrypted
              contact details are available on request.
            </p>
          </div>

          <div className="border border-line bg-panel/30 p-4">
            <div className="flex items-center gap-2">
              <Mail size={13} className="text-signal" />
              <h2 className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper">Direct</h2>
            </div>
            <a
              href="mailto:desk@mospher.news"
              className="mt-2 block font-mono text-[11px] text-paper underline decoration-signal underline-offset-4"
            >
              desk@mospher.news
            </a>
            <p className="mt-3 border-t border-line pt-3 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
              Desk hours · Mon–Fri 08:00–18:00 UTC
              <br />
              Replies · Within one business day
            </p>
          </div>

          <div className="border border-line p-4">
            <p className="text-[11.5px] leading-relaxed text-muted">
              For press and partnership enquiries, use the same address with “Press” as the topic.
              Commercial requests cannot include editorial review.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
