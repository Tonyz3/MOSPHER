export function AudienceChart({
  values,
  labels,
  title = 'Views · 14 days',
  unit = 'views',
  delta,
}: {
  values: number[];
  labels: string[];
  title?: string;
  unit?: string;
  /** Percentage change, only when there is a real prior period to compare. */
  delta?: number | null;
}) {
  const max = Math.max(1, ...values);
  const total = values.reduce((sum, value) => sum + value, 0);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">{title}</p>
          <p className="tnum mt-1 font-display text-[1.8rem] leading-none text-paper">
            {new Intl.NumberFormat('en-US').format(total)}
          </p>
        </div>
        {typeof delta === 'number' && Number.isFinite(delta) ? (
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] ${
              delta >= 0 ? 'border-up/30 text-up' : 'border-down/30 text-down'
            }`}
          >
            {delta >= 0 ? '+' : ''}
            {delta.toFixed(1)}%
          </span>
        ) : (
          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
            {total === 0 ? 'No views yet' : 'No prior period'}
          </span>
        )}
      </div>

      <div
        className="mt-5 flex h-32 items-end gap-1 sm:gap-1.5"
        role="img"
        aria-label={`${title}: ${total} ${unit}`}
      >
        {values.map((value, index) => (
          <div
            key={labels[index] ?? index}
            className="group relative flex h-full flex-1 flex-col justify-end"
          >
            <div
              className="w-full bg-line-strong transition-colors group-hover:bg-signal"
              style={{ height: `${Math.max(6, (value / max) * 100)}%` }}
              title={`${labels[index]}: ${value} ${unit}`}
            />
          </div>
        ))}
      </div>

      <div className="mt-2 flex justify-between font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
        <span>{labels[0]}</span>
        <span>{labels[Math.floor(labels.length / 2)]}</span>
        <span>Today</span>
      </div>
    </div>
  );
}
