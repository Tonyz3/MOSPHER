type SparklineProps = {
  data: number[];
  positive?: boolean;
  className?: string;
  width?: number;
  height?: number;
  area?: boolean;
  label?: string;
};

export function Sparkline({
  data,
  positive = true,
  className = '',
  width = 132,
  height = 36,
  area = true,
  label,
}: SparklineProps) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pad = 2;

  const points = data.map((value, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });

  const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  const fill = `${line} L${width} ${height} L0 ${height} Z`;
  const tone = positive ? 'text-up' : 'text-down';

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={`${tone} ${className}`.trim()}
      role={label ? 'img' : 'presentation'}
      aria-label={label}
      preserveAspectRatio="none"
    >
      {area && <path d={fill} fill="currentColor" opacity="0.1" />}
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
