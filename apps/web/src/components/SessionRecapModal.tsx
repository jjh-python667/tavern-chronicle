import { useEffect, useMemo } from 'react';
import { buildSessionRecap, type SessionRecap } from '@tavern/core/browser';
import { Award, Download, Sparkles, Trophy, X } from 'lucide-react';
import { AvatarBadge } from './AvatarBadge';
import { useAppStore } from '../store/useAppStore';

function rulesetBadge(id: string) {
  if (id.includes('dnd')) return 'D&D 5e';
  if (id.includes('coc')) return 'CoC 7e';
  return '自由规则';
}

export function saveHighlightPoster(input: { name: string; ruleset: string; recap: SessionRecap }) {
  const width = 1080;
  const awards = input.recap.awards.slice(0, 8);
  const highlights = input.recap.highlights.slice(0, 5);
  const height = 520 + awards.length * 88 + Math.max(highlights.length, 1) * 110;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#0b1c2c';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#c4a574';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 52px serif';
  ctx.fillText(input.name.slice(0, 16), 80, 130);
  ctx.fillStyle = '#c4a574';
  ctx.font = '28px sans-serif';
  ctx.fillText(rulesetBadge(input.ruleset), 80, 180);
  const totals = input.recap.totals;
  ctx.fillStyle = '#d5deea';
  ctx.font = '24px sans-serif';
  ctx.fillText(`检定 ${totals.checks} 次 · 大成功 ${totals.criticals} · 大失败 ${totals.fumbles} · 线索 ${totals.cluesFound}`, 80, 240);
  let y = 310;
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 34px serif';
  ctx.fillText('授勋', 80, y);
  y += 50;
  for (const award of awards) {
    ctx.font = '28px sans-serif';
    ctx.fillStyle = '#f3e6c8';
    ctx.fillText(`${award.badge} ${award.title} · ${award.actorName}`.slice(0, 34), 80, y);
    y += 36;
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '22px sans-serif';
    ctx.fillText(award.metric.slice(0, 40), 104, y);
    y += 46;
  }
  ctx.fillStyle = '#f3e6c8';
  ctx.font = 'bold 34px serif';
  ctx.fillText('高光', 80, y);
  y += 50;
  const beats = highlights.length > 0 ? highlights : [{ title: '这一局还没掷出高光', detail: '下次把关键检定和线索留在桌上。' }];
  for (const beat of beats) {
    ctx.font = '26px sans-serif';
    ctx.fillStyle = '#f3e6c8';
    ctx.fillText(beat.title.slice(0, 34), 80, y);
    y += 34;
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '22px sans-serif';
    ctx.fillText(beat.detail.slice(0, 42), 104, y);
    y += 58;
  }
  canvas.toBlob((blob) => {
    if (!blob || blob.size < 32) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${input.name}-高光海报.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

export function SessionRecapModal({ onClose }: { onClose: () => void }) {
  const { campaignState, exportSessionLog } = useAppStore();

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
                本场刚刚开局，完成几次技能检定、战斗或治疗后，这里会自动颁发「全场骰神」「非酋喜剧人」「战地天使」等专属称号！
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

        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg-elevated)]/60 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-[11px] text-[var(--text-muted)]">
            导出 HTML 战报会自动内嵌本场称号与全部可见时间线，方便发群留念
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="save-poster"
              onClick={() => saveHighlightPoster({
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
