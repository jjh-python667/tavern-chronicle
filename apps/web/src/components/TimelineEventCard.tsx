import { Plate } from './Plate';
const trackText = (value: unknown) => String(value ?? '').replaceAll('loop_N_plus_1', '第 N+1 轮').replaceAll('loop_N', '第 N 轮');

import { memo, useState } from 'react';
import {
  Check,
  Dices,
  Edit3,
  Flame,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MapPin,
  ScrollText,
  Sparkles,
  Swords,
  Target,
  UserCheck,
  UserPlus,
  Zap
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AvatarBadge } from './AvatarBadge';
import { explainEventForBeginner } from '../utils/beginnerGuide';
import type { GameEvent, InvestigatorState } from '../types/api';

export const EventBadgeCard = memo(function EventBadgeCard({
  ev,
  isLatestTurn,
  canEdit,
  isStreaming,
  beginnerMode,
  investigators,
  seatActorId,
  onEditEvent,
  onBurnLuck,
  onPushRoll,
  onAcceptCheckRequest,
  onPreviewHandout
}: {
  ev: GameEvent;
  isLatestTurn: boolean;
  canEdit: boolean;
  isStreaming: boolean;
  beginnerMode: boolean;
  investigators: Record<string, InvestigatorState>;
  seatActorId: string | null;
  onEditEvent: (eventId: string, text: string) => Promise<boolean>;
  onBurnLuck: (payload: {
    actorId: string;
    amount: number;
    skillName: string;
    previousRoll?: number;
    requiredThreshold?: number;
  }) => void;
  onPushRoll: (skillName: string) => void;
  onAcceptCheckRequest: (skillName: string, difficulty?: string) => void;
  onPreviewHandout: (h: { title: string; caption?: string; imageDataUrl?: string | null }) => void;
}) {
  const [editingDialogue, setEditingDialogue] = useState(false);
  const [dialogueDraft, setDialogueDraft] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [showRuleHelp, setShowRuleHelp] = useState(false);
  const settledDiceIds = useAppStore((s) => s.settledDiceIds);
  const diceQueue = useAppStore((s) => s.activeDiceStage);
  const sendTurn = useAppStore((s) => s.sendTurn);
  const spendMomentum = useAppStore((s) => s.spendMomentum);
  const sendTableReaction = useAppStore((s) => s.sendTableReaction);
  const campaignState = useAppStore((s) => s.campaignState);
  const seatSession = useAppStore((s) => s.seatSession);
  const getActorInv = (actorId: string) => investigators[actorId];
  const canActForActor = (actorId: string) => !seatActorId || seatActorId === actorId;
  const p = ev.payload;
  const settling = diceQueue.some((roll) => roll.id === ev.id || roll.pairKey === ev.id) && !settledDiceIds.includes(ev.id);
  if (
    settling &&
    ['SKILL_CHECK_RESOLVED', 'SAN_CHECK_RESOLVED', 'COC_COMBAT_RESOLVED', 'DND_ATTACK_RESOLVED', 'SAVING_THROW_RESOLVED', 'DEATH_SAVE_RESOLVED', 'DICE_ROLLED'].includes(ev.eventType)
  ) {
    return (
      <div className="rule-card space-y-1">
        <div className="font-semibold text-[var(--text-main)]">{String(p.actorName ?? p.skillName ?? '掷骰')}</div>
        <div className="text-[var(--text-muted)]">骰面落定中…</div>
      </div>
    );
  }
  const beginnerNote = beginnerMode ? explainEventForBeginner(ev) : null;
  const renderBeginnerNote = () =>
    beginnerNote ? (
      <div className="pt-1">
        {showRuleHelp ? (
          <div className="rounded-lg border border-[var(--border)]/70 bg-[var(--bg-elevated)]/80 px-2.5 py-1.5 text-[11px] leading-relaxed text-[var(--text-muted)] flex items-start justify-between gap-2">
            <span>{beginnerNote}</span>
            <button
              type="button"
              onClick={() => setShowRuleHelp(false)}
              className="text-[10px] text-[var(--accent)] hover:underline shrink-0 cursor-pointer"
            >
              收起
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowRuleHelp(true)}
            className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
          >
            <HelpCircle className="w-3 h-3" />
            <span>看懂这次判定与后果</span>
          </button>
        )}
      </div>
    ) : null;

  if (ev.eventType === 'DIALOGUE_SPOKEN') {
    const rawText = String(p.text ?? '');
    const speakerInv = p.actorId ? getActorInv(String(p.actorId)) : undefined;
    return (
      <div className="chronicle-beat-in flex justify-end">
        <div className="max-w-[84%] rounded-2xl rounded-tr-sm bg-[var(--accent-soft)] border border-[var(--accent)]/40 px-4 py-2.5 text-sm leading-relaxed space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-3 text-[11px] text-[var(--accent)] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <AvatarBadge
                name={String(p.actorName ?? '调查员')}
                avatarDataUrl={speakerInv?.avatarDataUrl}
                size="xs"
              />
              <span>{String(p.actorName ?? '调查员')}</span>
            </span>
            {canEdit && !editingDialogue && (
              <button
                type="button"
                onClick={() => {
                  setDialogueDraft(rawText);
                  setEditingDialogue(true);
                }}
                className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-0.5 cursor-pointer"
                title="编辑发言内容"
              >
                <Edit3 className="w-3 h-3" />
                编辑
              </button>
            )}
          </div>
          {editingDialogue ? (
            <div className="space-y-1.5">
              <textarea
                rows={2}
                value={dialogueDraft}
                onChange={(e) => setDialogueDraft(e.target.value)}
                className="w-full min-w-[220px] rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-main)]"
              />
              <div className="flex justify-end gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setEditingDialogue(false)}
                  className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={editBusy || !dialogueDraft.trim()}
                  onClick={async () => {
                    setEditBusy(true);
                    const ok = await onEditEvent(ev.id, dialogueDraft);
                    setEditBusy(false);
                    if (ok) setEditingDialogue(false);
                  }}
                  className="px-2 py-0.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  保存
                </button>
              </div>
            </div>
          ) : (
            <div className="whitespace-pre-wrap">{rawText}</div>
          )}
        </div>
      </div>
    );
  }

  if (ev.eventType === 'SKILL_CHECK_RESOLVED') {
    const ok = Boolean(p.success);
    const isD20 = p.dieType === 'd20';
    const actorId = String(p.actorId ?? '');
    const skillName = String(p.skillName ?? '');
    const tierMap: Record<string, string> = {
      critical: isD20 ? '大成功 (Nat 20)' : '大成功',
      extreme: '极难成功',
      hard: '困难成功',
      regular: isD20 ? '检定成功' : '常规成功',
      success: '检定成功',
      failure: '失败',
      fumble: isD20 ? '大失败 (Nat 1)' : '大失败'
    };
    const mod = Number(p.modifier ?? 0);
    const rollsArr = Array.isArray(p.rolls) ? (p.rolls as number[]) : [];
    const rollNum = Number(p.roll ?? 0);
    const thresholdNum = Number(p.requiredThreshold ?? 0);
    const luckDiff = rollNum - thresholdNum;
    const actorInv = actorId ? getActorInv(actorId) : undefined;
    const canAct = !isStreaming && actorId !== '' && canActForActor(actorId);
    const showBurnLuck = !isD20 && !ok && String(p.tier) !== 'fumble' && canAct && actorInv && luckDiff > 0 && actorInv.luck >= luckDiff;
    const showPushRoll = !isD20 && !ok && String(p.tier) !== 'fumble' && canAct && !p.pushed;
    // Visual pass/fail meter (0-100 for CoC lower-is-better; 0-25 for D&D higher-is-better)
    const totalNum = Number(p.total ?? rollNum);
    const meterPassPct = isD20
      ? Math.max(8, Math.min(92, Math.round((thresholdNum / 25) * 100)))
      : Math.max(5, Math.min(95, thresholdNum));
    const meterNeedlePct = isD20
      ? Math.max(3, Math.min(97, Math.round((totalNum / 25) * 100)))
      : Math.max(2, Math.min(98, rollNum));

    return (
      <div className="chronicle-beat-in rule-card space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dices className={`w-4 h-4 ${ok ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`} />
            <span className="font-semibold text-[var(--text-main)]">
              {String(p.actorName)} · {skillName}检定
              {p.pushed ? '（孤注一掷）' : ''}
            </span>
          </div>
          <div className="font-mono font-semibold flex flex-wrap items-center gap-2">
            {isD20 ? (
              <span>
                1d20 ({String(p.roll)}) {mod >= 0 ? `+${mod}` : mod} = {String(p.total)} vs DC {String(p.requiredThreshold)}
                {rollsArr.length > 1 ? ` [${rollsArr.join(', ')}]` : ''}
              </span>
            ) : (
              <span>
                1d100 = {String(p.roll)} / ≤{String(p.requiredThreshold)}
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded-full ${
                ok ? 'bg-[var(--success)]/20 text-[var(--success)]' : 'bg-[var(--danger)]/20 text-[var(--danger)]'
              }`}
            >
              {tierMap[String(p.tier)] ?? String(p.tier)}
            </span>
          </div>
        </div>
        {/* Intuitive Visual Roll Meter: see at a glance whether the die landed in the pass zone */}
        <div
          className="space-y-0.5"
          title={
            isD20
              ? `总值 ${totalNum} 需 ≥ 目标难度 ${thresholdNum}（右侧绿色区为成功区）`
              : `骰出 ${rollNum} 需 ≤ 技能阈值 ${thresholdNum}（左侧绿色区为成功区）`
          }
        >
          <div className="relative h-2 rounded-full bg-[var(--bg-input)] border border-[var(--border)]/70 overflow-hidden">
            {isD20 ? (
              <div
                className="absolute inset-y-0 right-0 bg-[var(--success)]/35"
                style={{ width: `${Math.max(8, 100 - meterPassPct)}%` }}
              />
            ) : (
              <div
                className="absolute inset-y-0 left-0 bg-[var(--success)]/35"
                style={{ width: `${meterPassPct}%` }}
              />
            )}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-muted)]/75"
              style={{ left: `${meterPassPct}%` }}
            />
            <div
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-white shadow ${
                ok ? 'bg-[var(--success)]' : 'bg-[var(--danger)]'
              }`}
              style={{ left: `${meterNeedlePct}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
            <span>{isD20 ? '失手区' : `成功区 (≤${thresholdNum})`}</span>
            <span className="font-medium text-[var(--text-main)]">
              {isD20
                ? ok
                  ? `超出难度 +${totalNum - thresholdNum}`
                  : `还差 ${thresholdNum - totalNum} 点`
                : ok
                  ? `低于阈值 ${thresholdNum - rollNum} 点`
                  : `仅高出 ${rollNum - thresholdNum} 点`}
            </span>
            <span>{isD20 ? `成功区 (≥${thresholdNum})` : '失手区'}</span>
          </div>
        </div>
        {String(p.reason ?? '').trim() && (
          <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            行动：{String(p.reason)}
          </div>
        )}
        {typeof p.flavorLine === 'string' && p.flavorLine && (
          <div className="text-[11px] text-[var(--text-main)] leading-relaxed">{p.flavorLine}</div>
        )}
        {Array.isArray(p.consequences) && p.consequences.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {(p.consequences as { id: string; label: string }[]).map((chip) => (
              <span key={chip.id} className="px-1.5 py-0.5 rounded-full border border-[var(--border)] text-[10px] text-[var(--text-muted)]">{chip.label}</span>
            ))}
          </div>
        )}
        {isLatestTurn && !isStreaming && (p.band === 'critical' || p.band === 'fumble') && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
            <span className="text-[var(--text-muted)]">全桌起哄：</span>
            {(p.band === 'critical'
              ? [
                  { emoji: '🎉', label: '欧皇附体' },
                  { emoji: '👏', label: '漂亮！' }
                ]
              : [
                  { emoji: '💀', label: '哈哈哈哈' },
                  { emoji: '😱', label: '救命啊' }
                ]
            ).map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => sendTableReaction(btn.emoji, btn.label)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-[var(--text-main)] cursor-pointer transition-colors"
              >
                <span>{btn.emoji}</span>
                <span>{btn.label}</span>
              </button>
            ))}
          </div>
        )}
        {(() => {
          const rawOffers = Array.isArray(p.recoveryOffers)
            ? (p.recoveryOffers as { id: string; label: string; highlight?: boolean; shortfall?: number }[])
            : [];
          const liveMomentum = campaignState?.projectedState.momentum ?? 0;
          const liveOffers =
            isLatestTurn && canAct
              ? rawOffers.filter((offer) => {
                  if (offer.id === 'burn_luck') {
                    return Boolean(showBurnLuck && offer.shortfall && actorInv && actorInv.luck >= offer.shortfall);
                  }
                  if (offer.id === 'push') return Boolean(showPushRoll);
                  if (offer.id === 'spend_momentum') return liveMomentum >= 1;
                  return true;
                })
              : [];

          if (liveOffers.length > 0) {
            const hasLuckOrPush = liveOffers.some((o) => o.id === 'burn_luck' || o.id === 'push');
            return (
              <div className="space-y-1.5 pt-1.5 border-t border-[var(--border)]/50">
                <div className="flex flex-wrap items-center gap-1.5">
                  {liveOffers.map((offer) => {
                    const isBurn = offer.id === 'burn_luck';
                    const isPush = offer.id === 'push';
                    const isMom = offer.id === 'spend_momentum';
                    const toneClass = offer.highlight || isBurn
                      ? 'border-[var(--warning)]/65 bg-[var(--warning)]/15 text-[var(--warning)] hover:bg-[var(--warning)]/25 font-semibold'
                      : isPush
                        ? 'border-[var(--danger)]/60 bg-[var(--danger)]/12 text-[var(--danger)] hover:bg-[var(--danger)]/22 font-medium'
                        : isMom
                          ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 font-medium'
                          : 'border-[var(--border)] bg-[var(--bg-elevated)]/80 text-[var(--text-main)] hover:border-[var(--accent)]';
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        disabled={isStreaming}
                        onClick={() => {
                          if (isBurn && offer.shortfall) {
                            onBurnLuck({
                              actorId,
                              amount: offer.shortfall,
                              skillName,
                              previousRoll: rollNum,
                              requiredThreshold: thresholdNum
                            });
                          } else if (isPush) {
                            onPushRoll(skillName);
                          } else if (isMom) {
                            void spendMomentum(actorId, '下一次检定获得奖励骰或优势');
                          } else if (offer.id === 'ask_ally') {
                            void sendTurn({ input: '我转向同伴，请他们帮一把或先给我急救。' });
                          } else {
                            void sendTurn({ input: '我换个角度：不硬撞，改走另一条路。' });
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-9 rounded-md border text-[11px] transition-colors cursor-pointer disabled:opacity-45 ${toneClass}`}
                      >
                        {isBurn && <Flame className="w-3.5 h-3.5 shrink-0" />}
                        {isPush && <Zap className="w-3.5 h-3.5 shrink-0" />}
                        <span>{offer.label}</span>
                      </button>
                    );
                  })}
                </div>
                {beginnerMode && hasLuckOrPush && (
                  <div className="text-[10px] text-[var(--text-muted)]">
                    烧幸运：直接改判成功，但永久减少幸运值 ｜ 孤注一掷：免费重投一次，但若再次失败会招致更严重后果
                  </div>
                )}
              </div>
            );
          }

          if (rawOffers.length === 0 && isLatestTurn && (showBurnLuck || showPushRoll)) {
            return (
              <div className="space-y-1.5 pt-1 border-t border-[var(--border)]/50">
                <div className="flex flex-wrap items-center gap-2">
                  {showBurnLuck && (
                    <button
                      type="button"
                      onClick={() =>
                        onBurnLuck({
                          actorId,
                          amount: luckDiff,
                          skillName,
                          previousRoll: rollNum,
                          requiredThreshold: thresholdNum
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-9 rounded-md border border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)] hover:bg-[var(--warning)]/25 font-medium cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      烧幸运挽回 (-{luckDiff} 幸运)
                    </button>
                  )}
                  {showPushRoll && (
                    <button
                      type="button"
                      onClick={() => onPushRoll(skillName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-9 rounded-md border border-[var(--danger)]/60 bg-[var(--danger)]/15 text-[var(--danger)] hover:bg-[var(--danger)]/25 font-medium cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      孤注一掷重投
                    </button>
                  )}
                </div>
                {beginnerMode && (
                  <div className="text-[10px] text-[var(--text-muted)]">
                    烧幸运：直接改判成功，但永久减少幸运值 ｜ 孤注一掷：免费重投一次，但若再次失败会招致更严重后果
                  </div>
                )}
              </div>
            );
          }

          return null;
        })()}
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'SAN_CHECK_RESOLVED') {
    const ok = Boolean(p.success);
    return (
      <div className="rule-card space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold">
            理智检定 · {String(p.reason)} ({String(p.roll)} / {String(p.currentSan)})
          </div>
          <div className="font-mono font-semibold text-[var(--warning)]">
            {ok ? '抵抗成功' : '目睹冲击'} · SAN -{String(p.sanLoss)}
            {p.temporaryInsanityTriggered ? ' 【触发临时疯狂】' : ''}
            {p.indefiniteInsanityTriggered ? ' 【不定性疯狂】' : ''}
          </div>
        </div>
        {p.madnessSymptom ? (
          <div className="text-[11px] text-[var(--warning)] font-medium">
            临时疯狂症状：{String(p.madnessSymptom)}
          </div>
        ) : null}
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'CHECK_REQUESTED') {
    const skillName = String(p.skillName ?? '侦查');
    const difficulty = p.difficulty ? String(p.difficulty) : 'regular';
    return (
      <div className="rule-card rule-line">
        <div className="space-y-0.5">
          <div className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            KP 点名检定：{String(p.targetName ?? p.targetSeatId ?? '全员')} · {skillName}
            {difficulty !== 'regular' ? ` (${difficulty === 'hard' ? '困难' : '极难'})` : ''}
          </div>
          {Boolean(p.reason) && <div className="text-[var(--text-muted)]">{String(p.reason)}</div>}
        </div>
        <button
          type="button"
          disabled={isStreaming}
          onClick={() => onAcceptCheckRequest(skillName, difficulty)}
          className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
        >
          <Dices className="w-3.5 h-3.5" />
          立即投骰
        </button>
      </div>
    );
  }

  if (ev.eventType === 'HANDOUT_SHARED') {
    const title = String(p.title ?? '展示物');
    const caption = p.caption ? String(p.caption) : '';
    const imageDataUrl = p.imageDataUrl ? String(p.imageDataUrl) : null;
    return (
      <div className="rule-card space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[var(--info)] inline-flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" />
            KP 展示物：{title}
          </span>
          {Boolean(p.targetSeatId) && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--info)]/20 text-[var(--info)] text-[10px]">
              仅指定玩家可见
            </span>
          )}
        </div>
        {caption && <div className="text-[var(--text-main)] whitespace-pre-wrap">{caption}</div>}
        {imageDataUrl && (
          <button
            type="button"
            onClick={() => onPreviewHandout({ title, caption, imageDataUrl })}
            className="block rounded-lg overflow-hidden border border-[var(--border)] hover:border-[var(--accent)] cursor-pointer"
          >
            <img src={imageDataUrl} alt={title} className="max-h-48 object-contain bg-black/30" />
          </button>
        )}
      </div>
    );
  }

  if (ev.eventType === 'COC_COMBAT_RESOLVED') {
    const cocTierLabel: Record<string, string> = {
      critical: '大成功',
      extreme: '极难成功',
      hard: '困难成功',
      regular: '常规成功',
      failure: '失败',
      fumble: '大失败'
    };
    const won = p.winner === 'attacker';
    const counter = p.winner === 'defender' && p.defenseMode === 'fight_back';
    return (
      <div className="rule-card space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            <Swords className="inline mr-1.5 text-[var(--accent)]" size={14} />
            {String(p.actorName)} → {String(p.targetName)}
          </span>
          <span className="font-mono font-semibold text-[var(--warning)]">
            {won
              ? `命中 · 伤害 ${String(p.damage)}`
              : counter
                ? `反击命中 · 伤害 ${String(p.damage)}`
                : p.winner === 'defender'
                  ? '被闪避'
                  : '未命中'}
            {p.majorWoundTriggered ? ' · 重伤' : ''}
            {p.woundOutcome === 'dying' ? ' · 濒死' : p.woundOutcome === 'dead' ? ' · 阵亡' : p.woundOutcome === 'unconscious' ? ' · 昏迷' : ''}
          </span>
        </div>
        <div className="rule-detail">
          <span>{String(p.attackSkill)} <b>{String(p.attackRoll)}</b> · {cocTierLabel[String(p.attackTier)]}</span>
          {p.defenseMode !== 'none' && <span>
            {p.defenseMode === 'fight_back' ? '反击' : '闪避'} <b>{String(p.defenseRoll)}</b> · {cocTierLabel[String(p.defenseTier)]}
          </span>}
        </div>
        {Boolean(p.damageDetail) && <div className="text-[11px] font-mono text-[var(--text-muted)]">{String(p.damageDetail)}</div>}
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'DND_ATTACK_RESOLVED') {
    const hit = Boolean(p.hit);
    return (
      <div className="rule-card space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            <Swords className="inline mr-1.5 text-[var(--accent)]" size={14} />{String(p.actorName)} · {String(p.attackName)} → {String(p.targetName)} (AC {String(p.targetAc)})
          </span>
          <span className="font-mono font-semibold">
            1d20 ({String(p.roll)}) {Number(p.attackBonus) >= 0 ? '+' : ''}{String(p.attackBonus)} = {String(p.total)} ·{' '}
            <span className={hit ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]'}>
              {hit ? `${p.critical ? '暴击' : ''}命中 · 伤害 ${String(p.damage)}` : '未命中'}
            </span>
          </span>
        </div>
        {hit && Boolean(p.damageNotation) && <div className="rule-detail">伤害骰 <b>{String(p.damageNotation)}</b></div>}
        {p.concentrationCheckDc ? (
          <div className="text-[11px] text-[var(--warning)] font-medium">
            目标处于专注，需通过体质专注豁免（DC {String(p.concentrationCheckDc)}）
          </div>
        ) : null}
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'SAVING_THROW_RESOLVED') {
    const ok = Boolean(p.success);
    return (
      <div className="rule-card space-y-1">
        <div className="rule-line">
          <span className="font-semibold">
            {String(p.actorName)} · {String(p.ability)}豁免 (DC {String(p.dc)})
          </span>
          <span className={ok ? "font-mono text-[var(--success)]" : "font-mono text-[var(--danger)]"}>
            1d20({String(p.roll)}){Number(p.modifier) >= 0 ? `+${String(p.modifier)}` : String(p.modifier)}={String(p.total)} · {ok ? '成功' : '失败'}
          </span>
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'SPELL_CAST') {
    return (
      <div className="rule-card space-y-1">
        <div className="rule-line">
          <span className="font-semibold text-[var(--info)]">
            {String(p.actorName)} 施放 {Number(p.slotLevel) === 0 ? '戏法' : `${String(p.slotLevel)} 环`}「{String(p.spellName)}」
            {p.concentration ? '（专注）' : ''}
          </span>
          {p.remainingSlots !== null && p.remainingSlots !== undefined && (
            <span className="font-mono text-[11px] text-[var(--text-muted)]">余 {String(p.remainingSlots)} 个法术位</span>
          )}
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'DEATH_SAVE_RESOLVED') {
    const outcomeLabel: Record<string, string> = {
      revive: '自然 20 · 苏醒 (1 HP)',
      success: '成功 (+1)',
      failure: '失败 (+1)',
      crit_fail: '自然 1 · 失败 (+2)'
    };
    return (
      <div className="rule-card space-y-1">
        <div className="rule-line">
          <span className="font-semibold">{String(p.actorName)} · 死亡豁免</span>
          <span className="font-mono font-semibold text-[var(--warning)]">
            1d20 = {String(p.roll)} · {outcomeLabel[String(p.outcome)] ?? String(p.outcome)}
          </span>
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'HEALING_APPLIED') {
    const modes: Record<string, string> = { first_aid: '急救', medicine: '医学', potion: '药水', spell: '法术治疗' };
    return (
      <div className="rule-card space-y-1">
        <div className="rule-line">
          <span className="font-semibold text-[var(--success)]">
            {String(p.actorName)} → {String(p.targetName)} · {modes[String(p.mode)] ?? String(p.mode)}
          </span>
          <span className="font-mono font-semibold text-[var(--success)]">
            {p.stabilizeOnly ? '伤势已稳定' : `+${String(p.amount)} HP${p.stabilized ? ' · 已稳定伤势' : ''}`}
          </span>
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'SKILLS_GROWN') {
    const list = Array.isArray(p.results)
      ? (p.results as Array<{ skillName: string; before: number; after: number; checkRoll: number; improved: boolean; gain: number }>)
      : [];
    return (
      <div className="rule-card space-y-1">
        <div className="font-semibold text-[var(--accent)]">{String(p.actorName)} · 幕间技能成长</div>
        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          {list.map((r) => (
            <span key={r.skillName} className="px-2 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border)]">
              {r.skillName}({r.checkRoll}): {r.improved ? `${r.before}→${r.after} (+${r.gain})` : `${r.before} 未提升`}
            </span>
          ))}
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'REST_TAKEN') {
    return (
      <div className="rule-card space-y-1">
        <div className="rule-line">
          <span className="font-semibold text-[var(--success)]">
            {String(p.actorName)} 完成{p.kind === 'long' ? '长休' : '短休'}
          </span>
          <span className="font-mono text-[11px]">
            回复 {String(p.hpRestored ?? 0)} HP{p.slotsRestored ? ' · 法术位已回满' : ''}
          </span>
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'CONDITION_UPDATED') {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs text-[var(--text-muted)]">
        {String(p.actorName)} {p.op === 'add' ? '附加状态' : '解除状态'}：「{String(p.condition)}」
      </div>
    );
  }

  if (ev.eventType === 'LUCK_BURNED') {
    return (
      <div className="rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-3.5 py-2 text-xs space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[var(--warning)] font-medium">
            <Flame className="w-3.5 h-3.5" />
            {String(p.actorName)} 消耗 {String(p.amount)} 点幸运挽回「{String(p.skillName)}」检定
          </span>
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'SCENE_CHANGED') {
    return (
      <div className="chronicle-beat-in py-1 flex items-center gap-3 text-xs text-[var(--text-muted)]">
        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent" />
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[var(--accent)]/40 bg-[var(--bg-panel)] shadow-xs">
          <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
          <strong className="font-chronicle text-[var(--text-main)]">{String(p.location)}</strong>
          <span className="opacity-80">· {String(p.time)}</span>
        </span>
        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent" />
      </div>
    );
  }

  if (ev.eventType === 'INITIATIVE_UPDATED') {
    const init = (p.initiative ?? {}) as { active?: boolean; round?: number; entries?: unknown[] };
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs flex items-center gap-2 text-[var(--text-muted)]">
        <Swords className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>
          {init.active
            ? `战斗先攻已更新 · 第 ${init.round ?? 1} 轮（共 ${init.entries?.length ?? 0} 位参战单位）`
            : '战斗先攻阶段已结束'}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'INVESTIGATOR_UPDATED') {
    return (
      <div className="rounded-xl border border-[var(--info)]/40 bg-[var(--info)]/10 px-3.5 py-2 text-xs flex items-center gap-2">
        <UserCheck className="w-3.5 h-3.5 text-[var(--info)]" />
        <span>{String(p.summary ?? '角色卡属性与随身物品已更新')}</span>
      </div>
    );
  }

  if (ev.eventType === 'SUMMARY_UPDATED') {
    return (
      <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3.5 py-2 text-xs flex items-center gap-2">
        <ScrollText className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>已更新长团剧情纪要（可在左侧面板查看）</span>
      </div>
    );
  }

  if (ev.eventType === 'ITEM_USED') {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs space-y-1">
        <div className="font-semibold text-[var(--text-main)]">道具 · {String(p.itemName ?? '')}</div>
        <div className="text-[var(--text-main)] leading-relaxed">{String(p.summary ?? '')}</div>
        <div className="text-[var(--text-muted)]">剩余 {String(p.usesAfter ?? 0)} 次{p.allyAid ? ' · 羁绊 +1' : ''}</div>
      </div>
    );
  }

  if (ev.eventType === 'DEDUCTION_SOLVED' || ev.eventType === 'DEDUCTION_MISSED') {
    const solved = ev.eventType === 'DEDUCTION_SOLVED';
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs space-y-1">
        <div className="font-semibold" style={{ color: solved ? 'var(--success)' : 'var(--text-main)' }}>
          {solved ? '推理成立' : '推理未中'}{solved ? ` · ${String(p.title ?? '')}` : ''}
        </div>
        <div className="text-[var(--text-main)] leading-relaxed">{solved ? String(p.summary ?? '') : String(p.note ?? '这几条线索还对不上。')}</div>
      </div>
    );
  }

  if (ev.eventType === 'CLUE_REVEALED') {
    return (
      <div className="chronicle-beat-in rounded-xl border border-amber-400/50 bg-gradient-to-r from-amber-500/12 via-[var(--bg-panel)] to-[var(--bg-panel)] px-3.5 py-2.5 text-xs space-y-1 shadow-xs">
        <div className="font-semibold text-[var(--accent)] flex flex-wrap items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5" />
          <span>✦ 发现关键线索：{String(p.title)}</span>
          <Plate clueId={String(p.clueId)}/>
          {Boolean(p.failForward) && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)] text-[10px]">
              带代价强行获取
            </span>
          )}
        </div>
        <div className="text-[var(--text-main)]/90 leading-relaxed">{String(p.summary)}</div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'TRUTH_BREACH_DETECTED') {
    return (
      <div className="rounded-xl border-2 border-[var(--danger)] bg-[var(--danger)]/12 px-3.5 py-2.5 text-xs font-mono space-y-1 shadow-xs">
        <div className="font-bold text-[var(--danger)] flex flex-wrap items-center justify-between gap-2">
          <span>[底层物理校验 · 不可覆写]</span>
          <span>{String(p.title ?? '异常读数')}</span>
        </div>
        <div className="text-[var(--text-main)] leading-relaxed">{String(p.message ?? '').replace(/^PHYSICAL AUDIT:\s*/, '')}</div>
      </div>
    );
  }

  if (ev.eventType === 'ANCHOR_ITEM_DEPOSITED' || ev.eventType === 'ANCHOR_ITEM_CLAIMED') {
    const deposited = ev.eventType === 'ANCHOR_ITEM_DEPOSITED';
    return (
      <div className="rule-card rule-line">
        <span className="font-semibold text-[var(--accent)]">
          {deposited ? '📮 跨轨传输存入' : '📦 跨轨传输取走'} · {String(p.itemName ?? '')}
        </span>
        <span className="text-[var(--text-muted)]">
          {String(p.actorName ?? '')}
          {deposited && p.fromSliceId ? ` (${trackText(p.fromSliceId)})` : ''}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'PARTNER_RADIO_RELAYED') {
    return (
      <div className="rounded-xl border border-[var(--info)]/45 bg-[var(--info)]/10 px-3.5 py-2.5 text-xs space-y-1">
        <div className="font-semibold text-[var(--info)] flex flex-wrap items-center justify-between gap-2">
          <span>📻 跨轨对讲机通信 · {String(p.partnerName ?? '跨轨搭档')}</span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {trackText(p.fromSliceId)} ↔ {trackText(p.targetSliceId)}
          </span>
        </div>
        <div className="text-[var(--text-muted)]">「{String(p.message ?? '')}」</div>
        <div className="text-[var(--text-main)] leading-relaxed">{trackText(p.reply)}</div>
      </div>
    );
  }

  if (ev.eventType === 'PUNCH_CARD_RECORDED') {
    return (
      <div className="rule-card rule-line">
        <span className="font-semibold text-[var(--accent)]">
          🔖 已打孔留存校验快照 · {String(p.title ?? p.clueId ?? '')}
        </span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">{String(p.recordedHash ?? '')}</span>
      </div>
    );
  }

  if (ev.eventType === 'ECHO_RESONANCE_TRIGGERED') {
    const costAmt = Number(p.costAmount ?? 0);
    return (
      <div className="rounded-xl border border-[var(--accent)]/55 bg-[var(--accent-soft)]/35 px-3.5 py-2.5 text-xs space-y-1">
        <div className="font-semibold text-[var(--accent)] flex items-center justify-between gap-2">
          <span>⚡ 线索残响共鸣 · {String(p.title ?? '')}</span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {costAmt > 0 ? `消耗 ${costAmt} ${String(p.costStat ?? '')}` : '免费触发'}
          </span>
        </div>
        <div className="text-[var(--text-main)] leading-relaxed">{String(p.resonanceHint ?? '')}</div>
      </div>
    );
  }

  if (ev.eventType === 'CLOCK_ADVANCED') {
    return (
      <div className="rule-card space-y-1">
        <div className="rule-line">
          <span className="font-semibold text-[var(--warning)]">
            进度时钟 · {String(p.title ?? p.clockId)}
          </span>
          <span className="font-mono font-semibold text-[var(--warning)]">
            {String(p.current ?? 0)} / {String(p.max ?? 4)}
            {p.reason ? ` (${String(p.reason)})` : ''}
          </span>
        </div>
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'NPC_ATTITUDE_UPDATED') {
    const attitudeMap: Record<string, string> = {
      hostile: '敌对',
      wary: '警惕',
      neutral: '中立',
      friendly: '友善',
      trusted: '信任'
    };
    return (
      <div className="rule-card rule-line">
        <span className="font-semibold text-[var(--info)]">
          NPC 态度变化 · {String(p.name ?? p.npcId)}
        </span>
        <span className="font-mono text-[var(--text-main)]">
          → {attitudeMap[String(p.attitude)] ?? String(p.attitude)}
          {p.reason ? `（${String(p.reason)}）` : ''}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'PRIVATE_MESSAGE_SENT') {
    return (
      <div className="rule-card space-y-1">
        <div className="font-semibold text-[var(--info)] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            私聊密语 · {String(p.senderName ?? '成员')} → {String(p.targetName ?? '对象')}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--info)]/20">仅双方与 GM 可见</span>
        </div>
        <div className="whitespace-pre-wrap text-[var(--text-main)]">{String(p.text ?? '')}</div>
      </div>
    );
  }

  if (ev.eventType === 'GM_NARRATION_PUBLISHED') {
    return (
      <div className="rounded-2xl border border-[var(--accent)]/50 bg-[var(--bg-panel)] p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b border-[var(--border)]/60">
          <span className="font-semibold text-[var(--accent)]">
            KP 主持人叙事 · {String(p.authorName ?? '主持人')}
          </span>
          {p.targetSeatId ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)] text-[10px]">
              <Lock className="w-3 h-3" />
              仅指定席位可见
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">全桌公开</span>
          )}
        </div>
        <div className="font-chronicle text-[15px] leading-7 whitespace-pre-wrap text-[var(--text-main)]">
          {String(p.text ?? '')}
        </div>
      </div>
    );
  }

  if (ev.eventType === 'INVESTIGATOR_ADDED') {
    const inv = (p.investigator ?? {}) as { name?: string; occupation?: string };
    return (
      <div className="rounded-xl border border-[var(--info)]/40 bg-[var(--info)]/10 px-3.5 py-2 text-xs flex items-center gap-2">
        <UserPlus className="w-3.5 h-3.5 text-[var(--info)]" />
        <span>
          新调查员入团：<strong>{String(inv.name ?? '新调查员')}</strong>
          {inv.occupation ? `（${String(inv.occupation)}）` : ''}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'GM_SECRET_RECORDED' || ev.visibility === 'gm_only') {
    return (
      <div className="rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-3.5 py-2 text-xs flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[var(--warning)] font-medium">
          <Lock className="w-3.5 h-3.5" />
          GM 暗骰 / 秘密笔记：{String(p.title ?? p.label ?? '私密事件')}
        </span>
        <span className="font-mono text-[var(--text-muted)]">
          {p.total !== undefined ? `${String(p.notation)} = ${String(p.total)}` : String(p.content ?? '')}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'DICE_ROLLED') {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5">
          <Dices className="w-3.5 h-3.5 text-[var(--accent)]" />
          {String(p.label ?? '投骰')}
        </span>
        <span className="font-mono font-semibold text-[var(--accent)]">
          {String(p.notation)} = {String(p.total)} (骰面 {JSON.stringify(p.rolls)})
        </span>
      </div>
    );
  }

  if (ev.eventType === 'STAT_CHANGED') {
    const delta = Number(p.delta ?? 0);
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs flex items-center justify-between">
        <span>
          状态变更：{String(p.stat).toUpperCase()} {p.reason ? `(${String(p.reason)})` : ''}
        </span>
        <span className={`font-mono font-semibold ${delta >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
          {delta >= 0 ? `+${delta}` : delta}
        </span>
      </div>
    );
  }

  if (ev.eventType === 'FACT_ESTABLISHED') {
    return (
      <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3.5 py-2 text-xs flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>已确认正史：{String(p.fact)}</span>
      </div>
    );
  }

  if (ev.eventType === 'DESTINY_CARD_DRAWN' || ev.eventType === 'DESTINY_REVEALED') {
    const isRevealedEvent = ev.eventType === 'DESTINY_REVEALED';
    const tone = String(p.kind ?? p.tone ?? 'twist');
    const toneClass =
      tone === 'boon'
        ? 'border-emerald-500/50 bg-emerald-500/10'
        : tone === 'hazard' || tone === 'encounter'
          ? 'border-rose-500/50 bg-rose-500/10'
          : 'border-violet-500/50 bg-violet-500/10';
    const headingClass =
      tone === 'boon'
        ? 'text-[var(--success)]'
        : tone === 'hazard' || tone === 'encounter'
          ? 'text-[var(--danger)]'
          : 'text-[var(--accent)]';
    return (
      <div className={`destiny-arrive rounded-xl border px-3.5 py-2.5 text-xs space-y-1.5 shadow-sm text-[var(--text-main)] ${toneClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`font-bold inline-flex items-center gap-1.5 ${headingClass}`}>
            <Sparkles className="w-3.5 h-3.5" />
            {isRevealedEvent ? '🔓 命运揭晓' : '🃏 命运事件卡'} · {String(p.title ?? '命运转折')}
          </span>
          {Boolean(p.effectSummary ?? p.subtitle) && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border)]/70 font-mono text-[10px] text-[var(--text-muted)]">
              {String(p.effectSummary ?? p.subtitle)}
            </span>
          )}
        </div>
        {Boolean(p.summary) && (
          <div className="text-[var(--text-main)] leading-relaxed">{String(p.summary)}</div>
        )}
        {Boolean(p.description) && (
          <div className="text-[var(--text-main)] leading-relaxed">{String(p.description)}</div>
        )}
        {(() => {
          const openDestiny = campaignState?.projectedState.openDestiny ?? null;
          const cardId = String(p.cardId ?? '');
          const isOpenCard = Boolean(openDestiny && cardId && openDestiny.cardId === cardId);
          const isHiddenUnrevealed = isOpenCard && Boolean(openDestiny?.hidden && !openDestiny?.revealed);
          const isGmHost = !seatSession;
          const fallbackActorId =
            seatSession?.seat.actorId ??
            Object.values(campaignState?.projectedState.investigators ?? {}).find((i) => !i.isEnemy)?.id ??
            '';
          const targetActorId = String(p.actorId ?? '') || fallbackActorId;
          const targetInv = targetActorId ? getActorInv(targetActorId) : undefined;
          const canActDestiny = !isStreaming && (isGmHost || !targetActorId || canActForActor(targetActorId));
          const liveMomentum = campaignState?.projectedState.momentum ?? 0;
          const isCoc = campaignState?.campaign.rulesetPackId !== 'dnd5e-subset';
          const canSpendMomentum = liveMomentum >= 1;
          const canSpendLuck = isCoc && Boolean(targetInv && targetInv.luck >= 5);
          const choices = Array.isArray(p.choices)
            ? (p.choices as { id: string; label: string; skill: string; odds: string; cost: string; payoff: string }[])
            : [];

          if (isHiddenUnrevealed && isGmHost) {
            return (
              <div className="pt-1.5 border-t border-[var(--border)]/50 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--text-muted)]">
                  🔒 暗伏命运（玩家端仅见氛围低语，尚未揭晓）
                </span>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    void sendTurn({
                      directCommand: { actionType: 'REVEAL_DESTINY_EVENT', seatRole: 'gm', payload: {} }
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-9 rounded-lg border border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  公开揭晓暗命运
                </button>
              </div>
            );
          }

          if (p.hidden === true && !isRevealedEvent && isOpenCard && openDestiny?.revealed) {
            return (
              <div className="pt-1 text-[11px] text-[var(--text-muted)]">
                该暗命运已在下方公开揭晓。
              </div>
            );
          }

          if (choices.length === 0) return null;

          if (!isOpenCard) {
            return (
              <div className="pt-1 text-[11px] text-[var(--text-muted)]">
                该命运事件已结案或已被改写。
              </div>
            );
          }

          return (
            <div className="space-y-2 pt-1.5 border-t border-[var(--border)]/50">
              <div className="flex flex-col gap-1.5">
                {choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={!canActDestiny}
                    onClick={() =>
                      void sendTurn({
                        directCommand: {
                          actionType: 'RESOLVE_DESTINY_CHOICE', seatRole: isGmHost ? 'gm' : 'player',
                          payload: { choiceId: choice.id, ...(targetActorId ? { actorId: targetActorId } : {}) }
                        }
                      })
                    }
                    className="text-left rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)]/85 px-3 py-2 min-h-11 hover:border-[var(--accent)] transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <span className="font-semibold text-[var(--text-main)]">{choice.label}</span>
                    <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                      {choice.skill} · {choice.odds} · 代价：{choice.cost} · 收益：{choice.payoff}
                    </span>
                  </button>
                ))}
              </div>
              {openDestiny?.intervened ? (
                <div className="text-[11px] text-[var(--text-muted)]">
                  本张命运卡已改写过一次，请从上方抉择分支中选择应对方式。
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={!canActDestiny || !canSpendMomentum}
                    onClick={() =>
                      void sendTurn({
                        directCommand: {
                          actionType: 'INTERVENE_DESTINY', seatRole: isGmHost ? 'gm' : 'player',
                          payload: { payWith: 'momentum', ...(targetActorId ? { actorId: targetActorId } : {}) }
                        }
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-9 rounded-md border border-[var(--accent)]/55 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 text-[11px] font-medium cursor-pointer disabled:opacity-40"
                    title={canSpendMomentum ? '消耗 1 点团队势头重抽一张命运卡' : '团队势头不足（需 ≥ 1）'}
                  >
                    消耗 1 点势头改写命运
                  </button>
                  {isCoc && (
                    <button
                      type="button"
                      disabled={!canActDestiny || !canSpendLuck}
                      onClick={() =>
                        void sendTurn({
                          directCommand: {
                            actionType: 'INTERVENE_DESTINY', seatRole: isGmHost ? 'gm' : 'player',
                            payload: { payWith: 'luck', ...(targetActorId ? { actorId: targetActorId } : {}) }
                          }
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-9 rounded-md border border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)] hover:bg-[var(--warning)]/25 text-[11px] font-medium cursor-pointer disabled:opacity-40"
                      title={canSpendLuck ? '消耗 5 点个人幸运重抽一张命运卡' : '个人幸运不足 5 点'}
                    >
                      消耗 5 点幸运改写命运
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })()}
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'DESTINY_ATMOSPHERE') {
    return (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--text-main)]">
        <span className="font-semibold text-[var(--accent)] mr-1.5">命运低语</span>
        {String(p.line ?? '空气沉了一沉。')}
      </div>
    );
  }

  if (ev.eventType === 'DESTINY_CHOICE_RESOLVED') {
    return (
      <div className="destiny-arrive rounded-xl border border-[var(--accent)]/55 bg-[var(--accent-soft)]/35 px-3.5 py-2.5 text-xs text-[var(--text-main)] space-y-1">
        <div className="font-semibold text-[var(--accent)]">
          命运已决 · {String(p.title ?? '')}
        </div>
        <div>{String(p.description ?? p.choiceLabel ?? '')}</div>
        {typeof p.flavorLine === 'string' && <div className="text-[var(--text-muted)]">{p.flavorLine}</div>}
      </div>
    );
  }

  if (ev.eventType === 'MOMENTUM_SPENT') {
    return (
      <div className="rounded-xl border border-[var(--warning)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-main)] font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            🔥 {String(p.actorName ?? '调查员')} 燃放了 1 点团队势头
          </span>
          <span className="font-mono text-[11px]">
            剩余势头 {String(p.remainingMomentum ?? 0)}/3
          </span>
        </div>
        <div className="text-[var(--text-muted)]">效果：{String(p.purpose ?? '下一次关键检定获得 +1 奖励骰 / 优势')}</div>
        {renderBeginnerNote()}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-muted)]">
      [{ev.eventType}] {JSON.stringify(p)}
    </div>
  );
});
