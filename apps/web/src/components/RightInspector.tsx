import { useState } from 'react';
import { GEAR_CATALOG, createEnemyFromTemplate, gearEffectLabel, isMedicalEffect, listBestiaryByRuleset } from '@tavern/core/browser';
import {
  Activity,
  Archive,
  CheckCircle2,
  Dices,
  Edit3,
  Flame,
  GitBranch,
  Handshake,
  Info,
  Megaphone,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Target,
  Users,
  X
} from 'lucide-react';
import type { BestiaryTemplate, InvestigatorState } from '../types/api';
import { AvatarBadge } from './AvatarBadge';
import { QuickActions, type QuickAttackPreset } from './QuickActions';
import { useAppStore } from '../store/useAppStore';
import { DIFFICULTY_EXPLAINERS, MODIFIER_EXPLAINERS } from '../utils/beginnerGuide';
import { resolveItemAction } from '../utils/itemActions';

const abilities = [
  ['力量', 'STR'], ['敏捷', 'DEX'], ['体质', 'CON'],
  ['智力', 'INT'], ['感知', 'WIS'], ['魅力', 'CHA']
] as const;

export type RightInspectorTab = 'sheet' | 'dice' | 'branches';

export function RightInspector({
  isDrawer = false,
  onCloseDrawer,
  onOpenCharacterSheet,
  onOpenRoster,
  activeTab: currentTab,
  onTabChange: setTab
}: {
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
  onOpenCharacterSheet?: (actorId: string) => void;
  onOpenRoster?: () => void;
  activeTab: RightInspectorTab;
  onTabChange: (tab: RightInspectorTab) => void;
}) {
  const {
    campaignState,
    viewMode,
    seatSession,
    onlineMembers,
    wsStatus,
    wsLatencyMs,
    oocMessages,
    oocUnreadCount,
    oocOpen,
    turnSpotlight,
    isStreaming,
    beginnerMode,
    selfReady,
    pendingAssists,
    customBestiary,
    toggleReady,
    resetAllReady,
    sendOocMessage,
    setOocOpen,
    sendTableReaction,
    setTurnSpotlight,
    offerAssist,
    consumeAssist,
    sendTurn,
    drawDestinyCard,
    spendMomentum,
    switchBranch,
    updateInvestigator,
    updateInitiative
  } = useAppStore();

  const [difficulty, setDifficulty] = useState<'regular' | 'hard' | 'extreme'>('regular');
  const [bonusPenalty, setBonusPenalty] = useState<'none' | 'b1' | 'p1'>('none');
  const [momentumPrimed, setMomentumPrimed] = useState(false);
  const [selectedInvId, setSelectedInvId] = useState<string>('');
  const [newItemText, setNewItemText] = useState('');
  const [showAddEnemy, setShowAddEnemy] = useState(false);
  const [enemyName, setEnemyName] = useState('');
  const [enemyScore, setEnemyScore] = useState('15');
  const [showBestiary, setShowBestiary] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [itemTargets, setItemTargets] = useState<Record<string, string>>({});
  const [advancedSheetOpen, setAdvancedSheetOpen] = useState(false);
  const [roleNoteOpen, setRoleNoteOpen] = useState(false);
  const [attackPreset, setAttackPreset] = useState<QuickAttackPreset | null>(null);
  const [oocDraft, setOocDraft] = useState('');

  if (!campaignState) return null;

  const { projectedState, branches, activeBranch, lastTelemetry, seats, campaign } = campaignState;
  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';
  const allActors = Object.values(projectedState.investigators);
  const investigators = allActors.filter((i) => !i.isEnemy);
  const enemies = allActors.filter((i) => Boolean(i.isEnemy));
  const builtinBestiary = listBestiaryByRuleset(campaign.rulesetPackId);
  const importedBestiary = customBestiary.filter((t) => t.rulesetPackId === campaign.rulesetPackId);
  const bestiary: BestiaryTemplate[] = [...importedBestiary, ...builtinBestiary];
  const momentum = Math.max(0, Math.min(3, projectedState.momentum ?? 0));
  const defaultInvId = seatSession?.seat.actorId ?? investigators[0]?.id ?? allActors[0]?.id ?? '';
  const inv =
    investigators.find((i) => i.id === selectedInvId) ??
    investigators.find((i) => i.id === defaultInvId) ??
    investigators[0] ??
    allActors[0];
  const viewingOtherSeat = Boolean(seatSession && inv && inv.id !== seatSession.seat.actorId);
  const canEditInv = !isStreaming && !viewingOtherSeat && !inv?.isEnemy;
  const incomingAssist = inv ? pendingAssists.find((a) => a.targetActorId === inv.id) : undefined;
  const dead = inv?.conditions.includes('阵亡') || (inv?.deathSaves?.failures ?? 0) >= 3;
  const stable = inv?.conditions.includes('稳定') || (inv?.deathSaves?.successes ?? 0) >= 3;
  const dying = inv?.conditions.some(c => c.includes('濒死'));
  const hitDice = inv?.hitDice?.current ?? inv?.level ?? 1;
  const act = (actionType: string, payload: Record<string, unknown> = {}) =>
    sendTurn({ directCommand: {
      actionType,
      seatRole: !seatSession && inv.id !== defaultInvId ? 'gm' : 'player',
      payload: { ...payload, actorId: inv.id }
    } });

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
  const showBranchesTab = !beginnerMode || branches.length > 1 || viewMode === 'gm_debug';
  const effectiveTab: RightInspectorTab = !showBranchesTab && currentTab === 'branches' ? 'sheet' : currentTab;

  const handleSpawnBestiary = async (tpl: BestiaryTemplate) => {
    if (isStreaming || seatSession) return;
    const sameCount = enemies.filter((e) => e.id.includes(tpl.id)).length;
    const uniqueId = `enemy_${tpl.id}_${Date.now().toString(36).slice(-4)}`;
    const monster: InvestigatorState =
      createEnemyFromTemplate(tpl.id, String(sameCount + 1), uniqueId) ?? {
        id: uniqueId,
        name: sameCount > 0 ? `${tpl.name} #${sameCount + 1}` : tpl.name,
        occupation: `敌对单位 · ${tpl.threat}`,
        hp: tpl.hp,
        maxHp: tpl.hp,
        san: 30,
        maxSan: 30,
        luck: 30,
        mp: 6,
        maxMp: 6,
        ...(tpl.ac !== undefined ? { ac: tpl.ac } : {}),
        isEnemy: true,
        defaultAttack: { ...tpl.defaultAttack },
        attributes: { ...tpl.attributes },
        skills: { ...tpl.skills },
        inventory: [],
        conditions: [],
        notes: tpl.summary
      };
    const ok = await sendTurn({
      directCommand: {
        actionType: 'ADD_INVESTIGATOR',
        seatRole: 'gm',
        payload: { investigator: monster }
      }
    });
    if (ok) {
      setAttackPreset({ seq: Date.now(), targetActorId: monster.id });
    }
  };

  const handleEnemyCounterattack = async (enemy: InvestigatorState) => {
    if (isStreaming || seatSession || !inv || inv.isEnemy) return;
    if (isDnd) {
      await sendTurn({
        directCommand: {
          actionType: 'RESOLVE_DND_ATTACK',
          seatRole: 'gm',
          payload: {
            actorId: enemy.id,
            targetActorId: inv.id,
            attackName: enemy.defaultAttack?.name ?? '猛击',
            attackBonus: enemy.defaultAttack?.skillOrBonus ?? 4,
            damageNotation: enemy.defaultAttack?.damage ?? '1d6+2',
            seatRole: 'gm'
          }
        }
      });
    } else {
      const combatSkill =
        Object.keys(enemy.skills).find((s) => /格斗|斗殴|撕咬|爪|触手|挥击|攻击|射击/.test(s)) ??
        Object.keys(enemy.skills)[0] ??
        '格斗';
      await sendTurn({
        directCommand: {
          actionType: 'RESOLVE_COC_COMBAT',
          seatRole: 'gm',
          payload: {
            actorId: enemy.id,
            targetActorId: inv.id,
            attackSkill: combatSkill,
            defenseMode: 'dodge',
            damageNotation: enemy.defaultAttack?.damage ?? '1d4',
            seatRole: 'gm'
          }
        }
      });
    }
  };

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
    <aside
      className={
        isDrawer
          ? 'flex flex-col w-80 max-w-[88vw] h-full shrink-0 border-l border-[var(--border)] bg-[var(--bg-panel)] min-h-0 shadow-2xl'
          : 'flex flex-col w-72 xl:w-76 shrink-0 border-l border-[var(--border)] bg-[var(--bg-panel)] min-h-0'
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

      {/* Compact Online Members Strip + OOC Chat & Quick Reactions (only shown when multiplayer/guest/OOC/reconnecting) */}
      {(onlineMembers.length > 1 || Boolean(seatSession) || oocOpen || wsStatus === 'reconnecting') && (
        <div className="px-3 py-2 border-b border-[var(--border)] space-y-1.5 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1.5 min-w-0">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  wsStatus === 'connected'
                    ? 'bg-[var(--success)]'
                    : wsStatus === 'reconnecting'
                      ? 'bg-[var(--warning)] animate-pulse'
                      : 'bg-[var(--text-muted)]'
                }`}
                title={
                  wsStatus === 'connected'
                    ? `实时联机正常${wsLatencyMs ? ` (${wsLatencyMs}ms)` : ''}`
                    : wsStatus === 'reconnecting'
                      ? '联机断开，正在自动重连...'
                      : '连接未建立'
                }
              />
              <Users className="w-3 h-3 text-[var(--accent)] shrink-0" />
              <span className="truncate">同桌 ({onlineMembers.length})</span>
              {wsStatus === 'connected' && wsLatencyMs !== null && (
                <span className="font-mono text-[9px] text-[var(--text-muted)] opacity-80 shrink-0">
                  {wsLatencyMs}ms
                </span>
              )}
              {wsStatus === 'reconnecting' && (
                <span className="text-[9px] text-[var(--warning)] shrink-0">重连中</span>
              )}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setOocOpen(!oocOpen)}
                aria-expanded={oocOpen}
                className={`relative inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-medium cursor-pointer transition-colors ${
                  oocOpen
                    ? 'border-[var(--info)] bg-[var(--info)]/15 text-[var(--info)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
                }`}
                title="打开/收起桌外频道（OOC 闲聊与全桌快捷表情，不消耗 AI Token，不污染剧情）"
              >
                <MessageCircle className="w-3 h-3" />
                <span>桌外</span>
                {oocUnreadCount > 0 && !oocOpen && (
                  <span className="px-1 rounded-full bg-[var(--danger)] text-white font-mono text-[9px] leading-tight">
                    {oocUnreadCount > 9 ? '9+' : oocUnreadCount}
                  </span>
                )}
              </button>
              {onlineMembers.length > 0 && (
                <button
                  type="button"
                  onClick={toggleReady}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-medium cursor-pointer transition-colors ${
                    selfReady
                      ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--success)]'
                      : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
                  }`}
                  title="向全桌同步你的准备状态，方便多人协商开团或推进回合"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {selfReady ? '已准备' : '准备'}
                </button>
              )}
              {!seatSession && onlineMembers.some((m) => m.ready) && (
                <button
                  type="button"
                  onClick={() => resetAllReady()}
                  className="p-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--warning)] cursor-pointer"
                  title="重置全员准备状态"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          </div>

          {onlineMembers.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {onlineMembers.map((m, idx) => {
                const isSpot = turnSpotlight?.targetSeatId === m.seatId;
                return (
                  <span
                    key={`${m.seatId}-${idx}`}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] ${
                      isSpot
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : m.audience === 'gm'
                          ? 'border-[var(--warning)]/50 bg-[var(--warning)]/10 text-[var(--warning)]'
                          : m.ready
                            ? 'border-[var(--success)] bg-[var(--success)]/15 text-[var(--success)] font-medium'
                            : 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>{m.playerName}</span>
                    {m.ready && <span className="text-[9px]">✓</span>}
                    {!seatSession && m.audience !== 'gm' && (
                      <button
                        type="button"
                        onClick={() => setTurnSpotlight(isSpot ? null : m.seatId, m.playerName)}
                        className="ml-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                        title={isSpot ? '取消行动点名' : `点名轮到「${m.playerName}」行动`}
                      >
                        <Megaphone className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="text-[10px] text-[var(--text-muted)]">暂无远程连接（顶部「联机」扫码分享）</div>
          )}

          {/* Collapsible OOC Chat & Tabletop Quick Reactions */}
          {oocOpen && (
            <div className="rounded-xl border border-[var(--info)]/35 bg-[var(--bg-elevated)] p-2 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--info)]">💬 桌外频道 (OOC · 不进剧情)</span>
                <button
                  type="button"
                  onClick={() => setOocOpen(false)}
                  className="hover:text-[var(--text-main)] cursor-pointer"
                >
                  收起
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {[
                  { emoji: '👏', label: '精彩' },
                  { emoji: '😱', label: '危！' },
                  { emoji: '🤔', label: '商量下' },
                  { emoji: '🎲', label: '接好运' },
                  { emoji: '✅', label: '我好了' }
                ].map((r) => (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => sendTableReaction(r.emoji, r.label)}
                    className="px-1.5 py-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[10px] cursor-pointer"
                  >
                    {r.emoji} {r.label}
                  </button>
                ))}
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 rounded-lg bg-[var(--bg-input)] p-1.5 border border-[var(--border)]">
                {oocMessages.length === 0 ? (
                  <div className="text-[10px] text-[var(--text-muted)] text-center py-2">
                    在这里和队友战术沟通或闲聊，不会消耗 AI 额度，也不会写入正史。
                  </div>
                ) : (
                  oocMessages.map((msg) => (
                    <div key={msg.id} className="leading-snug text-[11px] break-words">
                      <span
                        className={`font-semibold mr-1 ${
                          msg.audience === 'gm' ? 'text-[var(--warning)]' : 'text-[var(--accent)]'
                        }`}
                      >
                        {msg.playerName}:
                      </span>
                      <span className="text-[var(--text-main)]">{msg.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!oocDraft.trim()) return;
                  if (sendOocMessage(oocDraft)) {
                    setOocDraft('');
                  }
                }}
                className="flex gap-1"
              >
                <input
                  type="text"
                  maxLength={240}
                  value={oocDraft}
                  onChange={(e) => setOocDraft(e.target.value)}
                  placeholder="发条桌外消息（Enter 发送）"
                  className="flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px]"
                />
                <button
                  type="submit"
                  disabled={!oocDraft.trim()}
                  className="px-2 py-1 rounded bg-[var(--info)] text-white text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-2.5 h-2.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Inspector Tabs (progressive disclosure: hide Branches tab for solo beginners until forked) */}
      <div
        className={`px-2.5 py-2 border-b border-[var(--border)] bg-[var(--bg-elevated)]/40 grid gap-1 shrink-0 text-[11px] ${
          showBranchesTab ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setTab('sheet')}
          className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
            effectiveTab === 'sheet'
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
            effectiveTab === 'dice'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <span>{beginnerMode ? '自由掷骰' : '骰盘先攻'}</span>
          {initiative?.active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger)] animate-pulse" />}
        </button>
        {showBranchesTab && (
          <button
            type="button"
            onClick={() => setTab('branches')}
            className={`py-1 px-1.5 rounded-md font-medium truncate cursor-pointer ${
              effectiveTab === 'branches'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            {viewMode === 'gm_debug' ? '分支遥测' : `分支(${branches.length})`}
          </button>
        )}
      </div>

      {/* Tab Body */}
      <div className="inspector-body flex-1 overflow-y-auto p-2.5 sm:p-3 space-y-2.5">
        {effectiveTab === 'sheet' && (
          <>
            {inv ? (
              <div className="space-y-2.5">
                {investigators.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-1">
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
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {beginnerMode ? `第 ${projectedState.round} 回合` : `R${projectedState.round}`}
                    </span>
                  </div>
                )}

                <div className="character-vitals rounded-xl border border-[var(--border)] p-2.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AvatarBadge name={inv.name} avatarDataUrl={inv.avatarDataUrl} isEnemy={Boolean(inv.isEnemy)} size="md" />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate flex items-center gap-1.5">
                          <span className="truncate">{inv.name}</span>
                          {investigators.length <= 1 && (
                            <span className="text-[10px] font-mono font-normal text-[var(--text-muted)]">
                              {beginnerMode ? `第 ${projectedState.round} 回合` : `R${projectedState.round}`}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate flex items-center gap-1">
                          <span className="truncate">{inv.occupation}</span>
                          {beginnerMode && inv.notes && (
                            <button
                              type="button"
                              onClick={() => setRoleNoteOpen((v) => !v)}
                              aria-expanded={roleNoteOpen}
                              className="inline-flex items-center text-[var(--accent)]/80 hover:text-[var(--accent)] cursor-pointer shrink-0"
                              title="查看角色定位说明"
                            >
                              <Info className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    {onOpenCharacterSheet && !viewingOtherSeat && !inv.isEnemy && (
                      <div className="flex items-center gap-1 shrink-0">
                        {onOpenRoster && !seatSession && (
                          <button
                            type="button"
                            onClick={onOpenRoster}
                            className="p-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] cursor-pointer"
                            title="打开跨团人物卡档案库（保存或继承老兵角色）"
                          >
                            <Archive className="w-3 h-3 text-[var(--accent)]" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenCharacterSheet(inv.id)}
                          className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="打开完整人物卡弹窗 / 上传立绘 / .st 录卡"
                        >
                          <Edit3 className="w-3 h-3 text-[var(--accent)]" />
                          <span>详情</span>
                        </button>
                      </div>
                    )}
                    {viewingOtherSeat && !inv.isEnemy && (
                      <button
                        type="button"
                        onClick={() => offerAssist(inv.id, `配合协助 ${inv.name} 完成下一次关键检定`)}
                        className="px-2 py-1 rounded-md border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        title={`协助 ${inv.name}：使其下一次检定自动获得 ${isDnd ? '优势' : '+1 奖励骰'}`}
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        协助 TA
                      </button>
                    )}
                  </div>

                  {beginnerMode && inv.notes && roleNoteOpen && (
                    <p
                      className="rounded-lg border border-[var(--accent)]/25 bg-[var(--accent-soft)]/35 px-2 py-1 text-[10px] leading-relaxed text-[var(--text-muted)]"
                      title={inv.notes}
                    >
                      <strong className="text-[var(--accent)]">定位：</strong>
                      {inv.notes}
                    </p>
                  )}

                  {inv.pendingBonusDie && (
                    <div className="rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)]/60 px-2 py-1 text-[10px] font-semibold text-[var(--accent)]">
                      ✨ 已备好 1 枚道具奖励骰 · 下次检定自动生效
                    </div>
                  )}

                  {/* Compact 2x2 Vitals HUD Grid */}
                  <div className={isDnd ? 'space-y-2' : 'grid grid-cols-2 gap-1.5'}>
                    {(isDnd
                      ? [{ key: 'hp' as const, label: 'HP 生命', shortLabel: 'HP 生命', hint: '归零进入死亡豁免', val: inv.hp, max: inv.maxHp, color: 'var(--success)' }]
                      : [
                          { key: 'hp' as const, label: 'HP 生命', shortLabel: 'HP', hint: '归零昏迷/濒死', val: inv.hp, max: inv.maxHp, color: 'var(--success)' },
                          { key: 'san' as const, label: 'SAN 理智', shortLabel: 'SAN', hint: '目睹怪异扣除', val: inv.san, max: inv.maxSan, color: 'var(--warning)' },
                          { key: 'mp' as const, label: 'MP 魔法', shortLabel: 'MP', hint: '施法消耗', val: inv.mp, max: inv.maxMp, color: 'var(--info)' },
                          { key: 'luck' as const, label: '幸运', shortLabel: '幸运', hint: '可烧掉挽回失败', val: inv.luck, max: 99, color: 'var(--accent)' }
                        ]
                    ).map((bar) => (
                      <div
                        key={bar.label}
                        title={`${bar.label}（${bar.hint}）`}
                        className="rounded-lg border border-[var(--border)]/80 bg-[var(--bg-panel)]/75 px-2 py-1.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <span className="text-[var(--text-muted)] font-semibold shrink-0">{bar.shortLabel}</span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {canEditInv && (
                              <button
                                type="button"
                                onClick={() => adjustStat(bar.key, -1)}
                                className="w-4 h-4 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] inline-flex items-center justify-center cursor-pointer"
                                title={bar.label + ' −1'}
                              >
                                <Minus className="w-2.5 h-2.5" />
                              </button>
                            )}
                            <span className="font-mono font-semibold text-[11px] min-w-[34px] text-center tabular-nums">
                              {bar.val}/{bar.max}
                            </span>
                            {canEditInv && (
                              <button
                                type="button"
                                onClick={() => adjustStat(bar.key, 1)}
                                className="w-4 h-4 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] inline-flex items-center justify-center cursor-pointer"
                                title={bar.label + ' +1'}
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
                  </div>

                  {isDnd ? (
                    <div className="space-y-2">
                      <div className="combat-metrics">
                        <span title="临时生命值优先吸收伤害">临时 HP <b>{inv.tempHp ?? 0}</b></span>
                        <span title="护甲等级：敌人攻击总值 ≥ AC 才会命中">AC <b>{inv.ac ?? 12}</b></span>
                        <span>等级 <b>{inv.level ?? 1}</b></span>
                      </div>
                      {!viewingOtherSeat && inv.hp === 0 && (
                        <div className="sheet-buttons">
                          <button type="button" className="death-save" disabled={isStreaming || dead || stable}
                            title="0 HP 时每回合掷 1d20：≥10 成功，<10 失败；3 成稳定，3 败阵亡"
                            onClick={() => void act('DEATH_SAVE')}>
                            {dead ? '阵亡' : stable ? '已稳定' : '死亡豁免'} · {inv.deathSaves?.successes ?? 0} 成 / {inv.deathSaves?.failures ?? 0} 败
                          </button>
                        </div>
                      )}
                      {beginnerMode && !advancedSheetOpen ? (
                        <button
                          type="button"
                          onClick={() => setAdvancedSheetOpen(true)}
                          className="w-full py-1 rounded-md border border-dashed border-[var(--border)] text-[10px] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          展开六维豁免与短休/长休工具 ▾
                        </button>
                      ) : (
                        <>
                          <div>
                            <div className="flex justify-between text-[10px] text-[var(--text-muted)] mb-1">
                              <span>属性豁免</span>
                              <span className="inline-flex items-center gap-2">
                                <span className="font-mono">DC 12</span>
                                {beginnerMode && (
                                  <button
                                    type="button"
                                    onClick={() => setAdvancedSheetOpen(false)}
                                    className="text-[var(--accent)] hover:underline cursor-pointer"
                                  >
                                    收起
                                  </button>
                                )}
                              </span>
                            </div>
                            <div className="ability-grid">
                              {abilities.map(([name, key]) => {
                                const score = inv.attributes?.[name] ?? inv.attributes?.[key] ?? inv.attributes?.[key.toLowerCase()] ?? 10;
                                return (
                                  <button key={key} type="button" disabled={!canEditInv}
                                    title={name + '豁免 · DC 12'}
                                    onClick={() => void act('SAVING_THROW', { ability: name, dc: 12 })}>
                                    {name}<b>{score}</b>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          {!viewingOtherSeat && inv.hp > 0 && (
                            <div className="sheet-buttons">
                              <button type="button" disabled={isStreaming || dead}
                                title={hitDice ? '短休：消耗 1 枚生命骰恢复 HP' : '短休（无剩余生命骰）'}
                                onClick={() => void act('TAKE_REST', { kind: 'short', hitDiceToSpend: hitDice > 0 ? 1 : 0 })}>
                                短休 · 余 {hitDice} 骰
                              </button>
                              <button type="button" disabled={isStreaming || dead}
                                title="长休：恢复全部 HP、法术位与一半生命骰"
                                onClick={() => void act('TAKE_REST', { kind: 'long' })}>
                                长休
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ) : !viewingOtherSeat && (!beginnerMode || inv.hp < inv.maxHp || Boolean(inv.checkedSkills?.length) || advancedSheetOpen) ? (
                    <div className="sheet-buttons">
                      <button type="button" disabled={!canEditInv || dead || inv.hp >= inv.maxHp || inv.conditions.includes('已稳定')}
                        title="急救：立即回 1 HP 或稳住濒死伤势"
                        onClick={() => void act('APPLY_HEALING', { targetActorId: inv.id, mode: 'first_aid' })}>
                        {dying ? '急救稳定' : '急救 +1'}
                      </button>
                      <button type="button" disabled={!canEditInv || dead || dying || inv.hp >= inv.maxHp}
                        title="医学：专业治疗回复 1d3 HP"
                        onClick={() => void act('APPLY_HEALING', { targetActorId: inv.id, mode: 'medicine' })}>
                        医学 1d3
                      </button>
                      <button type="button" disabled={!canEditInv || !inv.checkedSkills?.length}
                        title={inv.checkedSkills?.length ? `可成长技能：${inv.checkedSkills.join('、')}` : '技能检定成功后可在幕间尝试成长'}
                        onClick={() => void act('GROW_SKILLS')}>
                        成长 · {inv.checkedSkills?.length ?? 0}
                      </button>
                    </div>
                  ) : null}

                  {inv.conditions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {inv.conditions.map((c) => (
                        <span
                          key={c}
                          className="condition-tag" data-severe={/重伤|疯狂|濒死|阵亡|昏迷/.test(c)}
                        >
                          {c}
                          {canEditInv && (
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() => void act('UPDATE_CONDITION', { op: 'remove', condition: c })}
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

                  {!viewingOtherSeat && !inv.isEnemy && (
                    <QuickActions
                      key={campaign.id + inv.id}
                      actor={inv}
                      isDnd={isDnd}
                      busy={isStreaming || dead}
                      beginnerMode={beginnerMode}
                      attackPreset={attackPreset}
                      targets={allActors.filter((other) => other.id !== inv.id)}
                      act={act}
                    />
                  )}
                </div>

                  {/* Party Momentum Meter + Quick Destiny Draw */}
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)]/75 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                    <div
                      className="inline-flex items-center gap-1.5"
                      title="团队势头：大成功或好运命运卡自动积攒（上限 3 点），消耗 1 点可让下次检定自动获得奖励骰/优势！"
                    >
                      <Flame className={`w-3.5 h-3.5 ${momentum > 0 ? 'text-amber-400' : 'text-[var(--text-muted)]'}`} />
                      <span className="font-semibold text-[var(--text-main)]">势头</span>
                      <span className="inline-flex items-center gap-0.5" aria-label={`团队势头 ${momentum}/3`}>
                        {[0, 1, 2].map((idx) => (
                          <span
                            key={idx}
                            className={`w-2 h-2 rounded-full border ${
                              idx < momentum
                                ? 'bg-amber-400 border-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.7)]'
                                : 'bg-transparent border-[var(--border-strong)]'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">{momentum}/3</span>
                      <span className="inline-flex items-center gap-0.5 ml-1" aria-label={`预兆张力 ${projectedState.omenTension ?? 0}/6`}>
                        {Array.from({ length: 6 }, (_, idx) => (
                          <span key={idx} className={`w-1.5 h-1.5 rounded-full border ${idx < (projectedState.omenTension ?? 0) ? 'bg-violet-300 border-violet-200 omen-pip' : 'border-[var(--border-strong)]'}`} />
                        ))}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]" title="队伍羁绊满 3 点会共鸣，团队势头 +1">
                        羁绊 {projectedState.partyBond ?? 0}/3
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {momentumPrimed ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/50 text-[10px] font-semibold">
                          ⚡ 已蓄势 (+1)
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canEditInv || momentum < 1}
                          onClick={async () => {
                            const ok = await spendMomentum(
                              inv.id,
                              isDnd ? '为下一次检定附加优势' : '为下一次检定附加 +1 奖励骰'
                            );
                            if (ok) setMomentumPrimed(true);
                          }}
                          className="px-1.5 py-0.5 rounded border border-amber-400/45 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-[10px] font-medium cursor-pointer disabled:opacity-35"
                          title="消耗 1 点团队势头，为下一次技能检定附加奖励骰/优势"
                        >
                          燃放 +1
                        </button>
                      )}
                      {!seatSession && (
                        <button
                          type="button"
                          disabled={isStreaming}
                          onClick={() => void drawDestinyCard(inv.id)}
                          className="px-1.5 py-0.5 rounded border border-violet-400/45 bg-violet-500/12 text-violet-300 hover:bg-violet-500/22 text-[10px] font-medium cursor-pointer disabled:opacity-40"
                          title="抽取一张命运事件卡，随机触发桌游奇遇、势头增益或戏剧考验"
                        >
                          🃏 命运卡
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clickable Skills Grid — elevated for instant access */}
                <div className="space-y-1.5">
                  {incomingAssist && (
                    <div className="rounded-lg border border-amber-400/60 bg-amber-500/12 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-amber-300 inline-flex items-center gap-1">
                          <Handshake className="w-3.5 h-3.5 shrink-0" />
                          <span>「{incomingAssist.helperName}」正在协助你！</span>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          下次点击技能自动获得 <strong>{isDnd ? '优势' : '+1 奖励骰'}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => consumeAssist(inv.id, incomingAssist.id)}
                        className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0 cursor-pointer"
                        title="取消本次协助"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-semibold text-[var(--text-muted)] inline-flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5 text-[var(--accent)]" />
                      一键技能检定
                    </span>
                    <div className="flex items-center gap-1">
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value as 'regular' | 'hard' | 'extreme')}
                        title={isDnd ? DIFFICULTY_EXPLAINERS.dnd[difficulty] : DIFFICULTY_EXPLAINERS.coc[difficulty]}
                        className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px]"
                      >
                        <option value="regular">{isDnd ? '常规 DC 12' : '常规'}</option>
                        <option value="hard">{isDnd ? '困难 DC 15' : '困难 (1/2)'}</option>
                        <option value="extreme">{isDnd ? '极难 DC 20' : '极难 (1/5)'}</option>
                      </select>
                      <select
                        value={bonusPenalty}
                        onChange={(e) => setBonusPenalty(e.target.value as 'none' | 'b1' | 'p1')}
                        title={isDnd ? MODIFIER_EXPLAINERS.dnd[bonusPenalty] : MODIFIER_EXPLAINERS.coc[bonusPenalty]}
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
                      正在查看队友的角色卡，切回本人即可检定。
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(inv.skills).map(([skill, val]) => (
                      <button
                        key={skill}
                        type="button"
                        disabled={!canEditInv}
                        onClick={() => {
                          const assisted = Boolean(incomingAssist);
                          const boosted = momentumPrimed;
                          const bonus = Math.min(2, (bonusPenalty === 'b1' ? 1 : 0) + (assisted ? 1 : 0) + (boosted ? 1 : 0));
                          void act('ATTEMPT_CHECK', {
                            skillName: skill,
                            difficulty,
                            bonusDice: bonus,
                            penaltyDice: bonusPenalty === 'p1' ? 1 : 0,
                            ...(assisted
                              ? { reason: `在「${incomingAssist!.helperName}」协助下进行「${skill}」检定` }
                              : boosted
                                ? { reason: `燃放团队势头强化「${skill}」检定` }
                                : {})
                          });
                          if (assisted) consumeAssist(inv.id, incomingAssist!.id);
                          if (boosted) setMomentumPrimed(false);
                        }}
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

                {/* Encounter Enemies & Bestiary Spawner (show immediately in combat or Veteran mode) */}
                {(enemies.length > 0 || (!seatSession && !beginnerMode)) && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/60 p-2.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--danger)] inline-flex items-center gap-1.5">
                        <Skull className="w-3.5 h-3.5" />
                        遭遇敌对单位 ({enemies.length})
                      </span>
                      {!seatSession && (
                        <button
                          type="button"
                          onClick={() => setShowBestiary((v) => !v)}
                          className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          {showBestiary ? '收起图鉴' : '+ 怪物图鉴'}
                        </button>
                      )}
                    </div>

                    {enemies.length > 0 && (
                      <div className="space-y-1.5">
                        {enemies.map((enemy) => {
                          const defeated = enemy.hp <= 0 || enemy.conditions.includes('阵亡');
                          return (
                            <div
                              key={enemy.id}
                              className={`rounded-lg border px-2 py-1.5 space-y-1 ${
                                defeated
                                  ? 'border-[var(--border)] bg-[var(--bg-panel)]/50 opacity-60'
                                  : 'border-[var(--danger)]/40 bg-[var(--bg-panel)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <AvatarBadge name={enemy.name} avatarDataUrl={enemy.avatarDataUrl} isEnemy={true} size="xs" />
                                  <span className="font-semibold truncate">{enemy.name}</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="font-mono text-[11px] text-[var(--danger)]">
                                    HP {enemy.hp}/{enemy.maxHp}
                                    {enemy.ac ? ` · AC${enemy.ac}` : ''}
                                  </span>
                                  {!defeated && !viewingOtherSeat && !inv.isEnemy && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setAttackPreset({ seq: Date.now(), targetActorId: enemy.id })}
                                        className="px-1.5 py-0.5 rounded bg-[var(--danger)]/15 border border-[var(--danger)]/45 text-[var(--danger)] hover:bg-[var(--danger)]/25 text-[10px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                        title="锁定该敌人为快捷攻击目标"
                                      >
                                        <Target className="w-2.5 h-2.5" />
                                        瞄准
                                      </button>
                                      {!seatSession && (
                                        <button
                                          type="button"
                                          disabled={isStreaming}
                                          onClick={() => void handleEnemyCounterattack(enemy)}
                                          className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border)] hover:border-[var(--danger)] text-[var(--text-main)] text-[10px] font-medium inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40"
                                          title={`让 ${enemy.name} 使用「${enemy.defaultAttack?.name ?? '攻击'} (${enemy.defaultAttack?.damage ?? '1d4'})」反击 ${inv.name}`}
                                        >
                                          <Swords className="w-2.5 h-2.5 text-[var(--danger)]" />
                                          反击
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="w-full h-1 rounded-full bg-[var(--bg-input)] overflow-hidden">
                                <div
                                  className="h-full bg-[var(--danger)] transition-all"
                                  style={{ width: `${Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100))}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {showBestiary && !seatSession && (
                      <div className="space-y-1.5 pt-1.5 border-t border-[var(--border)]">
                        <div className="text-[10px] text-[var(--text-muted)]">
                          点选一键生成真实敌人入场（攻击将自动扣除敌方血量）：
                        </div>
                        {bestiary.map((tpl) => (
                          <div
                            key={tpl.id}
                            className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[11px] flex items-center gap-1.5">
                                <span>{tpl.name}</span>
                                <span className="px-1 py-0.2 rounded bg-[var(--danger)]/15 text-[var(--danger)] text-[9px]">
                                  {tpl.threat}
                                </span>
                                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                  HP {tpl.hp}{tpl.ac ? ` · AC ${tpl.ac}` : ''}
                                </span>
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)] truncate">{tpl.summary}</div>
                            </div>
                            <button
                              type="button"
                              disabled={isStreaming}
                              onClick={() => void handleSpawnBestiary(tpl)}
                              className="px-2 py-1 rounded bg-[var(--danger)] text-white text-[10px] font-semibold cursor-pointer disabled:opacity-40 shrink-0"
                            >
                              + 刷怪
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible Usable Inventory & Equipment */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/50 p-2.5 space-y-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setInventoryOpen((v) => !v)}
                    className="w-full flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    <span>
                      随身装备与道具 (
                      {(inv.gear?.length ?? 0) +
                        inv.inventory.filter((it) => !(inv.gear ?? []).some((g) => g.name === it)).length}
                      )
                    </span>
                    <span className="text-[10px] font-normal text-[var(--accent)]">
                      {inventoryOpen ? '收起' : '展开使用'}
                    </span>
                  </button>
                  {(inventoryOpen || inv.inventory.length <= 4) && (
                    <div className="space-y-1.5">
                      {(inv.gear?.length || inv.inventory.length > 0) && (
                        <div className="flex flex-col gap-1.5">
                          {(inv.gear ?? []).map((gear) => {
                            const medical = isMedicalEffect(gear.effect);
                            const targetId = itemTargets[gear.id] ?? inv.id;
                            const canUse = canEditInv && !dead && !isStreaming && gear.uses > 0 && !gear.exhausted;
                            return (
                              <div key={gear.id} className="flex flex-wrap items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1 text-[11px] text-[var(--text-main)]">
                                <span className="font-medium">{gear.name}</span>
                                <span className="rounded border border-[var(--border)] px-1 text-[var(--text-muted)]">{gearEffectLabel(gear.effect)} {gear.uses}/{gear.maxUses}</span>
                                {gear.uses <= 0 || gear.exhausted ? <span className="text-[var(--text-muted)]">已用尽</span> : null}
                                {medical && canUse && (
                                  <select
                                    aria-label={`${gear.name}的使用对象`}
                                    value={targetId}
                                    onChange={(e) => setItemTargets((prev) => ({ ...prev, [gear.id]: e.target.value }))}
                                    className="min-h-9 rounded border border-[var(--border)] bg-[var(--bg-panel)] px-1 text-[var(--text-main)]"
                                  >
                                    {investigators
                                      .filter((mate) => !mate.isEnemy)
                                      .map((mate) => (
                                        <option key={mate.id} value={mate.id}>
                                          {mate.id === inv.id ? '自己' : mate.name}
                                        </option>
                                      ))}
                                  </select>
                                )}
                                {canUse && (
                                  <button
                                    type="button"
                                    onClick={() => void act('USE_ITEM', { itemId: gear.id, itemName: gear.name, targetActorId: medical ? targetId : inv.id })}
                                    className="min-h-9 px-3 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                                  >
                                    使用
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          {inv.inventory.map((it, index) => ({ it, index })).filter((row) => !(inv.gear ?? []).some((gear) => gear.name === row.it)).map(({ it, index }) => {
                            const catalog = GEAR_CATALOG[it];
                            const itemAction = !catalog && canEditInv ? resolveItemAction(it, isDnd) : null;
                            return (
                              <span
                                key={`${it}-${index}`}
                                className="inline-flex flex-wrap items-center gap-1 px-2 py-1 rounded bg-[var(--bg-input)] border border-[var(--border)] text-[11px] text-[var(--text-main)]"
                              >
                                <span>{it}</span>
                                {catalog && canEditInv && !dead && !isStreaming && (
                                  <button
                                    type="button"
                                    onClick={() => void act('USE_ITEM', { itemName: it, targetActorId: inv.id })}
                                    className="min-h-9 px-3 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold cursor-pointer"
                                  >
                                    使用
                                  </button>
                                )}
                                {itemAction && (
                                  <button
                                    type="button"
                                    disabled={isStreaming || dead}
                                    onClick={() => {
                                      if (itemAction.kind === 'heal') {
                                        void act('APPLY_HEALING', {
                                          targetActorId: inv.id,
                                          mode: itemAction.healMode ?? 'first_aid',
                                          ...(itemAction.healAmount ? { amountNotation: itemAction.healAmount } : {})
                                        });
                                      } else if (itemAction.kind === 'attack') {
                                        setAttackPreset({
                                          seq: Date.now(),
                                          attackName: itemAction.weaponName,
                                          damage: itemAction.damage,
                                          skillName: itemAction.skillName
                                        });
                                      } else if (itemAction.kind === 'check') {
                                        const skillList = Object.keys(inv.skills);
                                        const targetSkill =
                                          (itemAction.skillName && inv.skills[itemAction.skillName] !== undefined
                                            ? itemAction.skillName
                                            : skillList[0]) ?? (isDnd ? '察觉' : '侦查');
                                        void act('ATTEMPT_CHECK', {
                                          skillName: targetSkill,
                                          difficulty,
                                          bonusDice: bonusPenalty === 'b1' || Boolean(incomingAssist) ? 1 : 0,
                                          penaltyDice: bonusPenalty === 'p1' ? 1 : 0,
                                          reason: itemAction.hint
                                        });
                                        if (incomingAssist) consumeAssist(inv.id, incomingAssist.id);
                                      }
                                    }}
                                    className="min-h-9 px-2 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium cursor-pointer disabled:opacity-40"
                                    title={itemAction.hint}
                                  >
                                    {itemAction.buttonLabel}
                                  </button>
                                )}
                                {canEditInv && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void updateInvestigator(inv.id, {
                                        inventory: inv.inventory.filter((_, i) => i !== index)
                                      })
                                    }
                                    className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                                    title="移除物品"
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            );
                          })}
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
                            placeholder="+ 装备/道具（例：治疗药水 2d4+2）"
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
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
                当前为自由规则模式，暂无固定属性卡。可切至「骰盘先攻」自由掷骰，或点击「副本库」开团体验 CoC / D&D 角色卡。
              </div>
            )}
          </>
        )}

        {effectiveTab === 'dice' && (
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

            {/* Destiny Event Deck (Host/GM quick draw) */}
            {!seatSession && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                    命运事件牌库
                  </span>
                  <span className="font-mono text-[10px] text-amber-400">势头 {momentum}/3</span>
                </div>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => void drawDestinyCard(inv?.id)}
                  className="w-full py-2 px-3 rounded-xl border border-violet-400/50 bg-violet-500/12 hover:bg-violet-500/20 text-violet-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  抽取一张命运事件卡（触发史诗演出）
                </button>
              </div>
            )}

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

        {effectiveTab === 'branches' && (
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
