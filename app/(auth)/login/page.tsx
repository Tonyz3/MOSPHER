import { AuthForm } from '@/components/auth/auth-form';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Sign in',
  path: '/login',
  description: 'Sign in to MOSPHER.',
  noIndex: true,
});

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
