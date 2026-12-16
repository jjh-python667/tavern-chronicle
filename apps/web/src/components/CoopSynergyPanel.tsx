import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Handshake,
  MapPin,
  Sparkles,
  Users,
  Vote,
  Zap
} from 'lucide-react';
import { resolveActiveLoopSliceId } from '@tavern/core/browser';
import { toast } from './Feedback';
import { QUICK_POLL_PRESETS } from './PartyPollBar';
import { useAppStore } from '../store/useAppStore';
import { playBrassClickSfx, playMomentumSfx } from '../utils/sfx';

export interface CoopSynergyPanelProps {
  compact?: boolean;
  defaultOpen?: boolean;
}

const TABLE_REACTIONS: Array<{ emoji: string; label: string; short: string }> = [
  { emoji: '🔥', label: '精彩扮演', short: '精彩扮演' },
  { emoji: '💡', label: '我来打掩护', short: '打掩护' },
  { emoji: '🎲', label: '信你这把', short: '信你这把' },
  { emoji: '😱', label: '情况不妙', short: '情况不妙' },
  { emoji: '🍻', label: '击掌庆祝', short: '击掌' }
];

const ASSIST_PHRASES: Array<{ id: string; tag: string; text: string }> = [
  { id: 'distract', tag: '正面牵制', text: '我吸引正面注意，给你创造破绽！' },
  { id: 'support', tag: '递械稳位', text: '我递上工具并帮你稳住重心！' },
  { id: 'flank', tag: '侧翼戒备', text: '我盯住退路与死角，你放心施为！' }
];

const REACTION_COOLDOWN_MS = 1200;

export function CoopSynergyPanel({ compact = false, defaultOpen = false }: CoopSynergyPanelProps) {
  const {
    campaignState,
    onlineMembers,
    seatSession,
    selectedInvId,
    pendingAssists,
    tableReactions,
    activePoll,
    isStreaming,
    wsStatus,
    sendTableReaction,
    offerAssist,
    createPoll,
    sendTurn
  } = useAppStore();

  const [open, setOpen] = useState(defaultOpen);
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [selectedPhraseId, setSelectedPhraseId] = useState<string>(ASSIST_PHRASES[0].id);
  const [lastSentReaction, setLastSentReaction] = useState<string | null>(null);
  const lastReactionAtRef = useRef<number>(0);

  const investigators = useMemo(() => {
    if (!campaignState) return [];
    return Object.values(campaignState.projectedState.investigators).filter((inv) => !inv.isEnemy);
  }, [campaignState]);

  const selfActorId = useMemo(() => {
    if (!campaignState) return '';
    return (
      seatSession?.seat.actorId ??
      (selectedInvId && campaignState.projectedState.investigators[selectedInvId]
        ? selectedInvId
        : investigators[0]?.id ?? '')
    );
  }, [campaignState, seatSession, selectedInvId, investigators]);

  const assistTargets = useMemo(() => {
    const others = investigators.filter((inv) => inv.id !== selfActorId);
    return others.length > 0 ? others : investigators;
  }, [investigators, selfActorId]);

  const partyRadar = useMemo(() => {
    if (!campaignState) return [];
    const { projectedState, seats } = campaignState;
    const onlineSeatMap = new Map(onlineMembers.map((m) => [m.seatId, m]));
    const currentRoom = projectedState.scene.location || '当前区域';
    const loopSlice = projectedState.meta?.loopSlice;
    const tacticalTokens = projectedState.tacticalMap?.tokens ?? [];

    return investigators.map((inv) => {
      const seat = seats.find((s) => s.actorId === inv.id);
      const online = seat ? onlineSeatMap.get(seat.id) : undefined;
      const sliceId = loopSlice?.enabled
        ? resolveActiveLoopSliceId(projectedState, seat?.id, inv.id)
        : undefined;
      const sliceLabel = sliceId
        ? loopSlice?.slices.find((s) => s.id === sliceId)?.label
        : undefined;
      const token = tacticalTokens.find((t) => t.actorId === inv.id && !t.hidden);
      const locationLabel = token ? `${currentRoom} · 战图已就位` : currentRoom;
      const hpRatio = inv.maxHp > 0 ? inv.hp / inv.maxHp : 1;
      const statusTone: 'ok' | 'warn' | 'danger' =
        inv.hp <= 0 ? 'danger' : hpRatio <= 0.45 ? 'warn' : 'ok';

      return {
        id: inv.id,
        name: inv.name,
        occupation: inv.occupation,
        locationLabel,
        sliceLabel,
        isOnline: Boolean(online),
        isReady: Boolean(online?.ready),
        playerName: online?.playerName ?? seat?.claimedBy ?? null,
        hasAssist: pendingAssists.some((a) => a.targetActorId === inv.id),
        statusTone
      };
    });
  }, [campaignState, investigators, onlineMembers, pendingAssists]);

  if (!campaignState) return null;

  const { projectedState, explorationLocations = [] } = campaignState;
  const selfName =
    seatSession?.playerName ??
    projectedState.investigators[selfActorId]?.name ??
    '房主';

  const effectiveTargetId =
    assistTargets.find((a) => a.id === selectedTargetId)?.id ?? assistTargets[0]?.id ?? '';
  const effectiveTarget = assistTargets.find((a) => a.id === effectiveTargetId);
  const activePhrase = ASSIST_PHRASES.find((p) => p.id === selectedPhraseId) ?? ASSIST_PHRASES[0];

  const myIncomingAssists = pendingAssists.filter((a) => a.targetActorId === selfActorId);
  const partyBond = projectedState.partyBond ?? 0;
  const momentum = projectedState.momentum ?? 0;

  const visitedCount = explorationLocations.filter((l) => l.visited).length;
  const totalLocations = explorationLocations.length;

  const handleReaction = (emoji: string, label: string) => {
    const now = Date.now();
    if (now - lastReactionAtRef.current < REACTION_COOLDOWN_MS) return;
    lastReactionAtRef.current = now;
    playBrassClickSfx();
    const sent = sendTableReaction(emoji, label);
    setLastSentReaction(`${emoji} ${label}`);
    if (sent) {
      toast(`${emoji} 已向全桌发送「${label}」`);
    } else {
      toast(`${emoji} ${label}（联机后将实时广播全桌）`, 'info');
    }
  };

  const handleSendAssist = () => {
    if (!effectiveTarget) return;
    playMomentumSfx();
    const sent = offerAssist(effectiveTarget.id, activePhrase.text, selfName);
    if (sent) {
      toast(`🤝 已向「${effectiveTarget.name}」送出合击掩护！`);
    } else if (!isStreaming) {
      void sendTurn({
        input: `【一拍合击 · ${activePhrase.tag}】我配合「${effectiveTarget.name}」展开搭档合击：${activePhrase.text}`
      });
      toast(`🤝 已在当前场景触发「${activePhrase.tag}」合击演出！`);
    }
  };

  const handleQuickPoll = (presetIndex: number) => {
    const preset = QUICK_POLL_PRESETS[presetIndex];
    if (!preset) return;
    playBrassClickSfx();
    if (activePoll) {
      toast('当前已有进行中的全桌表决，请先完成或结束它。', 'warning');
      return;
    }
    const ok = createPoll(preset.question, [...preset.options]);
    if (ok) {
      toast(`🗳️ 已发起全桌表决「${preset.label}」`);
    } else {
      toast('联机就绪后即可全桌同步投票，单人模式下可直接点击行动卡推进。', 'info');
    }
  };

  return (
    <section
      aria-label="多人协作与合击面板"
      className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/90 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-panel)]/70 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-main)] min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          )}
          <Users className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="truncate">多人协作 · 合击台</span>
        </span>
        <span className="inline-flex items-center gap-1 shrink-0">
          {myIncomingAssists.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 text-[10px] font-semibold animate-pulse">
              +1 合击
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-panel)] text-[10px] text-[var(--text-muted)] font-mono">
            {onlineMembers.length > 1 ? `${onlineMembers.length} 在线` : wsStatus === 'connected' ? '联机就绪' : '小队协作'}
          </span>
        </span>
      </button>

      {open && (
        <div className={`px-2.5 pb-2.5 pt-1 border-t border-[var(--border)]/70 space-y-2.5 text-xs ${compact ? 'text-[11px]' : ''}`}>
          {/* Incoming Teammate Assists Alert */}
          {pendingAssists.length > 0 && (
            <div className="rounded-lg border border-amber-400/45 bg-amber-500/10 p-2 space-y-1">
              <div className="text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1">
                <Zap className="w-3 h-3" />
                正在生效的队友合击 ({pendingAssists.length})
              </div>
              {pendingAssists.map((assist) => {
                const targetName = projectedState.investigators[assist.targetActorId]?.name ?? '队友';
                const isForMe = assist.targetActorId === selfActorId;
                return (
                  <div
                    key={assist.id}
                    className="rounded border border-amber-400/25 bg-[var(--bg-panel)]/70 px-2 py-1 text-[10px] leading-relaxed"
                  >
                    <span className="font-semibold text-amber-200">{assist.helperName}</span>
                    <span className="text-[var(--text-muted)]"> → 掩护 </span>
                    <span className="font-semibold text-[var(--accent)]">{targetName}</span>
                    {isForMe && <span className="ml-1 text-emerald-300 font-semibold">(下次检定+奖励骰)</span>}
                    {assist.note && <div className="text-[var(--text-muted)] mt-0.5">“{assist.note}”</div>}
                  </div>
                );
              })}
            </div>
          )}

          {/* 1. Instant Tabletop Emotion & Tactical Reactions */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1 font-medium">
                <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                全桌即时反应弹幕
              </span>
              {lastSentReaction && (
                <span className="text-[var(--accent)] truncate max-w-[96px]">已发：{lastSentReaction}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {TABLE_REACTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleReaction(item.emoji, item.label)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] text-[var(--text-main)] transition-colors cursor-pointer"
                  title={`向全桌发送「${item.emoji} ${item.label}」`}
                >
                  <span>{item.emoji}</span>
                  <span>{item.short}</span>
                </button>
              ))}
            </div>
            {tableReactions.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {tableReactions.slice(-3).map((r) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)]/60 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                  >
                    <span>{r.emoji}</span>
                    <span className="text-[var(--text-main)] font-medium">{r.playerName}</span>
                    <span>{r.label}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 2. Co-Op Team Assist Composer */}
          {assistTargets.length > 0 && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)]/75 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="font-semibold text-[var(--accent)] inline-flex items-center gap-1">
                  <Handshake className="w-3 h-3" />
                  一拍合击 · 掩护队友
                </span>
                <span className="text-[var(--text-muted)] font-mono">
                  势头 {momentum} · 羁绊 {partyBond}/2
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="coop-assist-target" className="text-[10px] text-[var(--text-muted)] shrink-0">
                  协助对象
                </label>
                <select
                  id="coop-assist-target"
                  aria-label="选择合击协助队友"
                  value={effectiveTargetId}
                  onChange={(e) => setSelectedTargetId(e.target.value)}
                  className="min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg-input)] px-1.5 py-1 text-[11px]"
                >
                  {assistTargets.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name}（{inv.occupation}）
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {ASSIST_PHRASES.map((p) => {
                  const active = p.id === activePhrase.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPhraseId(p.id)}
                      aria-pressed={active}
                      className={`rounded border px-1.5 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)]/60'
                      }`}
                    >
                      {p.tag}
                    </button>
                  );
                })}
              </div>

              <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                “{activePhrase.text}”
              </p>

              <button
                type="button"
                disabled={isStreaming}
                onClick={handleSendAssist}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] py-1.5 text-[11px] font-semibold hover:brightness-105 transition-all cursor-pointer disabled:opacity-40"
              >
                <Handshake className="w-3.5 h-3.5" />
                给 {effectiveTarget?.name ?? '队友'} 打掩护 (+1 奖励骰)
              </button>
            </div>
          )}

          {/* 3. Party Split / Location Radar & Quick Tactical Polls */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1 font-medium">
                <Compass className="w-3 h-3 text-[var(--accent)]" />
                分头行动与位置速查
              </span>
              {totalLocations > 0 && (
                <span className="font-mono">
                  已探 {visitedCount}/{totalLocations} 室
                </span>
              )}
            </div>

            <div className="space-y-1">
              {partyRadar.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-1.5 rounded border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-1 text-[10px]"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        member.statusTone === 'danger'
                          ? 'bg-[var(--danger)]'
                          : member.statusTone === 'warn'
                            ? 'bg-[var(--warning)]'
                            : 'bg-emerald-400'
                      }`}
                      title={member.statusTone === 'ok' ? '状态良好' : '状态受创'}
                    />
                    <span className="font-medium text-[var(--text-main)] truncate">{member.name}</span>
                    {member.isOnline && (
                      <span className="px-1 rounded bg-emerald-500/15 text-emerald-300 text-[9px] shrink-0">
                        {member.isReady ? '已就绪' : '在线'}
                      </span>
                    )}
                    {member.hasAssist && (
                      <span className="px-1 rounded bg-amber-500/15 text-amber-300 text-[9px] shrink-0">
                        已受掩护
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[var(--text-muted)] truncate max-w-[105px] shrink-0">
                    <MapPin className="w-2.5 h-2.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate">
                      {member.sliceLabel ? `${member.sliceLabel}·` : ''}
                      {member.locationLabel}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            {/* Quick 1-click poll launchers */}
            <div className="pt-1 border-t border-[var(--border)]/60 space-y-1">
              <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Vote className="w-3 h-3 text-[var(--accent)]" />
                  一键发起战术表决
                </span>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    void sendTurn({
                      input: `全队在「${projectedState.scene.location}」迅速碰头汇合，同步各自发现并商定下一步合击路线。`
                    })
                  }
                  className="text-[var(--accent)] hover:underline cursor-pointer disabled:opacity-40"
                >
                  呼叫全队汇合
                </button>
              </div>
              <div className="grid grid-cols-1 gap-1">
                {QUICK_POLL_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleQuickPoll(idx)}
                    className="w-full text-left rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] px-2 py-1 text-[10px] text-[var(--text-main)] flex items-center justify-between gap-1 transition-colors cursor-pointer"
                  >
                    <span className="truncate">
                      <span className="text-[var(--accent)] mr-1">[{preset.badge}]</span>
                      {preset.label}
                    </span>
                    <span className="text-[9px] text-[var(--text-muted)] shrink-0">发起</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default CoopSynergyPanel;
