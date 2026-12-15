import { useState } from 'react';
import { Swords } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export default function CombatTrackerPanel() {
  const { campaignState, seatSession, isStreaming, sendTurn, updateInitiative } = useAppStore();
  const [showAddEnemy, setShowAddEnemy] = useState(false);
  const [enemyName, setEnemyName] = useState('');
  const [enemyScore, setEnemyScore] = useState('15');
  if (!campaignState) return null;
  const { campaign, projectedState } = campaignState;
  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';
  const allActors = Object.values(projectedState.investigators);
  const investigators = allActors.filter((i) => !i.isEnemy);
  const enemies = allActors.filter((i) => Boolean(i.isEnemy));
  const initiative = projectedState.initiative;
  const handleStartInitiative = () => {
    const activeUnits = [...investigators, ...enemies.filter((e) => e.hp > 0)];
    if (isDnd) {
      void sendTurn({ directCommand: {
        actionType: 'SET_INITIATIVE', seatRole: 'gm',
        payload: { rollForInvestigatorIds: activeUnits.map(actor => actor.id) }
      } });
      return;
    }
    const entries = activeUnits.map(actor => ({
      actorId: actor.id, name: actor.name, isNpc: Boolean(actor.isEnemy),
      score: actor.attributes?.敏捷 ?? actor.attributes?.DEX ?? 50
    })).sort((a, b) => b.score - a.score);
    void updateInitiative({ active: true, round: 1, turnIndex: 0, entries });
  };

  const handleNextInitiativeTurn = () => {
    if (!initiative || initiative.entries.length === 0) return;
    const nextIdx = initiative.turnIndex + 1;
    const wrapped = nextIdx >= initiative.entries.length;
    void updateInitiative({
      active: true,
      round: wrapped ? initiative.round + 1 : initiative.round,
      turnIndex: wrapped ? 0 : nextIdx,
      entries: initiative.entries
    });
  };

  const handleAddCombatant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!initiative || !enemyName.trim()) return;
    const score = Number(enemyScore) || 10;
    const currentActorId = initiative.entries[initiative.turnIndex]?.actorId;
    const nextEntries = [
      ...initiative.entries,
      { actorId: `npc_${Date.now()}`, name: enemyName.trim(), score, isNpc: true }
    ].sort((a, b) => b.score - a.score);
    const nextTurnIdx = currentActorId
      ? Math.max(0, nextEntries.findIndex((entry) => entry.actorId === currentActorId))
      : 0;
    void updateInitiative({
      active: true,
      round: initiative.round,
      turnIndex: nextTurnIdx,
      entries: nextEntries
    });
    setEnemyName('');
    setEnemyScore('15');
    setShowAddEnemy(false);
  };

  return (
    <div className="space-y-2 pt-2 border-t border-[var(--border)]">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Swords className="w-3.5 h-3.5 text-[var(--accent)]" />
          战斗先攻追踪 {initiative?.active ? `(第 ${initiative.round} 轮)` : ''}
        </span>
        {!seatSession && !initiative?.active && (
          <button
            type="button"
            disabled={isStreaming || investigators.length === 0}
            onClick={handleStartInitiative}
            className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer disabled:opacity-40"
          >
            + 开启先攻
          </button>
        )}
      </div>

      {initiative?.active ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-2.5 space-y-2 text-xs">
          <div className="space-y-1">
            {initiative.entries.map((entry, idx) => {
              const isCurrent = idx === initiative.turnIndex;
              return (
                <div
                  key={`${entry.actorId}-${idx}`}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-md border ${
                    isCurrent
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-main)] font-semibold'
                      : 'border-transparent text-[var(--text-muted)]'
                  }`}
                >
                  <span className="truncate flex items-center gap-1">
                    {isCurrent && <span className="text-[var(--accent)]">▶</span>}
                    {entry.name}
                    {entry.isNpc && (
                      <span className="text-[10px] px-1 rounded bg-[var(--warning)]/20 text-[var(--warning)]">
                        NPC
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[11px]">{entry.score}</span>
                    {!seatSession && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextEntries = initiative.entries.filter((_, i) => i !== idx);
                          void updateInitiative({
                            active: nextEntries.length > 0,
                            round: initiative.round,
                            turnIndex: Math.min(initiative.turnIndex, Math.max(0, nextEntries.length - 1)),
                            entries: nextEntries
                          });
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!seatSession && (
            <>
              {showAddEnemy && (
                <form onSubmit={handleAddCombatant} className="flex gap-1 pt-1 border-t border-[var(--border)]">
                  <input
                    type="text"
                    placeholder="敌人名"
                    value={enemyName}
                    onChange={(e) => setEnemyName(e.target.value)}
                    className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
                  />
                  <input
                    type="number"
                    value={enemyScore}
                    onChange={(e) => setEnemyScore(e.target.value)}
                    className="w-14 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-1 text-[11px] font-mono"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer"
                  >
                    加入
                  </button>
                </form>
              )}
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[var(--border)] text-[11px]">
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={handleNextInitiativeTurn}
                  className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40"
                >
                  下一顺位
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddEnemy((v) => !v)}
                  className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-panel)] cursor-pointer"
                >
                  + 敌人
                </button>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => updateInitiative({ active: false, round: 1, turnIndex: 0, entries: [] })}
                  className="px-2 py-1 rounded border border-[var(--danger)]/40 text-[var(--danger)] cursor-pointer disabled:opacity-40"
                >
                  结束
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[var(--border)] p-2.5 text-xs text-[var(--text-muted)]">
          未进入战斗轮次；房主可点上方「+ 开启先攻」按敏捷/d20 自动排序。
        </div>
      )}
    </div>
  );
}
