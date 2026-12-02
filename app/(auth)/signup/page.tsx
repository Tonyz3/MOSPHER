import { AuthForm } from '@/components/auth/auth-form';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Create an account',
  path: '/signup',
  description: 'Create a free MOSPHER reader account.',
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
          ? 'Creator application · reviewed weekly'
          : undefined;

  return <AuthForm mode="signup" context={context} />;
}
