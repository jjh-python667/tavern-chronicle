import { useState } from 'react';
import { Activity, Dices, GitBranch, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function RightInspector() {
  const { campaignState, viewMode, seatSession, onlineMembers, isStreaming, sendTurn, switchBranch } = useAppStore();
  const [difficulty, setDifficulty] = useState<'regular' | 'hard' | 'extreme'>('regular');
  const [bonusPenalty, setBonusPenalty] = useState<'none' | 'b1' | 'p1'>('none');
  const [selectedInvId, setSelectedInvId] = useState<string>('');

  if (!campaignState || viewMode === 'tavern') return null;

  const { projectedState, branches, activeBranch, lastTelemetry, seats } = campaignState;
  const investigators = Object.values(projectedState.investigators);
  const defaultInvId = seatSession?.seat.actorId ?? investigators[0]?.id ?? '';
  const inv =
    investigators.find((i) => i.id === selectedInvId) ??
    investigators.find((i) => i.id === defaultInvId) ??
    investigators[0];
  const viewingOtherSeat = Boolean(seatSession?.seat.actorId && inv && inv.id !== seatSession.seat.actorId);

  const diffSuffix = difficulty === 'hard' ? ' 困难' : difficulty === 'extreme' ? ' 极难' : '';
  const bpSuffix = bonusPenalty === 'b1' ? ' b1' : bonusPenalty === 'p1' ? ' p1' : '';

  return (
    <aside className="w-72 xl:w-80 shrink-0 border-l border-[var(--border)] bg-[var(--bg-panel)] overflow-y-auto p-3.5 space-y-4">
      {/* Online Members Pill Bar */}
      {(onlineMembers.length > 0 || seats.length > 1) && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
            同桌在线成员 ({onlineMembers.length})
          </div>
          {onlineMembers.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {onlineMembers.map((m, idx) => (
                <span
                  key={`${m.seatId}-${idx}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${
                    m.audience === 'gm'
                      ? 'border-[var(--warning)]/50 bg-[var(--warning)]/10 text-[var(--warning)]'
                      : 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {m.playerName}
                  {m.audience === 'gm' ? ' (GM)' : ''}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-[var(--text-muted)]">暂无远程连接（可在顶部“联机房间”分享邀请码）</div>
          )}
        </div>
      )}

      {/* Investigator Live Event Projection */}
      {inv && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[var(--accent)]" />
              调查员面板 (Event 实时投影)
            </span>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">回合 {projectedState.round}</span>
          </div>

          {investigators.length > 1 && (
            <div className="flex flex-wrap gap-1">
              {investigators.map((item) => {
                const active = item.id === inv.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedInvId(item.id)}
                    className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm">{inv.name}</span>
              <span className="text-[var(--text-muted)]">{inv.occupation}</span>
            </div>

            {[
              { label: 'HP 生命', val: inv.hp, max: inv.maxHp, color: 'var(--success)' },
              { label: 'SAN 理智', val: inv.san, max: inv.maxSan, color: 'var(--warning)' },
              { label: 'MP 魔法', val: inv.mp, max: inv.maxMp, color: 'var(--info)' }
            ].map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">{bar.label}</span>
                  <span className="font-mono font-semibold">
                    {bar.val} / {bar.max}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-input)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(0, Math.min(100, (bar.val / Math.max(1, bar.max)) * 100))}%`,
                      backgroundColor: bar.color
                    }}
                  />
                </div>
              </div>
            ))}

            <div className="flex justify-between pt-1 border-t border-[var(--border)] text-[11px]">
              <span className="text-[var(--text-muted)]">幸运值</span>
              <span className="font-mono font-semibold">{inv.luck}</span>
            </div>

            {inv.conditions.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {inv.conditions.map((c) => (
                  <span key={c} className="px-2 py-0.5 rounded bg-[var(--danger)]/20 text-[var(--danger)] text-[11px]">
                    {c}
                  </span>
                ))}
              </div>
            )}

            {inv.inventory.length > 0 && (
              <div className="pt-1 border-t border-[var(--border)] space-y-1">
                <div className="text-[11px] text-[var(--text-muted)]">随身物品</div>
                <div className="flex flex-wrap gap-1">
                  {inv.inventory.map((it) => (
                    <span key={it} className="px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[11px]">
                      {it}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Clickable Skills Grid */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
              <span className="font-semibold text-[var(--text-muted)]">一键技能检定</span>
              <div className="flex items-center gap-1">
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'regular' | 'hard' | 'extreme')}
                  className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
                >
                  <option value="regular">常规</option>
                  <option value="hard">困难 (1/2)</option>
                  <option value="extreme">极难 (1/5)</option>
                </select>
                <select
                  value={bonusPenalty}
                  onChange={(e) => setBonusPenalty(e.target.value as 'none' | 'b1' | 'p1')}
                  className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
                >
                  <option value="none">平骰</option>
                  <option value="b1">+1 奖励</option>
                  <option value="p1">-1 惩罚</option>
                </select>
              </div>
            </div>
            {viewingOtherSeat && (
              <div className="text-[11px] text-[var(--warning)]">
                当前正在查看队友属性，点击检定仍将使用你的席位角色。
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(inv.skills).map(([skill, val]) => (
                <button
                  key={skill}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => sendTurn({ input: `/rc ${skill}${diffSuffix}${bpSuffix}` })}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer disabled:opacity-40"
                >
                  <span className="truncate">{skill}</span>
                  <span className="font-mono text-[var(--accent)] font-semibold">{val}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Dice Tray */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
          <Dices className="w-3.5 h-3.5 text-[var(--accent)]" />
          快捷骰盘
        </div>
        <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
          {['1d100', '1d20', '1d6', '1d4'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={isStreaming}
              onClick={() => sendTurn({ input: `/r ${d}` })}
              className="py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer disabled:opacity-40"
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Established Facts */}
      {projectedState.facts.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            已确认正史 ({projectedState.facts.length})
          </div>
          <ul className="space-y-1 text-xs">
            {projectedState.facts.map((f, idx) => (
              <li key={idx} className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2.5 py-1.5">
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Branch Tree Switcher */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
          <GitBranch className="w-3.5 h-3.5 text-[var(--accent)]" />
          时间线分支 ({branches.length})
        </div>
        <div className="space-y-1.5">
          {branches.map((br) => {
            const active = br.id === activeBranch.id;
            return (
              <button
                key={br.id}
                type="button"
                onClick={() => switchBranch(br.id)}
                className={`w-full text-left rounded-lg border px-2.5 py-2 text-xs flex items-center justify-between cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span className="truncate font-medium">{br.name}</span>
                {active && <span className="text-[10px] text-[var(--accent)] font-semibold shrink-0">当前</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* GM Debug Telemetry Inspector */}
      {viewMode === 'gm_debug' && (
        <div className="space-y-2 pt-2 border-t border-[var(--border)]">
          <div className="text-xs font-semibold text-[var(--warning)] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            上下文与战争迷雾遥测
          </div>
          {lastTelemetry ? (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--bg-elevated)] p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">受众视图</span>
                <span className="font-mono font-semibold">{lastTelemetry.audience}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">总 Prompt Token</span>
                <span className="font-mono">
                  {lastTelemetry.totalPromptTokens} / {lastTelemetry.tokenLimit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">已拦截秘密条数</span>
                <span className="font-mono text-[var(--success)] font-semibold">
                  {lastTelemetry.excludedSecretCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">隔离跨分支版本</span>
                <span className="font-mono">{lastTelemetry.excludedCrossBranchCount}</span>
              </div>
              <div className="pt-1 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)]">
                命中世界书：{lastTelemetry.includedLoreTitles.join('、') || '无'}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--border)] p-2.5 text-xs text-[var(--text-muted)]">
              发送一轮对话或检定后，这里会实时显示公开旁白模型的受众隔离与 Token 预算报告。
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
