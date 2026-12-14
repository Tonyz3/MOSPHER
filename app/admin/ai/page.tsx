import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { aiOverviewStatus, aiUsageSummary } from '@/lib/ai/repository';
import { getCurrentProfile } from '@/lib/publishing/auth';
import { formatDateTime } from '@/lib/format';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'AI usage',
  path: '/admin/ai',
  noIndex: true,
});

export const dynamic = 'force-dynamic';

const taskLabels: Record<string, string> = {
  research: 'Research',
  compare: 'Source comparison',
  summarise: 'Summaries',
  claims: 'Claims and risk',
  risk: 'Risk review',
  duplicates: 'Duplicate checks',
  editor: 'Editor assistance',
  event_briefing: 'Event briefing',
};

const shortId = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

export default async function AdminAiPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect('/login?next=/admin/ai');
  if (profile.role !== 'editor') redirect('/studio');

  const usage = await aiUsageSummary();
  const status = aiOverviewStatus();
  const metrics = [
    { label: 'Provider calls', value: String(usage.successRequests), meta: 'Successful completions' },
    { label: 'Total records', value: String(usage.totalRequests), meta: 'Includes cache hits and errors' },
    { label: 'Errors', value: String(usage.errors + usage.unavailable), meta: 'Fell back deterministically' },
    {
      label: 'Reported cost',
      value: usage.estimatedCostUsd === null ? 'Not reported' : `$${usage.estimatedCostUsd.toFixed(4)}`,
      meta: usage.estimatedCostUsd === null ? 'No pricing configured or returned' : 'Provider-returned tokens only',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            <ShieldCheck size={11} /> Restricted · Editors
          </p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-none text-paper">
            AI usage, without the prompts.
          </h1>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">
            Request counts, token totals and reported cost only. Prompt bodies, drafts and research
            questions are not exposed here, and no user can read another user&apos;s research.
          </p>
        </div>
        <Link
          href="/admin/monetisation"
          className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-signal hover:text-paper"
        >
          <ArrowLeft size={11} /> Monetisation
        </Link>
      </div>

      <div className="mt-5 border border-line bg-ink-raised/60 px-4 py-3">
        <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-paper">
          {status.configured ? 'Provider configured' : 'No provider configured'}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          {status.configured
            ? `${status.provider} · ${status.model}. Limits: ${status.hourlyRequests}/hour and ${status.dailyRequests}/24 hours per user. Pricing is ${
                status.pricingConfigured ? 'configured' : 'not configured'
              }; missing prices are never guessed.`
            : status.configurationError ??
              'All AI surfaces fall back to deterministic source analysis. Configure a server-side provider before claiming AI-assisted output.'}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-px overflow-hidden border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="bg-ink px-4 py-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">{metric.label}</p>
            <p className="tnum mt-2 font-display text-[clamp(1.5rem,2.4vw,2rem)] leading-none text-paper">
              {metric.value}
            </p>
            <p className="mt-1.5 text-[10px] leading-snug text-faint">{metric.meta}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="border border-line">
          <div className="border-b border-line px-4 py-2.5">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">By task</h2>
          </div>
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line/70 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                <th className="px-4 py-2">Task</th>
                <th className="px-4 py-2 text-right">Records</th>
              </tr>
            </thead>
            <tbody>
              {usage.byTask.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-4 py-6 text-center text-[11px] text-muted">
                    No AI usage has been recorded.
                  </td>
                </tr>
              )}
              {usage.byTask.map((entry) => (
                <tr key={entry.task} className="border-b border-line/50 last:border-0">
                  <td className="px-4 py-2 text-[11.5px] text-paper-dim">
                    {taskLabels[entry.task] ?? entry.task}
                  </td>
                  <td className="tnum px-4 py-2 text-right font-mono text-[10px] text-paper">
                    {entry.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="border border-line">
          <div className="border-b border-line px-4 py-2.5">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">By account</h2>
          </div>
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line/70 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                <th className="px-4 py-2">User</th>
                <th className="px-4 py-2 text-right">Records</th>
              </tr>
            </thead>
            <tbody>
              {usage.byUser.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-4 py-6 text-center text-[11px] text-muted">
                    No account activity.
                  </td>
                </tr>
              )}
              {usage.byUser.map((entry) => (
                <tr key={entry.userId} className="border-b border-line/50 last:border-0">
                  <td className="px-4 py-2 font-mono text-[10px] text-paper-dim">
                    {shortId(entry.userId)}
                  </td>
                  <td className="tnum px-4 py-2 text-right font-mono text-[10px] text-paper">
                    {entry.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="mt-5 border border-line">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper">
            Recent records
          </h2>
          <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            {usage.totalTokens.toLocaleString('en-US')} tokens reported
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-line/70 font-mono text-[7.5px] uppercase tracking-[0.1em] text-faint">
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Task</th>
                <th className="px-4 py-2">Provider</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2 text-right">Tokens</th>
                <th className="px-4 py-2 text-right">Cost</th>
              </tr>
            </thead>
            <tbody>
              {usage.recent.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[11px] text-muted">
                    No usage records yet.
                  </td>
                </tr>
              )}
              {usage.recent.map((record) => (
                <tr key={record.id} className="border-b border-line/50 last:border-0">
                  <td className="px-4 py-2 font-mono text-[9px] text-faint">
                    {formatDateTime(record.createdAt)}
                  </td>
                  <td className="px-4 py-2 text-[11px] text-paper-dim">
                    {taskLabels[record.task] ?? record.task}
                  </td>
                  <td className="px-4 py-2 font-mono text-[9px] uppercase tracking-[0.06em] text-muted">
                    {record.provider}
                    {record.model ? ` · ${record.model}` : ''}
                  </td>
                  <td className="px-4 py-2 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                    {record.status}
                  </td>
                  <td className="tnum px-4 py-2 text-right font-mono text-[10px] text-paper-dim">
                    {record.totalTokens === undefined ? '—' : record.totalTokens.toLocaleString('en-US')}
                  </td>
                  <td className="tnum px-4 py-2 text-right font-mono text-[10px] text-paper-dim">
                    {record.estimatedCostUsd === undefined
                      ? '—'
                      : `$${record.estimatedCostUsd.toFixed(6)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 text-[10px] leading-relaxed text-faint">
        Token and cost fields are shown only when the provider returns them and a price is
        configured. MOSPHER does not estimate hidden usage. Cache hits are stored as records but do
        not consume provider quota. Verification status is never changed by any AI feature.
      </p>
    </div>
  );
}
