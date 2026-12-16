import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FLAGSHIP_THEATER_CATALOG,
  SCENARIO_CATEGORY_MAP,
  type FlagshipDifficultyMode,
  type FlagshipTheaterId
} from '@tavern/core/browser';
import { Play, Sparkles, X } from 'lucide-react';
import { ScenarioRadarChart, categoryAccentCssVar, categoryBadgeStyle } from '../ScenarioRadarChart';

export interface FlagshipTheaterHubModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchTheater: (id: FlagshipTheaterId, difficulty: FlagshipDifficultyMode) => void;
}

export function FlagshipTheaterHubModal({
  open,
  onClose,
  onLaunchTheater
}: FlagshipTheaterHubModalProps) {
  const [difficultyByTheater, setDifficultyByTheater] = useState<
    Record<FlagshipTheaterId, FlagshipDifficultyMode>
  >({
    module_thirteenth_lot: 'standard',
    module_platform_four: 'standard'
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const modal = (
    <div
      className="desk-overlay fixed inset-0 z-[65] flex items-center justify-center bg-black/78 p-2 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI 专属交互旗舰剧场"
        onClick={(e) => e.stopPropagation()}
        className="chronicle-beat-in flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-gradient-to-r from-[var(--accent-soft)] via-[var(--bg-panel)] to-[var(--bg-elevated)] px-4 py-3 sm:px-5">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI-Native 旗舰剧场 · 独立确定性状态机 + 专属交互舞台</span>
            </div>
            <h2 className="font-chronicle text-base font-bold text-[var(--text-main)] sm:text-lg">
              选择一部 AI 专属交互旗舰剧本
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 AI 旗舰剧场"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-main)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {FLAGSHIP_THEATER_CATALOG.map((item) => {
              const cat = SCENARIO_CATEGORY_MAP[item.categoryId];
              const diff = difficultyByTheater[item.id];
              const stars = '★'.repeat(item.starRating) + '☆'.repeat(5 - item.starRating);
              return (
                <article
                  key={item.id}
                  data-flagship-hub-card={item.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 shadow-lg"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold"
                        style={categoryBadgeStyle(item.categoryId)}
                      >
                        {cat.badge} {cat.label}
                      </span>
                      <span className="rounded-full border border-rose-400/50 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400">
                        {item.kpBadgeLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-chronicle text-base font-bold text-[var(--text-main)]">
                        《{item.title}》
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <span>{item.subtitle}</span>
                        <span className="font-mono text-[var(--warning)]">{stars}</span>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">{item.pitch}</p>

                    {/* Compact 6-Axis Radar Preview */}
                    <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] p-2.5">
                      <ScenarioRadarChart
                        scores={item.radar}
                        accentColor={categoryAccentCssVar(item.categoryId)}
                        variant="compact"
                        title={`《${item.title}》六维难度雷达`}
                        className="!w-[144px] !h-[144px] shrink-0"
                      />
                      <ul className="min-w-0 flex-1 space-y-1 text-[10.5px] text-[var(--text-muted)]">
                        {item.signatureMechanics.map((m, i) => (
                          <li key={i} className="leading-snug">
                            <span className="font-bold text-[var(--accent)]">✦</span> {m}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 px-2.5 py-1.5 text-[10.5px] leading-relaxed text-[var(--text-muted)]">
                      <strong className="text-[var(--text-main)]">AI 专属说明：</strong>
                      {item.kpReason}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <select
                      aria-label={`${item.title}难度选择`}
                      value={diff}
                      onChange={(e) =>
                        setDifficultyByTheater((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as FlagshipDifficultyMode
                        }))
                      }
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
                    >
                      <option value="guided">引导模式</option>
                      <option value="standard">标准博弈</option>
                      <option value="hardcore">深渊硬核</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => onLaunchTheater(item.id, diff)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)] shadow-sm hover:brightness-105 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>进入旗舰剧场</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
