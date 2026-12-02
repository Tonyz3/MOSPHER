import { AuthForm } from '@/components/auth/auth-form';
import { publishingBackend } from '@/lib/publishing/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Create an account',
  path: '/signup',
  description: 'Create a free MOSPHER creator account.',
  noIndex: true,
});

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; role?: string }>;
}) {
  const { plan, role } = await searchParams;

  const context =
    plan === 'pro'
      ? 'Pro trial · 14 days · card details collected at launch'
      : plan === 'newsroom'
        ? 'Newsroom · team account · we will follow up'
        : role === 'creator'
          ? 'Creator account · publish with sources and a verification state'
          : undefined;

  return (
    <AuthForm mode="signup" context={context} backend={publishingBackend()} next="/studio" />
  );
}
