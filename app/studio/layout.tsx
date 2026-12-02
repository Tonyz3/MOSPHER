import { StudioShell } from '@/components/studio/studio-shell';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Creator Studio',
  description: 'Draft, verify and publish with MOSPHER Creator Studio.',
  path: '/studio',
  noIndex: true,
});

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <StudioShell>{children}</StudioShell>;
}
