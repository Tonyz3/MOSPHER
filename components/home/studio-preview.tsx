import { Coins, FileText, LayoutDashboard, ShieldCheck } from 'lucide-react';

export function StudioPreview() {
  return (
    <div className="relative overflow-hidden">
      <div className="absolute -inset-6 -z-10 bg-[radial-gradient(circle_at_70%_20%,rgba(29,63,191,0.09),transparent_60%)]" />
      <div className="overflow-hidden border border-line bg-ink-raised shadow-[0_24px_80px_-40px_rgba(0,0,0,0.9)]">
        <div className="flex h-8 items-center gap-1.5 border-b border-line bg-panel/60 px-3">
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="mx-auto font-mono text-[9px] tracking-[0.08em] text-faint">
            studio.mospher.news · preview
          </span>
        </div>

        <div className="grid grid-cols-[52px_1fr] sm:grid-cols-[148px_1fr]">
          <div className="border-r border-line p-2 sm:p-3">
            <div className="mb-5 flex items-center gap-2 px-1 py-1">
              <span className="h-5 w-5 shrink-0 rounded-full border border-signal/40 bg-signal/10" />
              <span className="hidden font-mono text-[9px] uppercase tracking-[0.12em] text-paper-dim sm:block">
                Studio
              </span>
            </div>
            {[
              { icon: LayoutDashboard, label: 'Overview', active: true },
              { icon: FileText, label: 'Drafts' },
              { icon: ShieldCheck, label: 'Verification' },
              { icon: Coins, label: 'Payouts' },
            ].map((item) => (
              <div
                key={item.label}
                className={`mb-1 flex items-center gap-2 rounded-xs px-2 py-1.5 ${
                  item.active ? 'bg-panel-2 text-paper' : 'text-faint'
                }`}
              >
                <item.icon size={13} strokeWidth={1.6} className="shrink-0" />
                <span className="hidden text-[10px] sm:block">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="min-w-0 p-3 sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-faint">Tuesday, 02 Dec</p>
                <p className="mt-1 font-display text-[1.3rem] leading-none text-paper">Good evening, Ada.</p>
              </div>
              <span className="hidden bg-signal px-2 py-1 font-mono text-[8px] uppercase tracking-[0.12em] text-ink sm:block">
                New story
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-y border-line py-3">
              {[
                { label: 'Drafts', value: '03' },
                { label: 'In review', value: '01' },
                { label: 'Paid out', value: '$4.1k' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">{stat.label}</p>
                  <p className="tnum mt-1 font-display text-lg leading-none text-paper">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-2">
              {[
                { title: 'Validator economics after the upgrade', status: 'Draft', tone: 'text-faint border-line' },
                { title: 'Stablecoin float hits a high', status: 'In review', tone: 'text-signal border-signal/40' },
                { title: 'The creator economy prices trust', status: 'Published', tone: 'text-up border-up/40' },
              ].map((row) => (
                <div key={row.title} className="flex items-center justify-between gap-3">
                  <p className="truncate text-[10.5px] text-paper-dim">{row.title}</p>
                  <span
                    className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.1em] ${row.tone}`}
                  >
                    {row.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border border-line bg-panel/50 px-3 py-2.5">
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Next payout</p>
                <p className="tnum mt-0.5 font-mono text-[11px] text-paper">12.40 SOL</p>
              </div>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                Illustrative
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
