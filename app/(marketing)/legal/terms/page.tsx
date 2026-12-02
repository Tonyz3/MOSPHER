import { LegalDoc } from '@/components/site/legal-doc';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Terms of use',
  path: '/legal/terms',
  description: 'The terms that govern use of MOSPHER, including membership, creator publishing and market data.',
});

export default function TermsPage() {
  return (
    <LegalDoc
      eyebrow="Legal"
      title="Terms of use"
      updated="2026-12-01T00:00:00Z"
      intro="These terms describe how you may use MOSPHER, what a membership includes, and the limits of the market information we publish."
      sections={[
        {
          id: 'service',
          title: '1. The service',
          paragraphs: [
            'MOSPHER publishes editorial reporting and market context, and provides tools for creators to publish their own work. The service is operated as a preview build and features may change or be withdrawn.',
            'You must be at least 18 years old to create an account or publish. By using the service you agree to these terms.',
          ],
        },
        {
          id: 'accounts',
          title: '2. Accounts',
          paragraphs: [
            'You are responsible for the accuracy of your account details and for activity under your credentials. Notify the desk immediately if you believe an account has been compromised.',
            'We may suspend an account that breaches these terms, misrepresents authorship, or attempts to manipulate verification or market records.',
          ],
        },
        {
          id: 'membership',
          title: '3. Membership and billing',
          paragraphs: [
            'Paid plans renew for the period selected unless cancelled before renewal. Cancellation stops future charges; access continues to the end of the paid period. Prices are shown in US dollars and exclude applicable taxes.',
            'We will give at least 30 days’ notice before changing the price of an existing plan.',
          ],
        },
        {
          id: 'creators',
          title: '4. Creator publishing',
          paragraphs: [
            'Creators retain copyright in their work and grant MOSPHER a licence to host, display and distribute it on the platform. Commissioned work may carry a separate written agreement.',
            'Creators are responsible for the accuracy of their claims and must disclose conflicts of interest. Verification labels are assigned editorially and cannot be purchased or negotiated.',
          ],
        },
        {
          id: 'market-data',
          title: '5. Market data and no advice',
          paragraphs: [
            'Market data is provided for information only and may be delayed, incomplete or illustrative where labelled as a sample. It is not investment, legal, tax or accounting advice.',
            'MOSPHER does not publish price targets or recommendations, and nothing on the service should be relied on as a promise of future value.',
          ],
        },
        {
          id: 'acceptable-use',
          title: '6. Acceptable use',
          paragraphs: [
            'Do not scrape the service at a rate that degrades it, attempt to access non-public systems, impersonate another person, or republish paywalled material without permission.',
            'Automated access to public feeds is permitted through the RSS feed and any documented API, subject to reasonable rate limits.',
          ],
        },
        {
          id: 'liability',
          title: '7. Liability',
          paragraphs: [
            'The service is provided “as is”. To the extent permitted by law, MOSPHER is not liable for indirect or consequential loss arising from use of the service, including trading losses.',
            'Nothing in these terms limits liability that cannot lawfully be limited.',
          ],
        },
        {
          id: 'changes',
          title: '8. Changes and contact',
          paragraphs: [
            'We may update these terms; material changes will be announced on the site with a revised date. Continued use after a change constitutes acceptance.',
            'Questions about these terms can be sent to desk@mospher.news.',
          ],
        },
      ]}
    />
  );
}
