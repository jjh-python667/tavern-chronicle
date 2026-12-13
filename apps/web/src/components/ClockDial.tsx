interface ClockDialProps {
  current: number;
  max: number;
  size?: number;
  tone?: 'accent' | 'warning' | 'danger';
  title?: string;
}

export function ClockDial({ current, max, size = 28, tone = 'accent', title }: ClockDialProps) {
  const segments = Math.max(2, Math.min(12, max));
  const filled = Math.max(0, Math.min(segments, current));
  const ratio = filled / segments;
  const effectiveTone = ratio >= 0.75 && tone === 'accent' ? 'danger' : tone;
  const fillColor =
    effectiveTone === 'danger'
      ? 'var(--danger)'
      : effectiveTone === 'warning'
        ? 'var(--warning)'
        : 'var(--accent)';

  const cx = 20;
  const cy = 20;
  const r = 17;

  const slices = Array.from({ length: segments }, (_, i) => {
    const startAngle = (i / segments) * Math.PI * 2 - Math.PI / 2;
    const endAngle = ((i + 1) / segments) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
    return { i, d, active: i < filled };
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-label={title ? `${title} ${filled}/${segments}` : `${filled}/${segments}`}
      className={`shrink-0 ${ratio >= 0.75 ? 'animate-pulse' : ''}`}
    >
      <circle cx={cx} cy={cy} r={r} fill="var(--bg-input)" stroke="var(--border-strong)" strokeWidth="1.5" />
      {slices.map((s) => (
        <path
          key={s.i}
          d={s.d}
          fill={s.active ? fillColor : 'transparent'}
          fillOpacity={s.active ? 0.85 : 0}
          stroke="var(--bg-panel)"
          strokeWidth="1.5"
        />
      ))}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={ratio >= 0.75 ? fillColor : 'var(--border-strong)'} strokeWidth="1.5" />
    </svg>
  );
}
