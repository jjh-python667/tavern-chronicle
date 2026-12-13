import { useState } from 'react';
import { Activity, Dices, Edit3, GitBranch, Minus, Plus, ShieldCheck, Sparkles, Swords, Users, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export type RightInspectorTab = 'sheet' | 'dice' | 'branches';

export function RightInspector({
  isDrawer = false,
  onCloseDrawer,
  onOpenCharacterSheet,
  activeTab: currentTab,
  onTabChange: setTab
}: {
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
  onOpenCharacterSheet?: (actorId: string) => void;
  activeTab: RightInspectorTab;
  onTabChange: (tab: RightInspectorTab) => void;
}) {
  const {
    campaignState,
    viewMode,
    seatSession,
    onlineMembers,
    isStreaming,
    sendTurn,
    switchBranch,
    updateInvestigator,
    updateInitiative
  } = useAppStore();

  const [difficulty, setDifficulty] = useState<'regular' | 'hard' | 'extreme'>('regular');
  const [bonusPenalty, setBonusPenalty] = useState<'none' | 'b1' | 'p1'>('none');
  const [selectedInvId, setSelectedInvId] = useState<string>('');
  const [newItemText, setNewItemText] = useState('');
  const [showAddEnemy, setShowAddEnemy] = useState(false);
  const [enemyName, setEnemyName] = useState('');
  const [enemyScore, setEnemyScore] = useState('15');

  if (!campaignState) return null;

  const { projectedState, branches, activeBranch, lastTelemetry, seats, campaign } = campaignState;
  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';
  const investigators = Object.values(projectedState.investigators);
  const defaultInvId = seatSession?.seat.actorId ?? investigators[0]?.id ?? '';
  const inv =
    investigators.find((i) => i.id === selectedInvId) ??
    investigators.find((i) => i.id === defaultInvId) ??
    investigators[0];
  const viewingOtherSeat = Boolean(seatSession?.seat.actorId && inv && inv.id !== seatSession.seat.actorId);
  const canEditInv = !isStreaming && (!seatSession || !viewingOtherSeat);

  const diffSuffix = difficulty === 'hard' ? ' 困难' : difficulty === 'extreme' ? ' 极难' : '';
  const bpSuffix = isDnd
    ? bonusPenalty === 'b1'
      ? ' 优势'
      : bonusPenalty === 'p1'
        ? ' 劣势'
        : ''
    : bonusPenalty === 'b1'
      ? ' b1'
      : bonusPenalty === 'p1'
        ? ' p1'
        : '';

  const adjustStat = (stat: 'hp' | 'san' | 'mp' | 'luck', delta: number) => {
    if (!inv || !canEditInv) return;
    const limits: Record<typeof stat, number> = {
      hp: inv.maxHp,
      san: inv.maxSan,
      mp: inv.maxMp,
      luck: 99
    };
    const next = Math.max(0, Math.min(limits[stat], inv[stat] + delta));
    void updateInvestigator(inv.id, { [stat]: next });
  };

  const initiative = projectedState.initiative;

  const handleStartInitiative = () => {
    const entries = investigators
      .map((item) => {
        const dex = item.attributes?.敏捷 ?? item.attributes?.DEX ?? (isDnd ? 10 : 50);
        const score = isDnd
          ? Math.floor(Math.random() * 20) + 1 + Math.floor((dex - 10) / 2)
          : dex;
        return { actorId: item.id, name: item.name, score, isNpc: false };
      })
      .sort((a, b) => b.score - a.score);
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
    <aside
      className={
        isDrawer
          ? 'flex flex-col w-80 max-w-[88vw] h-full shrink-0 border-l border-[var(--border)] bg-[var(--bg-panel)] min-h-0 shadow-2xl'
          : 'flex flex-col w-72 shrink-0 border-l border-[var(--border)] bg-[var(--bg-panel)] min-h-0'
      }
    >
      {/* Drawer Header */}
      {isDrawer && onCloseDrawer && (
        <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <span className="text-xs font-semibold text-[var(--accent)]">跑团桌面工具箱</span>
          <button
            type="button"
            onClick={onCloseDrawer}
            className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Compact Online Members Strip */}
      {(onlineMembers.length > 0 || seats.length > 1) && (
        <div className="px-3 py-2 border-b border-[var(--border)] space-y-1 shrink-0">
          <div className="text-[11px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
            <Users className="w-3 h-3 text-[var(--accent)]" />
            同桌在线 ({onlineMembers.length})
          </div>
          {onlineMembers.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {onlineMembers.map((m, idx) => (
                <span
                  key={`${m.seatId}-${idx}`}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] ${
                    m.audience === 'gm'
                      ? 'border-[var(--warning)]/50 bg-[var(--warning)]/10 text-[var(--warning)]'
                      : 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {m.playerName}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-[10px] text-[var(--text-muted)]">暂无远程连接（顶部「联机」分享）</div>
          )}
        </div>
      )}

      {/* Inspector Tabs */}
      <div className="px-2.5 py-2 border-b border-[var(--border)] bg-[var(--bg-elevated)]/40 grid grid-cols-3 gap-1 shrink-0 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('sheet')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
            currentTab === 'sheet'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          角色卡
        </button>
        <button
          type="button"
          onClick={() => setTab('dice')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer inline-flex items-center justify-center gap-1 ${
            currentTab === 'dice'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <span>骰盘先攻</span>
          {initiative?.active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger)] animate-pulse" />}
        </button>
        <button
          type="button"
          onClick={() => setTab('branches')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
            currentTab === 'branches'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          {viewMode === 'gm_debug' ? '分支遥测' : `分支(${branches.length})`}
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3.5">
        {currentTab === 'sheet' && (
          <>
            {inv ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[var(--accent)]" />
                    {isDnd ? '冒险者状态' : '调查员状态'}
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
                          className={`px-2 py-0.5 rounded-md border text-[11px] cursor-pointer ${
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
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{inv.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{inv.occupation}</div>
                    </div>
                    {onOpenCharacterSheet && (
                      <button
                        type="button"
                        onClick={() => onOpenCharacterSheet(inv.id)}
                        className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        title="打开完整人物卡弹窗 / 使用 .st 批量录入"
                      >
                        <Edit3 className="w-3 h-3 text-[var(--accent)]" />
                        <span>详情 / .st</span>
                      </button>
                    )}
                  </div>

                  {(isDnd
                    ? [{ key: 'hp' as const, label: 'HP 生命', val: inv.hp, max: inv.maxHp, color: 'var(--success)' }]
                    : [
                        { key: 'hp' as const, label: 'HP 生命', val: inv.hp, max: inv.maxHp, color: 'var(--success)' },
                        { key: 'san' as const, label: 'SAN 理智', val: inv.san, max: inv.maxSan, color: 'var(--warning)' },
                        { key: 'mp' as const, label: 'MP 魔法', val: inv.mp, max: inv.maxMp, color: 'var(--info)' }
                      ]
                  ).map((bar) => (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-muted)]">{bar.label}</span>
                        <div className="flex items-center gap-1.5">
                          {canEditInv && (
                            <button
                              type="button"
                              onClick={() => adjustStat(bar.key, -1)}
                              className="w-4 h-4 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] inline-flex items-center justify-center cursor-pointer"
                              title="-1"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                          )}
                          <span className="font-mono font-semibold min-w-[44px] text-center">
                            {bar.val} / {bar.max}
                          </span>
                          {canEditInv && (
                            <button
                              type="button"
                              onClick={() => adjustStat(bar.key, 1)}
                              className="w-4 h-4 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] inline-flex items-center justify-center cursor-pointer"
                              title="+1"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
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

                  {isDnd ? (
                    <div className="space-y-2 pt-1 border-t border-[var(--border)] text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">护甲等级 / 等级</span>
                        <span className="font-mono font-semibold text-[var(--accent)]">
                          AC {inv.ac ?? 12} · Lv.{inv.level ?? 1}
                          {inv.tempHp ? ` · +${inv.tempHp} 临时HP` : ''}
                        </span>
                      </div>
                      {inv.attributes && Object.keys(inv.attributes).length > 0 && (
                        <div className="flex flex-wrap gap-1 text-[10px] font-mono text-[var(--text-muted)]">
                          {Object.entries(inv.attributes).map(([k, v]) => {
                            const mod = Math.floor((v - 10) / 2);
                            return (
                              <button
                                key={k}
                                type="button"
                                disabled={!canEditInv || isStreaming}
                                onClick={() =>
                                  void sendTurn({
                                    directCommand: {
                                      actionType: 'SAVING_THROW',
                                      payload: { actorId: inv.id, ability: k, dc: 12 }
                                    }
                                  })
                                }
                                title={`点击进行 ${k} 豁免检定 (DC 12)`}
                                className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border)] hover:border-[var(--accent)] cursor-pointer disabled:opacity-60"
                              >
                                {k}:{v}({mod >= 0 ? `+${mod}` : mod})
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {inv.spellSlots && Object.keys(inv.spellSlots).length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-[var(--border)]/60">
                          <div className="text-[10px] text-[var(--text-muted)]">法术位（点击消耗施法）</div>
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(inv.spellSlots).map(([lv, pool]) => (
                              <button
                                key={lv}
                                type="button"
                                disabled={!canEditInv || isStreaming || pool.current <= 0}
                                onClick={() =>
                                  void sendTurn({
                                    directCommand: {
                                      actionType: 'CAST_SPELL',
                                      payload: { actorId: inv.id, spellName: `${lv}环法术`, slotLevel: Number(lv) }
                                    }
                                  })
                                }
                                className="px-2 py-0.5 rounded border border-[var(--info)]/50 bg-[var(--info)]/10 text-[var(--info)] font-mono text-[10px] cursor-pointer disabled:opacity-40"
                              >
                                {lv}环 {pool.current}/{pool.max}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {canEditInv && (
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border)]/60">
                          <button
                            type="button"
                            disabled={isStreaming}
                            onClick={() =>
                              void sendTurn({
                                directCommand: {
                                  actionType: 'TAKE_REST',
                                  payload: { actorId: inv.id, kind: 'short', hitDiceToSpend: 1 }
                                }
                              })
                            }
                            className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[10px] cursor-pointer"
                          >
                            短休{inv.hitDice ? ` (${inv.hitDice.current}/${inv.hitDice.max})` : ''}
                          </button>
                          <button
                            type="button"
                            disabled={isStreaming}
                            onClick={() =>
                              void sendTurn({
                                directCommand: {
                                  actionType: 'TAKE_REST',
                                  payload: { actorId: inv.id, kind: 'long' }
                                }
                              })
                            }
                            className="px-2 py-0.5 rounded border border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)] text-[10px] cursor-pointer"
                          >
                            长休
                          </button>
                          {inv.hp === 0 && (
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() =>
                                void sendTurn({
                                  directCommand: {
                                    actionType: 'DEATH_SAVE',
                                    payload: { actorId: inv.id }
                                  }
                                })
                              }
                              className="px-2 py-0.5 rounded border border-[var(--danger)]/60 bg-[var(--danger)]/15 text-[var(--danger)] text-[10px] font-semibold cursor-pointer"
                            >
                              死亡豁免 ({inv.deathSaves?.successes ?? 0}成/{inv.deathSaves?.failures ?? 0}败)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5 pt-1 border-t border-[var(--border)] text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">幸运值</span>
                        <div className="flex items-center gap-1.5">
                          {canEditInv && (
                            <button
                              type="button"
                              onClick={() => adjustStat('luck', -1)}
                              className="w-4 h-4 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] inline-flex items-center justify-center cursor-pointer"
                              title="-1"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>
                          )}
                          <span className="font-mono font-semibold min-w-[24px] text-center">{inv.luck}</span>
                          {canEditInv && (
                            <button
                              type="button"
                              onClick={() => adjustStat('luck', 1)}
                              className="w-4 h-4 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] inline-flex items-center justify-center cursor-pointer"
                              title="+1"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      {canEditInv && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <button
                            type="button"
                            disabled={isStreaming || inv.hp >= inv.maxHp}
                            onClick={() =>
                              void sendTurn({
                                directCommand: {
                                  actionType: 'APPLY_HEALING',
                                  payload: { actorId: inv.id, targetActorId: inv.id, mode: 'first_aid' }
                                }
                              })
                            }
                            className="px-2 py-0.5 rounded border border-[var(--success)]/50 bg-[var(--success)]/10 text-[var(--success)] text-[10px] cursor-pointer disabled:opacity-40"
                          >
                            急救 (+1 HP)
                          </button>
                          {(inv.checkedSkills?.length ?? 0) > 0 && (
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() =>
                                void sendTurn({
                                  directCommand: {
                                    actionType: 'GROW_SKILLS',
                                    payload: { actorId: inv.id }
                                  }
                                })
                              }
                              className="px-2 py-0.5 rounded border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-medium cursor-pointer"
                              title={`待成长技能：${inv.checkedSkills?.join('、')}`}
                            >
                              幕间成长 ({inv.checkedSkills?.length})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {inv.conditions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {inv.conditions.map((c) => (
                        <span
                          key={c}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--danger)]/20 text-[var(--danger)] text-[11px]"
                        >
                          {c}
                          {canEditInv && (
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() =>
                                void sendTurn({
                                  directCommand: {
                                    actionType: 'UPDATE_CONDITION',
                                    payload: { actorId: inv.id, op: 'remove', condition: c }
                                  }
                                })
                              }
                              className="hover:brightness-125 cursor-pointer"
                              title="解除该状态"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="pt-1 border-t border-[var(--border)] space-y-1.5">
                    <div className="text-[11px] text-[var(--text-muted)]">随身物品 ({inv.inventory.length})</div>
                    {inv.inventory.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {inv.inventory.map((it, idx) => (
                          <span
                            key={`${it}-${idx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[11px]"
                          >
                            {it}
                            {canEditInv && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateInvestigator(inv.id, {
                                    inventory: inv.inventory.filter((_, i) => i !== idx)
                                  })
                                }
                                className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                                title="移除物品"
                              >
                                ×
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                    {canEditInv && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const item = newItemText.trim();
                          if (!item) return;
                          void updateInvestigator(inv.id, { inventory: [...inv.inventory, item] });
                          setNewItemText('');
                        }}
                        className="flex gap-1 pt-0.5"
                      >
                        <input
                          type="text"
                          placeholder="+ 物品（回车存入）"
                          value={newItemText}
                          onChange={(e) => setNewItemText(e.target.value)}
                          className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px]"
                        />
                        <button
                          type="submit"
                          disabled={!newItemText.trim()}
                          className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer disabled:opacity-40"
                        >
                          +
                        </button>
                      </form>
                    )}
                  </div>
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
                        <option value="regular">{isDnd ? '常规 DC 12' : '常规'}</option>
                        <option value="hard">{isDnd ? '困难 DC 15' : '困难 (1/2)'}</option>
                        <option value="extreme">{isDnd ? '极难 DC 20' : '极难 (1/5)'}</option>
                      </select>
                      <select
                        value={bonusPenalty}
                        onChange={(e) => setBonusPenalty(e.target.value as 'none' | 'b1' | 'p1')}
                        className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
                      >
                        <option value="none">平骰</option>
                        <option value="b1">{isDnd ? '优势' : '+1 奖励'}</option>
                        <option value="p1">{isDnd ? '劣势' : '-1 惩罚'}</option>
                      </select>
                    </div>
                  </div>
                  {viewingOtherSeat && (
                    <div className="text-[11px] text-[var(--warning)]">
                      正在查看队友属性，点击检定仍使用你的席位角色。
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(inv.skills).map(([skill, val]) => (
                      <button
                        key={skill}
                        type="button"
                        disabled={isStreaming}
                        onClick={() => sendTurn({ input: `/rc ${skill}${diffSuffix}${bpSuffix}` })}
                        className="flex items-center justify-between px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-xs cursor-pointer disabled:opacity-40"
                      >
                        <span className="truncate">{skill}</span>
                        <span className="font-mono text-[var(--accent)] font-semibold">
                          {isDnd ? (val >= 0 ? `+${val}` : val) : val}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
                当前为自由规则模式，暂无固定属性卡。可切至「骰盘先攻」自由掷骰，或点击「副本库」开团体验 CoC / D&D 角色卡。
              </div>
            )}
          </>
        )}

        {currentTab === 'dice' && (
          <div className="space-y-4">
            {/* Quick Dice Tray */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5">
                <Dices className="w-3.5 h-3.5 text-[var(--accent)]" />
                快捷骰盘
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-xs font-mono">
                {['1d100', '1d20', '1d10', '1d8', '1d6', '1d4', '2d6', '3d6'].map((d) => (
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

            {/* Combat Initiative Tracker */}
            {(initiative?.active || !seatSession) && (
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
            )}
          </div>
        )}

        {currentTab === 'branches' && (
          <div className="space-y-4">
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
                      disabled={Boolean(seatSession) || active || isStreaming}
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

            {/* Established Facts */}
            {projectedState.facts.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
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

            {/* GM Debug Telemetry */}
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
                    <div className="pt-1 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)] space-y-1">
                      <div>命中世界书：{lastTelemetry.includedLoreTitles.join('、') || '无'}</div>
                      {lastTelemetry.loreTriggerReasons && lastTelemetry.loreTriggerReasons.length > 0 && (
                        <div className="space-y-0.5 text-[10px]">
                          {lastTelemetry.loreTriggerReasons.map((item, idx) => (
                            <div key={idx} className="truncate text-[var(--info)]">
                              · {item.title}：{item.reason}
                            </div>
                          ))}
                        </div>
                      )}
                      {lastTelemetry.droppedLoreTitles && lastTelemetry.droppedLoreTitles.length > 0 && (
                        <div className="text-[10px] text-[var(--warning)]">
                          因预算裁剪：{lastTelemetry.droppedLoreTitles.join('、')}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[var(--border)] p-2.5 text-xs text-[var(--text-muted)]">
                    发送一轮对话或检定后，这里会实时显示公开旁白模型的受众隔离与 Token 预算报告。
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
