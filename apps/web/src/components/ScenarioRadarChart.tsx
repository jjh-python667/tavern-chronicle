import { useId, useMemo } from 'react';
import {
  SCENARIO_RADAR_AXES,
  type RadarAxisKey,
  type ScenarioCategoryId,
  type ScenarioRadarScores
} from '@tavern/core/browser';

export function categoryAccentCssVar(categoryId: ScenarioCategoryId): string {
  switch (categoryId) {
    case 'locked_room_meta':
      return 'var(--cat-locked-room)';
    case 'folk_retro':
      return 'var(--cat-folk-retro)';
    case 'urban_campus':
      return 'var(--cat-urban-campus)';
    case 'arcane_steampunk':
      return 'var(--cat-arcane-steampunk)';
    case 'dungeon_epic':
      return 'var(--cat-dungeon-epic)';
    case 'cozy_heist':
      return 'var(--cat-cozy-heist)';
  }
}

export function categoryBadgeStyle(categoryId: ScenarioCategoryId): {
  color: string;
  borderColor: string;
  backgroundColor: string;
} {
  const tone = categoryAccentCssVar(categoryId);
  return {
    color: 'var(--text-main)',
    borderColor: `color-mix(in srgb, ${tone} 46%, transparent)`,
    backgroundColor: `color-mix(in srgb, ${tone} 14%, transparent)`
  };
}

export type RadarVariant = 'micro' | 'compact' | 'full';

export interface ScenarioRadarChartProps {
  scores: ScenarioRadarScores;
  /** Optional baseline (classic-tier) polygon rendered as a dashed reference outline */
  baselineScores?: ScenarioRadarScores;
  /** Optional second scenario polygon for side-by-side comparison */
  compareScores?: ScenarioRadarScores;
  /** Primary accent hex/css color (defaults to category accent or brass gold) */
  accentColor?: string;
  /** Compare polygon accent color */
  compareColor?: string;
  /** Size & detail level */
  variant?: RadarVariant;
  /** Currently focused / highlighted axis */
  activeAxis?: RadarAxisKey | null;
  /** Callback when hovering or clicking an axis vertex */
  onSelectAxis?: (axis: RadarAxisKey) => void;
  /** Accessible title prefix */
  title?: string;
  className?: string;
}

const AXES_COUNT = SCENARIO_RADAR_AXES.length; // 6

function polarToCartesian(cx: number, cy: number, radius: number, index: number): { x: number; y: number } {
  // Start directly at 12 o'clock (-90deg), clockwise
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / AXES_COUNT;
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius
  };
}

function buildPolygonPoints(
  scores: ScenarioRadarScores,
  cx: number,
  cy: number,
  maxRadius: number
): string {
  return SCENARIO_RADAR_AXES.map((axis, idx) => {
    const val = Math.max(0.5, Math.min(5, scores[axis.key] ?? 1));
    const r = (val / 5) * maxRadius;
    const { x, y } = polarToCartesian(cx, cy, r, idx);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
}

function buildRingPoints(cx: number, cy: number, radius: number): string {
  return Array.from({ length: AXES_COUNT }, (_, idx) => {
    const { x, y } = polarToCartesian(cx, cy, radius, idx);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
}

function formatScore(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return Number.isInteger(n) ? `${n}.0` : n.toFixed(1);
}

export function ScenarioRadarChart({
  scores,
  baselineScores,
  compareScores,
  accentColor = '#eab354',
  compareColor = '#38bdf8',
  variant = 'full',
  activeAxis = null,
  onSelectAxis,
  title = '剧本六维难度雷达',
  className = ''
}: ScenarioRadarChartProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const fillGradId = `radar-fill-${uid}`;
  const compareGradId = `radar-cmp-${uid}`;
  const glowId = `radar-glow-${uid}`;

  const config = useMemo(() => {
    if (variant === 'micro') {
      return {
        viewBox: 100,
        cx: 50,
        cy: 50,
        maxRadius: 34,
        labelRadius: 44,
        rings: [2, 3.5, 5],
        showLabels: false,
        showAstrolabe: false,
        dotRadius: 2.3
      };
    }
    if (variant === 'compact') {
      return {
        viewBox: 220,
        cx: 110,
        cy: 110,
        maxRadius: 68,
        labelRadius: 91,
        rings: [1, 2, 3, 4, 5],
        showLabels: true,
        showAstrolabe: true,
        dotRadius: 3.6
      };
    }
    return {
      viewBox: 300,
      cx: 150,
      cy: 150,
      maxRadius: 96,
      labelRadius: 126,
      rings: [1, 2, 3, 4, 5],
      showLabels: true,
      showAstrolabe: true,
      dotRadius: 4.5
    };
  }, [variant]);

  const { viewBox, cx, cy, maxRadius, labelRadius, rings, showLabels, showAstrolabe, dotRadius } = config;

  const mainPoints = useMemo(
    () => buildPolygonPoints(scores, cx, cy, maxRadius),
    [scores, cx, cy, maxRadius]
  );

  const baselineDiffers = useMemo(() => {
    if (!baselineScores) return false;
    return SCENARIO_RADAR_AXES.some(
      (a) => Math.abs((baselineScores[a.key] ?? 0) - (scores[a.key] ?? 0)) > 0.05
    );
  }, [baselineScores, scores]);

  const baselinePoints = useMemo(
    () => (baselineScores && baselineDiffers ? buildPolygonPoints(baselineScores, cx, cy, maxRadius) : null),
    [baselineScores, baselineDiffers, cx, cy, maxRadius]
  );

  const comparePoints = useMemo(
    () => (compareScores ? buildPolygonPoints(compareScores, cx, cy, maxRadius) : null),
    [compareScores, cx, cy, maxRadius]
  );

  const ariaSummary = useMemo(() => {
    const parts = SCENARIO_RADAR_AXES.map((a) => `${a.label}${formatScore(scores[a.key])}`).join('，');
    return `${title}（满分5分）：${parts}`;
  }, [scores, title]);

  const sizeClass =
    variant === 'micro'
      ? 'w-[76px] h-[76px]'
      : variant === 'compact'
        ? 'w-[184px] h-[184px]'
        : 'w-full max-w-[280px] aspect-square';

  return (
    <svg
      viewBox={`0 0 ${viewBox} ${viewBox}`}
      role="img"
      aria-label={ariaSummary}
      data-radar-variant={variant}
      className={`select-none overflow-visible ${sizeClass} ${className}`}
    >
      <defs>
        <radialGradient id={fillGradId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={accentColor} stopOpacity={variant === 'micro' ? '0.42' : '0.36'} />
          <stop offset="72%" stopColor={accentColor} stopOpacity={variant === 'micro' ? '0.24' : '0.22'} />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0.46" />
        </radialGradient>
        <radialGradient id={compareGradId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={compareColor} stopOpacity="0.14" />
          <stop offset="100%" stopColor={compareColor} stopOpacity="0.34" />
        </radialGradient>
        <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation={variant === 'micro' ? '1.4' : '2.6'} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Outer antique astrolabe calibration ring (compact & full) */}
      {showAstrolabe && (
        <g aria-hidden="true">
          <circle
            cx={cx}
            cy={cy}
            r={maxRadius + (variant === 'full' ? 7 : 5)}
            fill="none"
            stroke="var(--border-strong)"
            strokeOpacity="0.42"
            strokeWidth="0.9"
            strokeDasharray="2 4"
          />
          {Array.from({ length: 12 }, (_, idx) => {
            const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 12;
            const inner = maxRadius + (variant === 'full' ? 4 : 3);
            const outer = maxRadius + (idx % 2 === 0 ? (variant === 'full' ? 10 : 7) : (variant === 'full' ? 7.5 : 5.5));
            return (
              <line
                key={idx}
                x1={(cx + Math.cos(angle) * inner).toFixed(2)}
                y1={(cy + Math.sin(angle) * inner).toFixed(2)}
                x2={(cx + Math.cos(angle) * outer).toFixed(2)}
                y2={(cy + Math.sin(angle) * outer).toFixed(2)}
                stroke="var(--border-strong)"
                strokeOpacity={idx % 2 === 0 ? '0.6' : '0.3'}
                strokeWidth={idx % 2 === 0 ? '1.1' : '0.7'}
              />
            );
          })}
        </g>
      )}

      {/* Concentric hexagonal grid rings */}
      <g aria-hidden="true">
        {rings.map((level) => {
          const r = (level / 5) * maxRadius;
          const isOuter = level === 5;
          return (
            <polygon
              key={level}
              points={buildRingPoints(cx, cy, r)}
              fill={isOuter ? 'var(--bg-panel)' : 'none'}
              fillOpacity={isOuter ? '0.45' : undefined}
              stroke="var(--border-strong)"
              strokeOpacity={isOuter ? '0.78' : '0.38'}
              strokeWidth={isOuter ? (variant === 'micro' ? '1.1' : '1.25') : '0.8'}
              strokeDasharray={isOuter || variant === 'micro' ? undefined : '2.5 2.5'}
            />
          );
        })}

        {/* Radial axis spokes */}
        {SCENARIO_RADAR_AXES.map((axis, idx) => {
          const end = polarToCartesian(cx, cy, maxRadius, idx);
          const isActive = activeAxis === axis.key;
          return (
            <line
              key={axis.key}
              x1={cx}
              y1={cy}
              x2={end.x.toFixed(2)}
              y2={end.y.toFixed(2)}
              stroke={isActive ? accentColor : 'var(--border-strong)'}
              strokeOpacity={isActive ? '0.9' : '0.42'}
              strokeWidth={isActive ? '1.5' : '0.85'}
            />
          );
        })}

        {/* Scale ring numeric ticks along vertical axis (full variant) */}
        {variant === 'full' &&
          [2, 4, 5].map((tick) => {
            const y = cy - (tick / 5) * maxRadius + 3;
            return (
              <text
                key={tick}
                x={cx + 4}
                y={y.toFixed(1)}
                fill="var(--text-muted)"
                fillOpacity="0.72"
                fontSize="8.5"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {tick}
              </text>
            );
          })}
      </g>

      {/* Baseline classic reference polygon (when viewing story/hardcore shifted radar) */}
      {baselinePoints && (
        <polygon
          points={baselinePoints}
          fill="none"
          stroke="var(--text-muted)"
          strokeOpacity="0.62"
          strokeWidth={variant === 'micro' ? '1.0' : '1.35'}
          strokeDasharray={variant === 'micro' ? '2 2' : '4 3'}
          className="motion-safe:transition-all motion-safe:duration-300"
        />
      )}

      {/* Optional comparison scenario overlay polygon */}
      {comparePoints && (
        <g>
          <polygon
            points={comparePoints}
            fill={`url(#${compareGradId})`}
            stroke={compareColor}
            strokeWidth="1.75"
            strokeLinejoin="round"
            strokeDasharray="5 2.5"
            className="motion-safe:transition-all motion-safe:duration-300"
          />
          {SCENARIO_RADAR_AXES.map((axis, idx) => {
            const val = Math.max(0.5, Math.min(5, compareScores![axis.key] ?? 1));
            const pt = polarToCartesian(cx, cy, (val / 5) * maxRadius, idx);
            return (
              <circle
                key={`cmp-${axis.key}`}
                cx={pt.x.toFixed(2)}
                cy={pt.y.toFixed(2)}
                r={variant === 'full' ? 3 : 2.2}
                fill={compareColor}
                stroke="var(--bg-panel)"
                strokeWidth="1"
              />
            );
          })}
        </g>
      )}

      {/* Primary scenario data polygon with luminous stroke */}
      <polygon
        points={mainPoints}
        fill={`url(#${fillGradId})`}
        stroke={accentColor}
        strokeWidth={variant === 'micro' ? '1.65' : '2.15'}
        strokeLinejoin="round"
        filter={variant === 'micro' ? undefined : `url(#${glowId})`}
        className="motion-safe:transition-all motion-safe:duration-300"
      />

      {/* Vertices & interactive hit targets */}
      {SCENARIO_RADAR_AXES.map((axis, idx) => {
        const val = Math.max(0.5, Math.min(5, scores[axis.key] ?? 1));
        const pt = polarToCartesian(cx, cy, (val / 5) * maxRadius, idx);
        const isActive = activeAxis === axis.key;
        const interactive = Boolean(onSelectAxis && variant !== 'micro');
        return (
          <g
            key={axis.key}
            className={interactive ? 'cursor-pointer' : undefined}
            onMouseEnter={interactive ? () => onSelectAxis?.(axis.key) : undefined}
            onClick={interactive ? () => onSelectAxis?.(axis.key) : undefined}
          >
            {isActive && variant !== 'micro' && (
              <circle
                cx={pt.x.toFixed(2)}
                cy={pt.y.toFixed(2)}
                r={dotRadius + 4.5}
                fill={accentColor}
                fillOpacity="0.22"
                stroke={accentColor}
                strokeWidth="1.2"
              />
            )}
            <circle
              cx={pt.x.toFixed(2)}
              cy={pt.y.toFixed(2)}
              r={isActive ? dotRadius + 1.2 : dotRadius}
              fill={accentColor}
              stroke="var(--bg-panel)"
              strokeWidth={variant === 'micro' ? '1' : '1.5'}
              className="motion-safe:transition-all motion-safe:duration-200"
            />
            {interactive && (
              <circle
                cx={pt.x.toFixed(2)}
                cy={pt.y.toFixed(2)}
                r="14"
                fill="transparent"
              />
            )}
          </g>
        );
      })}

      {/* Center brass pivot pin */}
      <circle
        cx={cx}
        cy={cy}
        r={variant === 'micro' ? 1.5 : 2.3}
        fill="var(--border-strong)"
        aria-hidden="true"
      />

      {/* Axis labels (compact & full) */}
      {showLabels &&
        SCENARIO_RADAR_AXES.map((axis, idx) => {
          const pos = polarToCartesian(cx, cy, labelRadius, idx);
          const isActive = activeAxis === axis.key;
          const interactive = Boolean(onSelectAxis);
          const scoreVal = formatScore(scores[axis.key]);

          // Determine crisp text anchor so left/right labels never clip
          let anchor: 'middle' | 'start' | 'end' = 'middle';
          if (idx === 1 || idx === 2) anchor = 'start';
          if (idx === 4 || idx === 5) anchor = 'end';

          const nudgeX = idx === 1 || idx === 2 ? -4 : idx === 4 || idx === 5 ? 4 : 0;
          const nudgeY = idx === 0 ? -2 : idx === 3 ? 6 : 0;

          return (
            <g
              key={`lbl-${axis.key}`}
              className={interactive ? 'cursor-pointer' : undefined}
              onMouseEnter={interactive ? () => onSelectAxis?.(axis.key) : undefined}
              onClick={interactive ? () => onSelectAxis?.(axis.key) : undefined}
            >
              <text
                x={(pos.x + nudgeX).toFixed(1)}
                y={(pos.y + nudgeY).toFixed(1)}
                textAnchor={anchor}
                dominantBaseline="central"
                fill={isActive ? accentColor : 'var(--text-main)'}
                fontSize={variant === 'full' ? '11.5' : '10'}
                fontWeight={isActive ? '700' : '600'}
              >
                {variant === 'full' ? `${axis.icon} ${axis.label}` : axis.shortLabel}
              </text>
              <text
                x={(pos.x + nudgeX).toFixed(1)}
                y={(pos.y + nudgeY + (variant === 'full' ? 13 : 11)).toFixed(1)}
                textAnchor={anchor}
                dominantBaseline="central"
                fill={isActive ? accentColor : 'var(--text-muted)'}
                fontSize={variant === 'full' ? '10' : '9'}
                fontFamily="ui-monospace, SFMono-Regular, monospace"
                fontWeight={isActive ? '700' : '500'}
              >
                {scoreVal}
                {compareScores ? ` / ${formatScore(compareScores[axis.key])}` : ''}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
