import type { MarketAsset } from '@/lib/types';
import { formatCurrency } from '@/lib/format';

/** Static 7-day area chart rendered from the snapshot sparkline. */
export function PriceChart({ asset }: { asset: MarketAsset }) {
  const width = 880;
  const height = 300;
  const padTop = 18;
  const padBottom = 28;
  const data = asset.sparkline;
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const positive = asset.change24h >= 0;

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = padTop + (1 - (value - min) / span) * (height - padTop - padBottom);
    return [x, y] as const;
  });

  const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${width} ${height - padBottom} L0 ${height - padBottom} Z`;
  const last = points[points.length - 1];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[240px] w-full sm:h-[300px]" role="img" aria-label={`${asset.name} seven-day price chart`}>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + ratio * (height - padTop - padBottom);
          return (
            <g key={ratio}>
              <line x1="0" y1={y} x2={width} y2={y} stroke="#212128" strokeWidth="1" strokeDasharray="2 6" />
              <text x={width} y={y - 4} textAnchor="end" className="fill-[#6b6861] font-mono text-[9px]">
                {formatCurrency(max - ratio * span, max > 100 ? 0 : 3)}
              </text>
            </g>
          );
        })}

        <path d={area} fill={positive ? '#0e7350' : '#b02a23'} opacity="0.08" />
        <path d={line} fill="none" stroke={positive ? '#0e7350' : '#b02a23'} strokeWidth="1.8" strokeLinejoin="round" />
        <line
          x1={last[0]}
          y1={last[1]}
          x2={width}
          y2={last[1]}
          stroke={positive ? '#0e7350' : '#b02a23'}
          strokeWidth="1"
          strokeDasharray="3 4"
          opacity="0.5"
        />
        <circle cx={last[0]} cy={last[1]} r="3.4" fill={positive ? '#0e7350' : '#b02a23'} />
        <circle cx={last[0]} cy={last[1]} r="7" fill={positive ? '#0e7350' : '#b02a23'} opacity="0.18" />

        {['7d', '6d', '5d', '4d', '3d', '2d', '1d', 'Now'].map((label, index, list) => (
          <text
            key={label}
            x={(index / (list.length - 1)) * width}
            y={height - 8}
            textAnchor={index === 0 ? 'start' : index === list.length - 1 ? 'end' : 'middle'}
            className="fill-[#6b6861] font-mono text-[9px]"
          >
            {label}
          </text>
        ))}
      </svg>
    </div>
  );
}
