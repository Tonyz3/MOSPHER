import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Globe,
  MapPin,
  Send,
  ShieldCheck,
  Twitter,
} from 'lucide-react';
import { StoryRow } from '@/components/site/story-card';
import { getPublicCreator } from '@/lib/publishing/creators';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'MO';

const joinDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const expertiseList = (value?: string) =>
  value
    ? value
        .split(/[,·|]/)
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const entry = await getPublicCreator(username);
  if (!entry) {
    return buildMetadata({ title: 'Creator not found', path: `/creators/${username}`, noIndex: true });
  }
  return buildMetadata({
    title: `${entry.creator.displayName} · Creator`,
    description: entry.creator.bio || `Published work by ${entry.creator.displayName} on MOSPHER.`,
    path: `/creators/${entry.creator.username}`,
  });
}

export default async function CreatorProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const entry = await getPublicCreator(username);
  if (!entry) notFound();

  const { creator, stories } = entry;
  const expertise = expertiseList(creator.expertise);
  const joined = joinDate(creator.createdAt);

  const links = [
    creator.websiteUrl ? { href: creator.websiteUrl, label: 'Website', icon: Globe } : null,
    creator.twitterUrl ? { href: creator.twitterUrl, label: 'X / Twitter', icon: Twitter } : null,
    creator.telegramUrl ? { href: creator.telegramUrl, label: 'Telegram', icon: Send } : null,
    creator.otherUrl ? { href: creator.otherUrl, label: 'Other', icon: ArrowUpRight } : null,
  ].filter((link): link is NonNullable<typeof link> => Boolean(link));

  return (
    <div>
      <header className="relative isolate overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 grid-overlay opacity-25" aria-hidden="true" />
        <div className="shell relative py-10 lg:py-14">
          <Link
            href="/creators"
            className="inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] text-faint hover:text-paper"
          >
            <ArrowLeft size={11} /> Creator directory
          </Link>

          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-line bg-panel-2 font-mono text-[16px] tracking-[0.08em] text-paper-dim">
                {initialsFor(creator.displayName)}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-signal">
                    {creator.role === 'editor' ? 'Editor' : 'Creator'}
                  </span>
                  {creator.featured && (
                    <span className="rounded-full border border-signal/40 px-2 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-signal">
                      Featured
                    </span>
                  )}
                  {creator.verification === 'verified' ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.12em] text-up">
                      <ShieldCheck size={10} /> Identity verified
                    </span>
                  ) : (
                    <span className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-faint">
                      Identity unverified
                    </span>
                  )}
                </div>
                <h1 className="mt-2 font-display text-[clamp(2rem,4.4vw,3.2rem)] leading-[1] text-paper">
                  {creator.displayName}
                </h1>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                  @{creator.username}
                </p>
              </div>
            </div>

            <dl className="flex gap-6 sm:shrink-0 sm:flex-col sm:gap-3 sm:text-right">
              <div>
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Published
                </dt>
                <dd className="tnum mt-0.5 font-display text-[1.4rem] leading-none text-paper">
                  {creator.publishedCount}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                  Sources cited
                </dt>
                <dd className="tnum mt-0.5 font-display text-[1.4rem] leading-none text-paper">
                  {creator.sourceCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <p className="max-w-2xl text-[13.5px] leading-relaxed text-muted">
                {creator.bio || 'This creator has not published a biography yet.'}
              </p>

              {expertise.length > 0 && (
                <div className="mt-4">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                    Expertise · self-declared
                  </p>
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    {expertise.map((item) => (
                      <span
                        key={item}
                        className="rounded-xs border border-line px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted"
                      >
                        {item}
                      </span>
                    ))}
                  </p>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-faint">
                    Declared by the creator, not a credential verified by MOSPHER.
                  </p>
                </div>
              )}
            </div>

            <aside className="space-y-4">
              <dl className="space-y-2.5 border border-line p-4">
                {creator.location && (
                  <div className="flex items-center gap-2 text-[11.5px] text-paper-dim">
                    <MapPin size={12} className="text-faint" /> {creator.location}
                  </div>
                )}
                {joined && (
                  <div className="flex items-center gap-2 text-[11.5px] text-paper-dim">
                    <ShieldCheck size={12} className="text-faint" /> Joined {joined}
                  </div>
                )}
                {creator.source === 'fixture' && (
                  <p className="border-t border-line pt-2.5 font-mono text-[8px] uppercase leading-relaxed tracking-[0.1em] text-faint">
                    Seed profile · sample byline from the editorial demo
                  </p>
                )}
              </dl>

              {links.length > 0 && (
                <div className="border border-line p-4">
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                    Elsewhere
                  </p>
                  <ul className="mt-2.5 space-y-2">
                    {links.map((link) => (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer noopener nofollow"
                          className="inline-flex items-center gap-2 text-[11.5px] text-paper-dim hover:text-signal"
                        >
                          <link.icon size={12} className="text-faint" /> {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          </div>
        </div>
      </header>

      <section className="shell py-10 lg:py-14">
        <div className="flex items-baseline justify-between border-b border-line pb-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper">
            Published work
          </h2>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
            {stories.length} {stories.length === 1 ? 'story' : 'stories'}
          </span>
        </div>
        {stories.length === 0 ? (
          <div className="py-14 text-center">
            <p className="font-display text-2xl text-paper">No published work yet.</p>
            <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
              This creator has not published a story on MOSPHER. Drafts and submissions stay
              private until they are approved.
            </p>
          </div>
        ) : (
          <div className="mt-2">
            {stories.map((story, index) => (
              <StoryRow key={story.slug} story={story} index={index} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
