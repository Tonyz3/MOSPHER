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

/**
 * Editorial artwork generated from the story slug. No stock photography, no
 * external image requests, and every story gets a stable visual fingerprint.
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
  const width = 400;
  const height = 240;

  return (
    <div
      className={`relative overflow-hidden border border-line bg-[radial-gradient(circle_at_28%_18%,rgba(29,63,191,0.10),transparent_58%),radial-gradient(circle_at_78%_82%,rgba(20,21,26,0.04),transparent_55%)] ${className}`.trim()}
      aria-hidden="true"
    >
      <div className="absolute inset-0 grid-overlay opacity-60" />
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full text-paper/45"
      >
        {motif === 'chart' && (
          <g>
            {Array.from({ length: 16 }).map((_, index) => {
              const barHeight = 24 + random() * 92;
              return (
                <rect
                  key={index}
                  x={22 + index * 23}
                  y={height - 34 - barHeight}
                  width="9"
                  height={barHeight}
                  fill="currentColor"
                  opacity={0.08 + random() * 0.16}
                />
              );
            })}
            <path
              d={Array.from({ length: 16 })
                .map((_, index) => {
                  const y = 120 - random() * 58;
                  return `${index === 0 ? 'M' : 'L'}${22 + index * 23} ${y.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke="#1d3fbf"
              strokeWidth="1.4"
              opacity="0.85"
            />
            <line x1="0" y1={height - 34} x2={width} y2={height - 34} stroke="currentColor" opacity="0.18" />
          </g>
        )}

        {motif === 'orbit' && (
          <g>
            {[36, 62, 88, 112].map((radius, index) => (
              <circle
                key={radius}
                cx={width / 2}
                cy={height / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="0.8"
                opacity={0.12 + index * 0.05}
                strokeDasharray={index % 2 ? '2 5' : undefined}
              />
            ))}
            {Array.from({ length: 9 }).map((_, index) => {
              const angle = random() * Math.PI * 2;
              const radius = 36 + random() * 76;
              return (
                <circle
                  key={index}
                  cx={width / 2 + Math.cos(angle) * radius}
                  cy={height / 2 + Math.sin(angle) * radius}
                  r={index === 0 ? 3.2 : 1.6}
                  fill={index === 0 ? '#1d3fbf' : 'currentColor'}
                  opacity={index === 0 ? 1 : 0.5}
                />
              );
            })}
            <circle cx={width / 2} cy={height / 2} r="18" fill="#1d3fbf" opacity="0.12" />
          </g>
        )}

        {motif === 'columns' && (
          <g>
            {[0, 1, 2].map((column) => (
              <g key={column} transform={`translate(${74 + column * 92} 34)`}>
                <rect width="62" height="172" fill="none" stroke="currentColor" strokeWidth="0.7" opacity="0.22" />
                <line x1="12" y1="22" x2="50" y2="22" stroke="#1d3fbf" strokeWidth="2" opacity="0.7" />
                {Array.from({ length: 7 }).map((_, line) => (
                  <line
                    key={line}
                    x1="12"
                    y1={44 + line * 15}
                    x2={12 + 18 + random() * 28}
                    y2={44 + line * 15}
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity="0.3"
                  />
                ))}
              </g>
            ))}
          </g>
        )}

        {motif === 'network' && (
          <g>
            {Array.from({ length: 18 }).map((_, index) => {
              const x = 30 + random() * (width - 60);
              const y = 26 + random() * (height - 52);
              return <circle key={`n-${index}`} cx={x} cy={y} r={1.6} fill="currentColor" opacity="0.55" />;
            })}
            <path
              d={Array.from({ length: 7 })
                .map((_, index) => `${index === 0 ? 'M' : 'L'}${60 + index * 44} ${100 + Math.sin(index) * 46}`)
                .join(' ')}
              fill="none"
              stroke="#1d3fbf"
              strokeWidth="1.1"
              opacity="0.6"
            />
            <circle cx={width / 2} cy={height / 2} r="34" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.35" />
            <circle cx={width / 2} cy={height / 2} r="3.4" fill="#1d3fbf" />
          </g>
        )}

        {motif === 'wave' && (
          <g>
            {Array.from({ length: 5 }).map((_, row) => (
              <path
                key={row}
                d={Array.from({ length: 32 })
                  .map((_, point) => {
                    const x = (point / 31) * width;
                    const amplitude = 8 + row * 7;
                    const y =
                      height / 2 +
                      Math.sin((point / 31) * Math.PI * (2 + row * 0.5) + random()) * amplitude +
                      (row - 2) * 16;
                    return `${point === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke={row === 2 ? '#1d3fbf' : 'currentColor'}
                strokeWidth={row === 2 ? 1.5 : 0.8}
                opacity={row === 2 ? 0.9 : 0.24}
              />
            ))}
          </g>
        )}

        {motif === 'grid' && (
          <g>
            {Array.from({ length: 24 }).map((_, index) => {
              const column = index % 6;
              const row = Math.floor(index / 6);
              const active = random() > 0.78;
              return (
                <rect
                  key={index}
                  x={52 + column * 52}
                  y={42 + row * 42}
                  width="38"
                  height="28"
                  fill={active ? '#1d3fbf' : 'none'}
                  fillOpacity={active ? 0.5 : 0}
                  stroke="currentColor"
                  strokeWidth="0.7"
                  opacity={active ? 0.9 : 0.24}
                />
              );
            })}
          </g>
        )}
      </svg>

      {showLabel && (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-4 py-3 font-mono text-[9px] uppercase tracking-[0.16em] text-paper/50">
          <span>{category}</span>
          <span>MOSPHER / VISUAL</span>
        </div>
      )}
    </div>
  );
}
