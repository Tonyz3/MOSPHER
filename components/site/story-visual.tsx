import type { StoryCategory } from '@/lib/types';

const motifByCategory: Record<StoryCategory, 'chart' | 'orbit' | 'columns' | 'network' | 'wave' | 'grid'> = {
  Markets: 'chart',
  Bitcoin: 'grid',
  Ethereum: 'network',
  Solana: 'orbit',
  DeFi: 'columns',
  Technology: 'grid',
  Regulation: 'columns',
  Analysis: 'chart',
  'On-chain': 'network',
  Creators: 'wave',
  Infrastructure: 'grid',
};

const seeded = (seed: string) => {
  let value = [...seed].reduce((acc, char) => acc * 31 + char.charCodeAt(0), 11);
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
};

const indexFor = (slug: string) =>
  String(([...slug].reduce((acc, char) => acc + char.charCodeAt(0), 0) % 89) + 10).padStart(2, '0');

/**
 * Editorial artwork generated from the story slug. No stock photography, no
 * external image requests, and every story gets a stable visual fingerprint.
 *
 * The treatment is deliberately print-like: a warm paper plate, a fine
 * registration grid, a single cobalt rule and a numbered figure mark. It is
 * meant to read as commissioned data illustration, not a dashboard widget.
 */
export function StoryVisual({
  slug,
  category,
  className = '',
  showLabel = true,
}: {
  slug: string;
  category: StoryCategory;
  className?: string;
  showLabel?: boolean;
}) {
  const random = seeded(slug);
  const motif = motifByCategory[category];
  const figure = indexFor(slug);
  const width = 400;
  const height = 240;

  return (
    <div
      className={`group/visual relative isolate overflow-hidden border border-line bg-panel ${className}`.trim()}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_26%_14%,rgba(255,255,255,0.55),transparent_50%),linear-gradient(145deg,#eee6d7_0%,#e5dbca_56%,#dbd0bc_100%)]" />
      <div className="absolute inset-0 grid-overlay opacity-80" />
      <div className="absolute inset-x-0 top-0 h-px bg-paper/25" />
      <div className="absolute inset-y-0 left-0 w-[3px] bg-signal/60" />
      <div className="absolute left-4 top-4 h-px w-12 bg-signal/70" />

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full text-paper/75"
      >
        {motif === 'chart' && (
          <g>
            {Array.from({ length: 19 }).map((_, index) => {
              const barHeight = 18 + random() * 108;
              return (
                <rect
                  key={index}
                  x={16 + index * 20}
                  y={height - 38 - barHeight}
                  width="8"
                  height={barHeight}
                  fill="currentColor"
                  opacity={0.14 + random() * 0.2}
                />
              );
            })}
            {(() => {
              const points = Array.from({ length: 19 }).map((_, index) => ({
                x: 20 + index * 20,
                y: 128 - random() * 64,
              }));
              const line = points
                .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y.toFixed(1)}`)
                .join(' ');
              const area = `${line} L${points[points.length - 1].x} ${height - 38} L${points[0].x} ${height - 38} Z`;
              const last = points[points.length - 1];
              return (
                <>
                  <path d={area} fill="#1d3fbf" opacity="0.09" />
                  <path d={line} fill="none" stroke="#1d3fbf" strokeWidth="1.8" />
                  <circle cx={last.x} cy={last.y} r="4.5" fill="#1d3fbf" opacity="0.18" />
                  <circle cx={last.x} cy={last.y} r="2.2" fill="#1d3fbf" />
                </>
              );
            })()}
            <line
              x1="0"
              y1={height - 38}
              x2={width}
              y2={height - 38}
              stroke="currentColor"
              opacity="0.28"
            />
            {Array.from({ length: 9 }).map((_, index) => (
              <line
                key={`tick-${index}`}
                x1={16 + index * 46}
                y1={height - 38}
                x2={16 + index * 46}
                y2={height - 34}
                stroke="currentColor"
                opacity="0.3"
              />
            ))}
          </g>
        )}

        {motif === 'orbit' && (
          <g>
            {[38, 66, 94, 122].map((radius, index) => (
              <circle
                key={radius}
                cx={width / 2}
                cy={height / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={index === 0 ? 1 : 0.8}
                opacity={0.28 + index * 0.06}
                strokeDasharray={index % 2 ? '2 6' : undefined}
              />
            ))}
            {[0, 1, 2].map((ring) => {
              const angle = random() * Math.PI * 2;
              const radius = 38 + ring * 28;
              return (
                <circle
                  key={`ring-dot-${ring}`}
                  cx={width / 2 + Math.cos(angle) * radius}
                  cy={height / 2 + Math.sin(angle) * radius}
                  r={ring === 0 ? 3.4 : 2.2}
                  fill="#1d3fbf"
                  opacity={0.9 - ring * 0.18}
                />
              );
            })}
            {Array.from({ length: 12 }).map((_, index) => {
              const angle = random() * Math.PI * 2;
              const radius = 22 + random() * 104;
              return (
                <circle
                  key={index}
                  cx={width / 2 + Math.cos(angle) * radius}
                  cy={height / 2 + Math.sin(angle) * radius}
                  r={1.4}
                  fill="currentColor"
                  opacity="0.5"
                />
              );
            })}
            <circle cx={width / 2} cy={height / 2} r="17" fill="#1d3fbf" opacity="0.1" />
            <circle cx={width / 2} cy={height / 2} r="2.4" fill="#1d3fbf" />
          </g>
        )}

        {motif === 'columns' && (
          <g>
            {[0, 1, 2].map((column) => (
              <g key={column} transform={`translate(${62 + column * 96} 30)`}>
                <rect
                  width="68"
                  height="180"
                  fill="#f7f2e7"
                  fillOpacity="0.45"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  opacity="0.72"
                />
                <rect x="0" y="0" width="68" height="3" fill="#1d3fbf" opacity="0.75" />
                <line x1="12" y1="25" x2="52" y2="25" stroke="#1d3fbf" strokeWidth="2.4" opacity="0.75" />
                {Array.from({ length: 8 }).map((_, line) => (
                  <line
                    key={line}
                    x1="12"
                    y1={44 + line * 15}
                    x2={12 + 22 + random() * 22}
                    y2={44 + line * 15}
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity={line === 0 ? 0.65 : 0.42}
                  />
                ))}
              </g>
            ))}
          </g>
        )}

        {motif === 'network' && (
          <g>
            {Array.from({ length: 24 }).map((_, index) => {
              const x = 26 + random() * (width - 52);
              const y = 22 + random() * (height - 44);
              return (
                <circle
                  key={`n-${index}`}
                  cx={x}
                  cy={y}
                  r={index % 5 === 0 ? 2.4 : 1.4}
                  fill={index % 5 === 0 ? '#1d3fbf' : 'currentColor'}
                  opacity={index % 5 === 0 ? 0.9 : 0.62}
                />
              );
            })}
            <path
              d={Array.from({ length: 9 })
                .map(
                  (_, index) =>
                    `${index === 0 ? 'M' : 'L'}${48 + index * 38} ${116 + Math.sin(index * 0.9) * 52}`,
                )
                .join(' ')}
              fill="none"
              stroke="#1d3fbf"
              strokeWidth="1.2"
              opacity="0.65"
            />
            <circle
              cx={width / 2}
              cy={height / 2}
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
              opacity="0.4"
            />
            <circle cx={width / 2} cy={height / 2} r="3.4" fill="#1d3fbf" />
          </g>
        )}

        {motif === 'wave' && (
          <g>
            {Array.from({ length: 6 }).map((_, row) => (
              <path
                key={row}
                d={Array.from({ length: 34 })
                  .map((_, point) => {
                    const x = (point / 33) * width;
                    const amplitude = 7 + row * 5;
                    const y =
                      height / 2 +
                      Math.sin((point / 33) * Math.PI * (2 + row * 0.4) + random()) * amplitude +
                      (row - 2.5) * 14;
                    return `${point === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke={row === 2 ? '#1d3fbf' : 'currentColor'}
                strokeWidth={row === 2 ? 1.8 : 0.9}
                opacity={row === 2 ? 0.9 : 0.38}
              />
            ))}
          </g>
        )}

        {motif === 'grid' && (
          <g>
            {Array.from({ length: 30 }).map((_, index) => {
              const column = index % 6;
              const row = Math.floor(index / 6);
              const active = random() > 0.74;
              return (
                <rect
                  key={index}
                  x={44 + column * 54}
                  y={34 + row * 38}
                  width="40"
                  height="26"
                  fill={active ? '#1d3fbf' : 'none'}
                  fillOpacity={active ? 0.55 : 0}
                  stroke="currentColor"
                  strokeWidth="0.8"
                  opacity={active ? 0.9 : 0.42}
                />
              );
            })}
          </g>
        )}
      </svg>

      <span className="absolute left-3 top-3 h-2.5 w-2.5 border-l border-t border-paper/35" />
      <span className="absolute right-3 top-3 h-2.5 w-2.5 border-r border-t border-paper/35" />
      <span className="absolute bottom-3 left-3 h-2.5 w-2.5 border-b border-l border-paper/35" />
      <span className="absolute bottom-3 right-3 h-2.5 w-2.5 border-b border-r border-paper/35" />

      {showLabel && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 px-4 pb-3 pt-8 font-mono text-[8px] uppercase tracking-[0.18em] text-paper/60">
          <span className="text-signal">{category}</span>
          <span>Fig. {figure} / Mospher</span>
        </div>
      )}
    </div>
  );
}
