import { LegalDoc } from '@/components/site/legal-doc';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Privacy notice',
  path: '/legal/privacy',
  description: 'What MOSPHER collects, why, and the rights you have over your data.',
});

export default function PrivacyPage() {
  return (
    <LegalDoc
      eyebrow="Legal"
      title="Privacy notice"
      updated="2026-12-01T00:00:00Z"
      intro="A short, plain description of the data this build collects and the controls you have. The preview build stores newsletter sign-ups in your browser only."
      sections={[
        {
          id: 'collect',
          title: '1. What we collect',
          paragraphs: [
            'Account data: name, email address, and — for creators — payout wallet address and publication details. Reading data: pages viewed, watchlists and notes, where you are signed in.',
            'Technical data: IP address, browser type and basic request logs used to operate and secure the service. Payment data is processed by a payment provider; MOSPHER does not store card numbers.',
          ],
        },
        {
          id: 'use',
          title: '2. How we use it',
          paragraphs: [
            'To provide the service, authenticate accounts, process subscriptions, pay creators and send the newsletter you asked for. To understand which reporting is read, in aggregate, so the desk can prioritise coverage.',
            'We do not sell personal data, and we do not use reading behaviour to target advertising.',
          ],
        },
        {
          id: 'cookies',
          title: '3. Cookies and local storage',
          paragraphs: [
            'Essential cookies keep you signed in and protect forms. Analytics, if enabled, is aggregate and does not follow you across other sites.',
            'This preview build uses browser local storage to remember newsletter sign-ups and display preferences. Clearing site data removes it.',
          ],
        },
        {
          id: 'sharing',
          title: '4. Sharing',
          paragraphs: [
            'We share data with processors that host the service, send email and process payments, under contracts that limit their use of it. We may disclose data where required by law.',
            'When creator payouts ship, settled receipts will be public on-chain by design. Subscriber identities are never published.',
          ],
        },
        {
          id: 'retention',
          title: '5. Retention',
          paragraphs: [
            'Account data is retained while the account is active and for a short period afterwards to meet legal and accounting obligations. Request logs are retained for 30 days.',
            'Newsletter records are kept until you unsubscribe or ask for deletion.',
          ],
        },
        {
          id: 'rights',
          title: '6. Your rights',
          paragraphs: [
            'Depending on your jurisdiction, you may request access, correction, export or deletion of your data, and object to certain processing. Write to desk@mospher.news and we will respond within 30 days.',
            'You can unsubscribe from the newsletter using the link in every email, or by clearing local storage in this preview build.',
          ],
        },
        {
          id: 'security',
          title: '7. Security',
          paragraphs: [
            'Access to production systems is limited and logged. Secrets are held server-side and never shipped to the browser. No system is perfectly secure; report a suspected issue to the desk promptly.',
          ],
        },
        {
          id: 'contact',
          title: '8. Contact',
          paragraphs: [
            'Privacy questions and data requests: desk@mospher.news. This notice will be updated when the production authentication and payment systems are connected.',
          ],
        },
      ]}
    />
  );
}
