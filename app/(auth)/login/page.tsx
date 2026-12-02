import { AuthForm } from '@/components/auth/auth-form';
import { publishingBackend } from '@/lib/publishing/config';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Sign in',
  path: '/login',
  description: 'Sign in to MOSPHER.',
  noIndex: true,
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return <AuthForm mode="login" backend={publishingBackend()} next={next} />;
}
