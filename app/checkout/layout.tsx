import { redirect } from 'next/navigation';
import { getCurrentProfile } from '@/lib/publishing/auth';

export const dynamic = 'force-dynamic';

/**
 * Checkout is authenticated because an intent belongs to a creator. Wallet
 * state comes from the single app-wide provider in the root layout; no key
 * material reaches the browser.
 */
export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/studio/payments');
  return children;
}
