import { useEffect, useState } from 'react';
import { Dices, Flame, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function DiceStageOverlay() {
  const { activeDiceStage, dismissDiceStage } = useAppStore();
  const [displayNum, setDisplayNum] = useState<number>(0);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!activeDiceStage) return;
    setLanded(false);
    const maxFace = Math.max(4, activeDiceStage.maxFace || 100);
    let ticks = 0;
    const maxTicks = 10;
    const spinTimer = window.setInterval(() => {
      ticks += 1;
      if (ticks >= maxTicks) {
        window.clearInterval(spinTimer);
        setDisplayNum(activeDiceStage.value);
        setLanded(true);
      } else {
        setDisplayNum(Math.floor(Math.random() * maxFace) + 1);
      }
    }, 48);

    const dismissTimer = window.setTimeout(() => {
      dismissDiceStage();
    }, 2600);

    return () => {
      window.clearInterval(spinTimer);
      window.clearTimeout(dismissTimer);
    };
  }, [activeDiceStage, dismissDiceStage]);

  if (!activeDiceStage) return null;

  const isCrit = landed && activeDiceStage.outcome === 'critical';
  const isFumble = landed && activeDiceStage.outcome === 'fumble';
  const isSanShock = landed && activeDiceStage.outcome === 'san_shock';
  const isSuccess = landed && activeDiceStage.outcome === 'success';

  const cardTone = isCrit
    ? 'border-amber-400 bg-[var(--bg-panel)] shadow-[0_0_40px_rgba(245,158,11,0.38)]'
    : isFumble
      ? 'border-[var(--danger)] bg-[var(--bg-panel)] shadow-[0_0_36px_rgba(239,68,68,0.35)] dice-stage-shake'
      : isSanShock
        ? 'border-purple-400 bg-[var(--bg-panel)] shadow-[0_0_40px_rgba(168,85,247,0.42)] dice-stage-shake'
        : isSuccess
          ? 'border-[var(--success)]/70 bg-[var(--bg-panel)] shadow-2xl'
          : 'border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl';

  const badgeTone = isCrit
    ? 'bg-amber-400/20 text-amber-300 border-amber-400/60'
    : isFumble
      ? 'bg-[var(--danger)]/20 text-[var(--danger)] border-[var(--danger)]/60'
      : isSanShock
        ? 'bg-purple-500/20 text-purple-300 border-purple-400/60'
        : isSuccess
          ? 'bg-[var(--success)]/20 text-[var(--success)] border-[var(--success)]/50'
          : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border)]';

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-start justify-center pt-16 px-4">
      {isSanShock && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none dice-san-vignette"
        />
      )}
      {isCrit && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none dice-crit-glow"
        />
      )}

      <div
        role="status"
        aria-live="polite"
        onClick={dismissDiceStage}
        className={`pointer-events-auto relative w-full max-w-sm rounded-2xl border-2 px-4 py-3.5 transition-all cursor-pointer select-none ${cardTone}`}
        title="点击立即收起掷骰动画"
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

        <div className="flex items-center gap-3.5">
          {/* Animated Die Face */}
          <div
            className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 transition-transform ${
              !landed ? 'scale-95 rotate-3 border-[var(--accent)]/60 bg-[var(--bg-elevated)]' : 'scale-100 rotate-0'
            } ${
              isCrit
                ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                : isFumble
                  ? 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]'
                  : isSanShock
                    ? 'border-purple-400 bg-purple-500/15 text-purple-300'
                    : isSuccess
                      ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--success)]'
                      : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
          >
            <span className="text-[9px] font-mono uppercase tracking-wider opacity-80">
              {activeDiceStage.dieLabel}
            </span>
            <span className="text-2xl font-mono font-extrabold tabular-nums leading-none mt-0.5">
              {displayNum}
            </span>
          </div>

          {/* Roll Context & Outcome */}
          <div className="min-w-0 flex-1 space-y-1 pr-4">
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
                {activeDiceStage.actorName} · {activeDiceStage.title}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${badgeTone}`}>
                {landed ? activeDiceStage.badgeText : '骰子滚动中...'}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                {activeDiceStage.formula}
              </span>
            </div>

            {activeDiceStage.subtitle && (
              <div className="text-[10px] text-[var(--text-muted)] truncate">{activeDiceStage.subtitle}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
