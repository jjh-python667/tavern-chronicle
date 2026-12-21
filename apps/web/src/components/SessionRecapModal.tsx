import { useEffect, useMemo, useState } from 'react';
import { buildSessionRecap } from '@tavern/core/browser';
import { Award, Download, Sparkles, Trophy, X } from 'lucide-react';
import { AvatarBadge } from './AvatarBadge';
import { renderHighlightPoster, saveHighlightPoster } from './highlightPoster';
import { useAppStore } from '../store/useAppStore';

export function SessionRecapModal({ onClose }: { onClose: () => void }) {
  const { campaignState, exportSessionLog } = useAppStore();
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const recap = useMemo(() => {
    if (!campaignState) return null;
    const allVisibleEvents = campaignState.timeline.flatMap((t) => t.events);
    return buildSessionRecap(allVisibleEvents, campaignState.projectedState);
  }, [campaignState]);

  if (!campaignState || !recap) return null;

  const successRate =
    recap.totals.checks > 0 ? Math.round((recap.totals.successes / recap.totals.checks) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-recap-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-5 h-5 shrink-0" style={{ color: 'var(--warning)' }} />
            <div className="min-w-0">
              <h2 id="session-recap-title" className="text-base font-bold truncate">
                本场高光与桌游称号 · {campaignState.campaign.name}
              </h2>
              <div className="text-[11px] text-[var(--text-muted)]">
                分支：{campaignState.activeBranch.name} · 共推进 {recap.round} 回合
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭高光战报"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {/* Totals Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: '规则检定', val: `${recap.totals.checks} 次`, sub: `成功率 ${successRate}%` },
              { label: '大成功 / 大失败', val: `${recap.totals.criticals} / ${recap.totals.fumbles}`, sub: '戏剧时刻' },
              { label: '累计伤害 / 治疗', val: `${recap.totals.damageDealt} / ${recap.totals.healingDone}`, sub: '攻防贡献' },
              { label: '公开线索 / 掉SAN', val: `${recap.totals.cluesFound} / ${recap.totals.sanLost}`, sub: '探索与代价' }
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 text-center space-y-0.5"
              >
                <div className="text-[10px] text-[var(--text-muted)]">{card.label}</div>
                <div className="text-base font-mono font-bold text-[var(--accent)]">{card.val}</div>
                <div className="text-[10px] text-[var(--text-muted)]">{card.sub}</div>
              </div>
            ))}
          </div>

          {/* Tabletop Awards */}
          <div className="space-y-2">
            <div className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" style={{ color: 'var(--warning)' }} />
              本场荣誉称号
            </div>
            {recap.awards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[var(--text-muted)]">
                本场刚刚开局。检定、救援、破案或烧运之后，这里会颁发天选之子、厄运磁铁、最佳搭档这些不重复的称号。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recap.awards.map((award) => (
                  <div
                    key={award.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[var(--text-main)]">
                        {award.badge} {award.title}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-panel)] border border-[var(--border)] text-[11px] font-semibold">
                        <AvatarBadge name={award.actorName} size="xs" />
                        {award.actorName}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[var(--accent)]">{award.metric}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{award.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dramatic Highlights */}
          {recap.highlights.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                跑团名场面回放 ({recap.highlights.length})
              </div>
              <div className="space-y-1.5">
                {recap.highlights.map((hl) => (
                  <div
                    key={hl.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 space-y-0.5"
                  >
                    <div className="font-semibold text-[var(--text-main)]">{hl.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{hl.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Per-Actor Scoreboard */}
          {recap.actors.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-main)]">全队数据统计</div>
              <div className="rounded-xl border border-[var(--border)] overflow-hidden">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2">角色</th>
                      <th className="px-2 py-2 font-mono">检定(成/总)</th>
                      <th className="px-2 py-2 font-mono">大成/大败</th>
                      <th className="px-2 py-2 font-mono">伤害/治疗</th>
                      <th className="px-2 py-2 font-mono">SAN损/烧运</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {recap.actors.map((a) => (
                      <tr key={a.actorId} className="bg-[var(--bg-panel)]">
                        <td className="px-3 py-2 font-medium">
                          <span className="inline-flex items-center gap-1.5">
                            <AvatarBadge name={a.name} size="xs" />
                            <span>{a.name}</span>
                          </span>
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.successes}/{a.checks}
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.criticals}/{a.fumbles}
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.damageDealt}/{a.healingDone}
                        </td>
                        <td className="px-2 py-2 font-mono">
                          {a.sanLost}/{a.luckBurned}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {posterUrl ? (
          <div className="px-5 pt-3">
            <img src={posterUrl} alt="高光海报预览" className="max-h-64 w-full rounded-lg border border-[var(--border)] object-contain" />
          </div>
        ) : null}
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg-elevated)]/60 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-[11px] text-[var(--text-muted)]">
            导出 HTML 战报会自动内嵌本场称号与全部可见时间线，方便发群留念
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="preview-poster"
              onClick={() => {
                void renderHighlightPoster({
                  name: campaignState.campaign.name,
                  ruleset: campaignState.campaign.rulesetPackId,
                  recap
                }).then((canvas) => setPosterUrl(canvas.toDataURL('image/png')));
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 font-semibold text-[var(--text-main)]"
            >
              预览高光海报
            </button>
            <button
              type="button"
              data-testid="save-poster"
              onClick={() => void saveHighlightPoster({
                name: campaignState.campaign.name,
                ruleset: campaignState.campaign.rulesetPackId,
                recap
              })}
              className="inline-flex min-h-11 items-center gap-1.5 px-3 rounded-lg border border-[var(--border)] text-[var(--text-main)] font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              保存高光海报 (PNG)
            </button>
            <button
              type="button"
              onClick={() => void exportSessionLog('html')}
              className="inline-flex min-h-11 items-center gap-1.5 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              导出精美 HTML 纪念战报
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
