import { useEffect, useRef, useState } from 'react';
import { Dices, Flame, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { startRollTicks, stopRollTicks } from '../utils/sfx';
import { Stage3DViewport, type Stage3DDiceOutcome } from './Stage3DViewport';

function Polyhedral3DDieStage({
  rollId,
  isD20,
  value,
  dieLabel,
  landed,
  outcome,
  compact,
  reducedMotion,
  textClass,
  ringAccent
}: {
  rollId: string;
  isD20: boolean;
  value: number;
  dieLabel: string;
  landed: boolean;
  outcome: Stage3DDiceOutcome;
  compact: boolean;
  reducedMotion: boolean;
  textClass: string;
  ringAccent: string;
}) {
  const isDramatic = landed && (outcome === 'critical' || outcome === 'fumble' || outcome === 'san_shock');
  return (
    <div
      className={`relative ${compact ? 'w-20 h-20' : 'w-24 h-24'} flex items-center justify-center shrink-0 select-none ${
        landed ? 'dice-poly-land' : ''
      }`}
    >
      {/* Expanding outer ring flare on dramatic outcomes */}
      {isDramatic && !reducedMotion && (
        <div
          aria-hidden="true"
          style={{ borderColor: ringAccent }}
          className="intro-shockwave pointer-events-none absolute inset-2 rounded-full border-2"
        />
      )}

      {/* Real-time 3D tumbling D20 icosahedron / D10 trapezohedron with 60ms landing hitstop & sparks */}
      <Stage3DViewport
        mode="dice"
        dieKind={isD20 ? 'd20' : 'd10'}
        diceOutcome={landed ? outcome : 'rolling'}
        diceLanded={landed}
        diceSeed={rollId}
        reducedMotion={reducedMotion}
        interactive={false}
        className="w-full h-full"
      />

      {/* Crisp centered engraved value badge over the lit 3D polyhedron */}
      <div
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center ${textClass}`}
      >
        <div className="flex flex-col items-center justify-center rounded-full bg-black/38 backdrop-blur-[1px] px-2.5 py-1 shadow-[0_2px_10px_rgba(0,0,0,0.65)] border border-white/10">
          <span className="text-[8px] font-mono uppercase tracking-widest opacity-85 -mb-0.5 leading-none">
            {dieLabel}
          </span>
          <span className="text-2xl font-mono font-black tabular-nums leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]">
            {value}
          </span>
        </div>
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
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const settled = useRef('');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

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
        text: 'text-amber-100',
        card: 'border-amber-400 bg-[var(--bg-panel)]/96 shadow-[0_0_54px_rgba(245,158,11,0.48)]',
        badge: 'bg-amber-400/20 text-amber-300 border-amber-400/60',
        accentLine: 'from-transparent via-amber-400/90 to-transparent',
        moodLine: '✨ 命运眷顾，惊艳全场！'
      }
    : isFumble
      ? {
          stroke: '#f87171',
          text: 'text-rose-100',
          card: 'border-[var(--danger)] bg-[var(--bg-panel)]/96 shadow-[0_0_48px_rgba(239,68,68,0.44)] dice-stage-shake',
          badge: 'bg-[var(--danger)]/20 text-[var(--danger)] border-[var(--danger)]/60',
          accentLine: 'from-transparent via-rose-500/90 to-transparent',
          moodLine: '💀 厄运降临，小心意外变故！'
        }
      : isSanShock
        ? {
            stroke: '#c084fc',
            text: 'text-purple-100',
            card: 'border-purple-400 bg-[var(--bg-panel)]/96 shadow-[0_0_48px_rgba(168,85,247,0.48)] dice-stage-shake',
            badge: 'bg-purple-500/20 text-purple-300 border-purple-400/60',
            accentLine: 'from-transparent via-purple-400/90 to-transparent',
            moodLine: '👁️ 寒意浸透脊背，理智剧烈震颤！'
          }
        : isSuccess
          ? {
              stroke: '#4ade80',
              text: 'text-emerald-100',
              card: 'border-[var(--success)]/80 bg-[var(--bg-panel)]/96 shadow-[0_14px_38px_rgba(16,185,129,0.22)]',
              badge: 'bg-[var(--success)]/20 text-[var(--success)] border-[var(--success)]/50',
              accentLine: 'from-transparent via-emerald-400/80 to-transparent',
              moodLine: '🎯 漂亮！稳稳拿下这一步'
            }
          : landed
            ? {
                stroke: '#94a3b8',
                text: 'text-slate-100',
                card: 'border-[var(--border-strong)] bg-[var(--bg-panel)]/96 shadow-2xl',
                badge: 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border)]',
                accentLine: 'from-transparent via-slate-400/50 to-transparent',
                moodLine: isD20 ? '💨 差之毫厘，换个思路试试看' : '💨 差了一点，下方可看能否烧幸运翻盘'
              }
            : {
                stroke: '#e2ab53',
                text: 'text-amber-100',
                card: 'border-[var(--accent)]/75 bg-[var(--bg-panel)]/96 shadow-[0_16px_42px_rgba(0,0,0,0.52)]',
                badge: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/50',
                accentLine: 'from-transparent via-amber-400/70 to-transparent',
                moodLine: '🎲 3D 多面体骰正在木桌上翻滚...'
              };

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-start justify-center pt-16 px-4">
      {isSanShock && <div aria-hidden="true" className="fixed inset-0 pointer-events-none dice-san-vignette" />}
      {isCrit && <div aria-hidden="true" className="fixed inset-0 pointer-events-none dice-crit-glow" />}
      {isFumble && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at 50% 20%, rgba(220, 38, 38, 0.22), transparent 58%)'
          }}
        />
      )}

      <div
        role="status"
        aria-live="polite"
        onClick={skip}
        className={`pointer-events-auto relative overflow-hidden w-full max-w-md rounded-2xl border-2 px-4 py-3.5 backdrop-blur-md transition-all cursor-pointer select-none ${palette.card} ${landed && (stage.band === 'narrow_win' || stage.band === 'narrow_loss') ? 'dice-breath' : ''}`}
        title="点击跳过动画"
      >
        {/* Top gilded specular edge hairline */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-r ${palette.accentLine}`}
        />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismissDiceStage();
          }}
          aria-label="收起掷骰动效"
          className="absolute right-2.5 top-2.5 z-10 p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleDiceFast();
          }}
          className="absolute left-2.5 top-2.5 z-10 px-1.5 py-0.5 rounded text-[10px] border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)]"
        >
          {diceFastMotion ? '快' : '常速'}
        </button>

        <div className="flex items-center gap-3 pt-3">
          <div className="flex items-center gap-1 shrink-0">
            {shown.slice(0, 2).map((roll) => (
              <Polyhedral3DDieStage
                key={roll.id}
                rollId={roll.id}
                isD20={roll.dieLabel.toLowerCase().includes('20') || roll.maxFace === 20}
                value={faceValue(roll, step, landed)}
                dieLabel={roll.dieLabel}
                landed={landed}
                outcome={roll.outcome}
                compact={shown.length > 1}
                reducedMotion={reducedMotion}
                textClass={palette.text}
                ringAccent={palette.stroke}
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
                {landed ? stage.formula : '多面体落定中…'}
              </span>
            </div>
            {landed && stage.faces?.tens && stage.faces.tens.length > 1 && (
              <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                {stage.faces.tens.map((tens, i) => {
                  const kept = tens === stage.faces?.chosenTens;
                  return (
                    <span
                      key={`${tens}-${i}`}
                      className={kept ? 'text-[var(--accent)] font-semibold' : 'line-through opacity-50'}
                    >
                      十位 {tens}
                    </span>
                  );
                })}
                <span>个位 {stage.faces.units}</span>
              </div>
            )}
            {landed && stage.faces?.d20s && stage.faces.d20s.length > 1 && (
              <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                {stage.faces.d20s.map((face, i) => {
                  const kept = face === stage.faces?.kept;
                  return (
                    <span
                      key={`${face}-${i}`}
                      className={kept ? 'text-[var(--accent)] font-semibold' : 'line-through opacity-50'}
                    >
                      d20 {face}
                    </span>
                  );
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
