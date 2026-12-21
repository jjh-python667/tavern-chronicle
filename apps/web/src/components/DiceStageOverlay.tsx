import { useEffect, useRef, useState } from 'react';
import { Dices, Flame, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { startRollTicks, stopRollTicks } from '../utils/sfx';

function PolyhedralDieGraphic({
  isD20,
  value,
  dieLabel,
  landed,
  strokeColor,
  fillTop,
  fillMid,
  fillBot,
  textClass
}: {
  isD20: boolean;
  value: number;
  dieLabel: string;
  landed: boolean;
  strokeColor: string;
  fillTop: string;
  fillMid: string;
  fillBot: string;
  textClass: string;
}) {
  return (
    <div
      className={`relative w-20 h-20 flex items-center justify-center shrink-0 select-none ${
        landed ? 'dice-poly-land' : 'dice-poly-tumble'
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.48)]" aria-hidden="true">
        {isD20 ? (
          <>
            {/* Outer icosahedron hexagon */}
            <polygon
              points="50,5 91,27 91,73 50,95 9,73 9,27"
              fill={fillMid}
              stroke={strokeColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Top specular facets */}
            <polygon points="50,5 91,27 50,24 9,27" fill={fillTop} opacity="0.88" />
            {/* Side shaded facets */}
            <polygon points="9,27 28,66 9,73" fill={fillBot} opacity="0.72" />
            <polygon points="91,27 72,66 91,73" fill={fillBot} opacity="0.78" />
            <polygon points="50,95 9,73 28,66 72,66 91,73" fill={fillBot} opacity="0.92" />
            {/* Center crisp face triangle */}
            <polygon
              points="50,22 76,66 24,66"
              fill={fillTop}
              fillOpacity="0.34"
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeOpacity="0.8"
            />
            {/* Inner facet ribs */}
            <g stroke={strokeColor} strokeWidth="1.1" strokeOpacity="0.45">
              <line x1="50" y1="5" x2="50" y2="22" />
              <line x1="9" y1="27" x2="24" y2="66" />
              <line x1="91" y1="27" x2="76" y2="66" />
              <line x1="9" y1="73" x2="24" y2="66" />
              <line x1="91" y1="73" x2="76" y2="66" />
              <line x1="50" y1="95" x2="24" y2="66" />
              <line x1="50" y1="95" x2="76" y2="66" />
            </g>
          </>
        ) : (
          <>
            {/* Faceted decahedron / d100 gemstone emblem */}
            <polygon
              points="50,4 94,44 76,92 24,92 6,44"
              fill={fillMid}
              stroke={strokeColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Top sunlit kite facets */}
            <polygon points="50,4 94,44 50,36 6,44" fill={fillTop} opacity="0.85" />
            {/* Lower deep facets */}
            <polygon points="6,44 26,64 24,92" fill={fillBot} opacity="0.78" />
            <polygon points="94,44 74,64 76,92" fill={fillBot} opacity="0.82" />
            <polygon points="24,92 26,64 74,64 76,92" fill={fillBot} opacity="0.95" />
            {/* Center diamond face */}
            <polygon
              points="50,24 76,52 50,82 24,52"
              fill={fillTop}
              fillOpacity="0.3"
              stroke={strokeColor}
              strokeWidth="1.4"
              strokeOpacity="0.8"
            />
            <g stroke={strokeColor} strokeWidth="1" strokeOpacity="0.45">
              <line x1="50" y1="4" x2="50" y2="24" />
              <line x1="6" y1="44" x2="24" y2="52" />
              <line x1="94" y1="44" x2="76" y2="52" />
              <line x1="50" y1="82" x2="24" y2="92" />
              <line x1="50" y1="82" x2="76" y2="92" />
            </g>
          </>
        )}
      </svg>

      {/* Die value overlay */}
      <div className={`absolute inset-0 flex flex-col items-center justify-center ${textClass}`}>
        <span className="text-[8px] font-mono uppercase tracking-widest opacity-80 -mb-0.5">
          {dieLabel}
        </span>
        <span className="text-2xl font-mono font-black tabular-nums leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]">
          {value}
        </span>
      </div>
    </div>
  );
}

function faceValue(stage: { value: number; maxFace: number }, step: number, landed: boolean) {
  if (landed) return stage.value;
  const span = Math.max(2, stage.maxFace);
  return ((step * 17 + stage.value * 3) % span) + 1;
}

export function DiceStageOverlay() {
  const { activeDiceStage, dismissDiceStage, diceFastMotion, toggleDiceFast, commitDiceSettle } = useAppStore();
  const head = activeDiceStage[0];
  const group = head ? activeDiceStage.filter((roll) => roll.pairKey && roll.pairKey === head.pairKey) : [];
  const shown = group.length > 0 ? group : head ? [head] : [];
  const [step, setStep] = useState(0);
  const [landed, setLanded] = useState(false);
  const settled = useRef('');

  useEffect(() => {
    if (!head) return;
    setLanded(false);
    setStep(0);
    settled.current = '';
    const narrow = shown.some((roll) => roll.band === 'narrow_win' || roll.band === 'narrow_loss');
    const base = diceFastMotion ? [80, 85, 90, 95, 100, 105, 110] : [90, 100, 110, 120, 130, 150, 160];
    const delays = narrow ? [...base.slice(0, -2), base[base.length - 2] + 90, base[base.length - 1] + 90] : base;
    let stepIdx = 0;
    let tickTimer: number | null = null;
    let cancelled = false;
    startRollTicks(diceFastMotion);
    const finish = () => {
      if (cancelled || settled.current === head.id) return;
      stopRollTicks();
      setLanded(true);
      settled.current = head.id;
      for (const roll of shown) commitDiceSettle(roll);
    };
    const scheduleNext = () => {
      if (cancelled) return;
      if (stepIdx >= delays.length) {
        finish();
        return;
      }
      setStep(stepIdx + 1);
      const wait = delays[stepIdx];
      stepIdx += 1;
      tickTimer = window.setTimeout(scheduleNext, wait);
    };
    scheduleNext();
    const dismissTimer = window.setTimeout(() => dismissDiceStage(), diceFastMotion ? 1600 : 2200);
    return () => {
      cancelled = true;
      stopRollTicks();
      if (tickTimer !== null) window.clearTimeout(tickTimer);
      window.clearTimeout(dismissTimer);
    };
    // The queue head identity is the animation boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head?.id, diceFastMotion]);

  if (!head) return null;
  const stage = head;

  const skip = () => {
    if (!landed) {
      stopRollTicks();
      setLanded(true);
      if (settled.current !== head.id) {
        settled.current = head.id;
        for (const roll of shown) commitDiceSettle(roll);
      }
      return;
    }
    dismissDiceStage();
  };

  const isCrit = landed && stage.outcome === 'critical';
  const isFumble = landed && stage.outcome === 'fumble';
  const isSanShock = landed && stage.outcome === 'san_shock';
  const isSuccess = landed && stage.outcome === 'success';
  const isD20 = stage.dieLabel.toLowerCase().includes('20') || stage.maxFace === 20;

  const palette = isCrit
    ? {
        stroke: '#fbbf24',
        top: '#f59e0b',
        mid: '#451a03',
        bot: '#271104',
        text: 'text-[var(--dice-face)]',
        card: 'border-amber-400 bg-[var(--bg-panel)]/96 shadow-[0_0_48px_rgba(245,158,11,0.42)]',
        badge: 'bg-amber-400/20 text-amber-300 border-amber-400/60',
        moodLine: '✨ 命运眷顾，惊艳全场！'
      }
    : isFumble
      ? {
          stroke: '#f87171',
          top: '#dc2626',
          mid: '#450a0a',
          bot: '#260606',
          text: 'text-[var(--dice-face)]',
          card: 'border-[var(--danger)] bg-[var(--bg-panel)]/96 shadow-[0_0_42px_rgba(239,68,68,0.4)] dice-stage-shake',
          badge: 'bg-[var(--danger)]/20 text-[var(--danger)] border-[var(--danger)]/60',
          moodLine: '💀 厄运降临，小心意外变故！'
        }
      : isSanShock
        ? {
            stroke: '#c084fc',
            top: '#9333ea',
            mid: '#2e1065',
            bot: '#1a083a',
            text: 'text-[var(--dice-face)]',
            card: 'border-purple-400 bg-[var(--bg-panel)]/96 shadow-[0_0_44px_rgba(168,85,247,0.45)] dice-stage-shake',
            badge: 'bg-purple-500/20 text-purple-300 border-purple-400/60',
            moodLine: '👁️ 寒意浸透脊背，理智剧烈震颤！'
          }
        : isSuccess
          ? {
              stroke: '#4ade80',
              top: '#16a34a',
              mid: '#052e16',
              bot: '#031d0e',
              text: 'text-[var(--dice-face)]',
              card: 'border-[var(--success)]/75 bg-[var(--bg-panel)]/96 shadow-2xl',
              badge: 'bg-[var(--success)]/20 text-[var(--success)] border-[var(--success)]/50',
              moodLine: '🎯 漂亮！稳稳拿下这一步'
            }
          : landed
            ? {
                stroke: '#94a3b8',
                top: '#475569',
                mid: '#1e293b',
                bot: '#0f172a',
                text: 'text-[var(--dice-face)]',
                card: 'border-[var(--border-strong)] bg-[var(--bg-panel)]/96 shadow-2xl',
                badge: 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border)]',
                moodLine: isD20 ? '💨 差之毫厘，换个思路试试看' : '💨 差了一点，下方可看能否烧幸运翻盘'
              }
            : {
                stroke: '#e2ab53',
                top: '#b45309',
                mid: '#1c1917',
                bot: '#0c0a09',
                text: 'text-[var(--dice-face)]',
                card: 'border-[var(--accent)]/70 bg-[var(--bg-panel)]/96 shadow-2xl',
                badge: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/50',
                moodLine: '🎲 命运的骰子在木桌上翻滚...'
              };

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-start justify-center pt-16 px-4">
      {isSanShock && <div aria-hidden="true" className="fixed inset-0 pointer-events-none dice-san-vignette" />}
      {isCrit && <div aria-hidden="true" className="fixed inset-0 pointer-events-none dice-crit-glow" />}

      <div
        role="status"
        aria-live="polite"
        onClick={skip}
        className={`pointer-events-auto relative w-full max-w-md rounded-2xl border-2 px-4 py-3.5 backdrop-blur-md transition-all cursor-pointer select-none ${palette.card} ${landed && (stage.band === 'narrow_win' || stage.band === 'narrow_loss') ? 'dice-breath' : ''}`}
        title="点击跳过动画"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismissDiceStage();
          }}
          aria-label="收起掷骰动效"
          className="absolute right-2.5 top-2.5 p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); toggleDiceFast(); }}
          className="absolute left-2.5 top-2.5 px-1.5 py-0.5 rounded text-[10px] border border-[var(--border)] text-[var(--text-muted)]"
        >
          {diceFastMotion ? '快' : '常速'}
        </button>
        <div className="flex items-center gap-3.5 pt-3">
          <div className="flex items-center gap-1.5 shrink-0">
            {shown.slice(0, 2).map((roll) => (
              <PolyhedralDieGraphic
                key={roll.id}
                isD20={roll.dieLabel.toLowerCase().includes('20') || roll.maxFace === 20}
                value={faceValue(roll, step, landed)}
                dieLabel={roll.dieLabel}
                landed={landed}
                strokeColor={palette.stroke}
                fillTop={palette.top}
                fillMid={palette.mid}
                fillBot={palette.bot}
                textClass={palette.text}
              />
            ))}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5 pr-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)] truncate">
              {isCrit ? (
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : isFumble ? (
                <Flame className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />
              ) : isSanShock ? (
                <ShieldAlert className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              ) : (
                <Dices className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              )}
              <span className="truncate">
                {stage.actorName} · {stage.title}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${palette.badge}`}>
                {landed ? stage.badgeText : '命运落定中...'}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                {landed ? stage.formula : '骰面落定中…'}
              </span>
            </div>
            {landed && stage.faces?.tens && stage.faces.tens.length > 1 && (
              <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                {stage.faces.tens.map((tens, i) => {
                  const kept = tens === stage.faces?.chosenTens;
                  return <span key={`${tens}-${i}`} className={kept ? 'text-[var(--accent)] font-semibold' : 'line-through opacity-50'}>十位 {tens}</span>;
                })}
                <span>个位 {stage.faces.units}</span>
              </div>
            )}
            {landed && stage.faces?.d20s && stage.faces.d20s.length > 1 && (
              <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                {stage.faces.d20s.map((face, i) => {
                  const kept = face === stage.faces?.kept;
                  return <span key={`${face}-${i}`} className={kept ? 'text-[var(--accent)] font-semibold' : 'line-through opacity-50'}>d20 {face}</span>;
                })}
              </div>
            )}

            <div className="text-[11px] text-[var(--text-main)]/85 truncate">
              {landed && stage.flavorLine ? stage.flavorLine : palette.moodLine}
            </div>
            {stage.subtitle && (
              <div className="text-[10px] text-[var(--text-muted)] truncate">{stage.subtitle}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
