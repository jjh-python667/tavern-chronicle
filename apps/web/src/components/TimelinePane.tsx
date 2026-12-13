import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Bot,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Dices,
  Edit3,
  Flame,
  GitBranch,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MapPin,
  Map as MapIcon,
  Megaphone,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  RefreshCw,
  ScrollText,
  Send,
  Sparkles,
  Square,
  Swords,
  Target,
  UserCheck,
  UserPlus,
  Vote,
  WifiOff,
  X,
  Zap
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { AmbientControl } from './AmbientControl';
import { AvatarBadge } from './AvatarBadge';
import { ClockDial } from './ClockDial';
import { DiceStageOverlay } from './DiceStageOverlay';
import { ExplorationMap } from './ExplorationMap';
import { PartyPollBar } from './PartyPollBar';
import { TacticalTable } from './TacticalTable';
import { TutorialQuestHud } from './TutorialQuestHud';
import { ChronicleProse } from './ChronicleProse';
import { buildBeginnerActionOptions, explainEventForBeginner } from '../utils/beginnerGuide';
import { compressImageFileToDataUrl } from '../utils/imageCompress';
import type { GameEvent, InvestigatorState } from '../types/api';

function EventBadgeCard({
  ev,
  canEdit,
  isStreaming,
  beginnerMode,
  getActorInv,
  canActForActor,
  onEditEvent,
  onBurnLuck,
  onPushRoll,
  onAcceptCheckRequest,
  onPreviewHandout
}: {
  ev: GameEvent;
  canEdit: boolean;
  isStreaming: boolean;
  beginnerMode: boolean;
  getActorInv: (actorId: string) => InvestigatorState | undefined;
  canActForActor: (actorId: string) => boolean;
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
  const p = ev.payload;
  const beginnerNote = beginnerMode ? explainEventForBeginner(ev) : null;
  const renderBeginnerNote = () =>
    beginnerNote ? (
      <div className="pt-1.5 mt-1 border-t border-[var(--border)]/50 text-[11px] leading-relaxed text-[var(--text-muted)]">
        {beginnerNote}
      </div>
    ) : null;

  if (ev.eventType === 'DIALOGUE_SPOKEN') {
    const rawText = String(p.text ?? '');
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[var(--accent-soft)] border border-[var(--accent)]/40 px-4 py-2.5 text-sm leading-relaxed space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-[11px] text-[var(--accent)] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <AvatarBadge name={String(p.actorName ?? '调查员')} size="xs" />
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

    return (
      <div className="rule-card space-y-2">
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
              className={`px-2 py-0.5 rounded ${
                ok ? 'bg-[var(--success)]/20 text-[var(--success)]' : 'bg-[var(--danger)]/20 text-[var(--danger)]'
              }`}
            >
              {tierMap[String(p.tier)] ?? String(p.tier)}
            </span>
          </div>
        </div>
        {String(p.reason ?? '').trim() && (
          <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            行动：{String(p.reason)}
          </div>
        )}
        {(showBurnLuck || showPushRoll) && (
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)] hover:bg-[var(--warning)]/25 font-medium cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5" />
                  烧幸运挽回 (-{luckDiff} 幸运)
                </button>
              )}
              {showPushRoll && (
                <button
                  type="button"
                  onClick={() => onPushRoll(skillName)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--danger)]/60 bg-[var(--danger)]/15 text-[var(--danger)] hover:bg-[var(--danger)]/25 font-medium cursor-pointer"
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
        )}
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
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs flex flex-wrap items-center justify-center gap-2 text-[var(--text-muted)]">
        <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>
          场景切换：<strong className="text-[var(--text-main)]">{String(p.location)}</strong> · {String(p.time)} · 氛围：
          {String(p.tension)}
        </span>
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

  if (ev.eventType === 'CLUE_REVEALED') {
    return (
      <div className="rule-card space-y-0.5">
        <div className="font-semibold text-[var(--info)] flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5" />
          线索公开：{String(p.title)}
        </div>
        <div className="text-[var(--text-muted)]">{String(p.summary)}</div>
        {renderBeginnerNote()}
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

  if (ev.eventType === 'DESTINY_CARD_DRAWN') {
    const tone = String(p.tone ?? 'twist');
    const toneClass =
      tone === 'boon'
        ? 'border-emerald-400/55 bg-emerald-500/10 text-emerald-300'
        : tone === 'hazard'
          ? 'border-rose-400/55 bg-rose-500/10 text-rose-300'
          : 'border-violet-400/55 bg-violet-500/10 text-violet-300';
    return (
      <div className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1 shadow-sm ${toneClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            🃏 命运事件卡 · {String(p.title ?? '命运转折')}
          </span>
          {Boolean(p.effectSummary) && (
            <span className="px-2 py-0.5 rounded-full bg-black/25 font-mono text-[10px]">
              {String(p.effectSummary)}
            </span>
          )}
        </div>
        {Boolean(p.summary) && (
          <div className="text-[var(--text-main)] leading-relaxed">{String(p.summary)}</div>
        )}
        {renderBeginnerNote()}
      </div>
    );
  }

  if (ev.eventType === 'MOMENTUM_SPENT') {
    return (
      <div className="rounded-xl border border-amber-400/55 bg-amber-500/12 px-3.5 py-2 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-amber-300 font-semibold">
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
}

export function TimelinePane({
  leftRailOpen = false,
  rightRailOpen = false,
  onToggleLeftRail,
  onToggleRightRail,
  onOpenRightBranchTab,
  onOpenRecap,
  onOpenModules
}: {
  leftRailOpen?: boolean;
  rightRailOpen?: boolean;
  onToggleLeftRail?: () => void;
  onToggleRightRail?: () => void;
  onOpenRightBranchTab?: () => void;
  onOpenRecap?: () => void;
  onOpenModules?: () => void;
} = {}) {
  const {
    campaignState,
    viewMode,
    seatSession,
    isStreaming,
    streamingText,
    streamingEvents,
    remoteStreamingText,
    wsStatus,
    turnSpotlight,
    tableReactions,
    setTurnSpotlight,
    errorBanner,
    gmDraft,
    isDrafting,
    beginnerMode,
    activePoll,
    typingMembers,
    sendTyping,
    abortActiveStream,
    clearError,
    clearGmDraft,
    sendTurn,
    swipeRevision,
    selectNarration,
    forkBranch,
    requestGmDraft,
    publishGmNarration,
    requestCheck,
    shareHandout,
    changeScene,
    burnLuck,
    editNarration,
    editEventText
  } = useAppStore();
  const [mapOpen, setMapOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [pollComposerOpen, setPollComposerOpen] = useState(false);
  const [input, setInput] = useState('');
  const [whisperTargetSeatId, setWhisperTargetSeatId] = useState('');
  const [gmHint, setGmHint] = useState('');
  const [gmText, setGmText] = useState('');
  const [gmTargetSeatId, setGmTargetSeatId] = useState('');

  // Phase 3 & P0/P1 Layout Controls
  const [kpExpanded, setKpExpanded] = useState(false);
  const [openTurnMenuId, setOpenTurnMenuId] = useState<string | null>(null);
  const [kpTab, setKpTab] = useState<'draft' | 'check' | 'handout'>('draft');
  const [reqTargetSeatId, setReqTargetSeatId] = useState('all');
  const [reqSkillName, setReqSkillName] = useState('侦查');
  const [reqDifficulty, setReqDifficulty] = useState<'regular' | 'hard' | 'extreme'>('regular');
  const [reqReason, setReqReason] = useState('');

  const [handoutTitle, setHandoutTitle] = useState('');
  const [handoutCaption, setHandoutCaption] = useState('');
  const [handoutTargetSeatId, setHandoutTargetSeatId] = useState('');
  const [handoutImageDataUrl, setHandoutImageDataUrl] = useState<string | null>(null);
  const [handoutError, setHandoutError] = useState<string | null>(null);
  const [lightboxHandout, setLightboxHandout] = useState<{
    title: string;
    caption?: string;
    imageDataUrl?: string | null;
  } | null>(null);

  const [sceneEditorOpen, setSceneEditorOpen] = useState(false);
  const [sceneLocation, setSceneLocation] = useState('');
  const [sceneTime, setSceneTime] = useState('');
  const [sceneTension, setSceneTension] = useState('平静');
  const [sceneBackdrop, setSceneBackdrop] = useState<string | null | undefined>(undefined);

  const [editingNarrationId, setEditingNarrationId] = useState<string | null>(null);
  const [editingNarrationText, setEditingNarrationText] = useState('');
  const [narrationSaveBusy, setNarrationSaveBusy] = useState(false);

  const [isNearBottom, setIsNearBottom] = useState(true);
  const [beginnerTipsDismissed, setBeginnerTipsDismissed] = useState(false);
  const [selectedBeginnerOptId, setSelectedBeginnerOptId] = useState<string | null>(null);
  const nearBottomRef = useRef(true);
  const typingIdleRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    nearBottomRef.current = true;
    setIsNearBottom(true);
    bottomRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    if (nearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [campaignState?.timeline.length, streamingText, streamingEvents.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(44, Math.min(el.scrollHeight, 144))}px`;
  }, [input]);

  useEffect(() => {
    if (gmDraft) {
      setGmText(gmDraft.draftText);
      setKpExpanded(true);
    }
  }, [gmDraft]);


  useEffect(() => {
    if (!openTurnMenuId && !lightboxHandout) return;
    const onPointerDown = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest('[data-turn-menu]')) {
        setOpenTurnMenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.isComposing) {
        if (lightboxHandout) setLightboxHandout(null);
        else setOpenTurnMenuId(null);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openTurnMenuId, lightboxHandout]);

  useEffect(() => {
    return () => {
      if (typingIdleRef.current !== null) clearTimeout(typingIdleRef.current);
    };
  }, []);

  if (!campaignState) {
    return <main className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)]">正在加载战役时间线...</main>;
  }

  const { campaign, branches, timeline, activeBranch, seats, projectedState } = campaignState;
  const gmSeat = seats.find((s) => s.role === 'gm');
  const selfSeatId = seatSession?.seat.id ?? gmSeat?.id ?? '';
  const whisperCandidates = seats.filter((s) => s.id !== selfSeatId);
  const showHumanGmCopilot = !seatSession && viewMode === 'gm_debug';
  const playerTargetSeats = seats.filter((s) => s.role === 'player' || s.role === 'ai_npc');
  const getActorInv = (actorId: string) => projectedState.investigators[actorId];
  const canActForActor = (actorId: string) => !seatSession || seatSession.seat.actorId === actorId;
  const acceptCheckRequest = (skillName: string, difficulty?: string) => {
    const diffFlag = difficulty === 'hard' ? ' 困难' : difficulty === 'extreme' ? ' 极难' : '';
    void sendTurn({ input: `/rc ${skillName}${diffFlag}` });
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || isStreaming) return;
    if (whisperTargetSeatId) {
      const target = seats.find((s) => s.id === whisperTargetSeatId);
      if (target) {
        const ok = await sendTurn({
          directCommand: {
            actionType: 'WHISPER',
            seatRole: !seatSession && (campaign.mode === 'human_gm' || viewMode === 'gm_debug') ? 'gm' : 'player',
            payload: {
              senderSeatId: 'self',
              senderName: 'self',
              targetSeatId: target.id,
              targetName: target.name,
              text
            }
          }
        });
        if (ok) setInput('');
        return;
      }
    }
    const ok = await sendTurn({ input: text });
    if (ok) setInput('');
  };

  const isDnd = campaign.rulesetPackId === 'dnd5e-subset';
  const selfActorId = seatSession?.seat.actorId ?? Object.keys(projectedState.investigators)[0] ?? null;
  const beginnerOptions = beginnerMode ? buildBeginnerActionOptions(campaignState, selfActorId) : [];
  const selectedBeginnerOpt = selectedBeginnerOptId
    ? beginnerOptions.find((o) => o.id === selectedBeginnerOptId) ?? null
    : null;
  const publicClocks = (projectedState.clocks ?? []).filter((c) => c.visibility === 'public');
  const singlePublicClock = publicClocks.length === 1 ? publicClocks[0] : null;
  const didFirstAction = timeline.length > 1;
  const didFirstCheck = timeline.some((t) =>
    t.events.some((e) =>
      [
        'SKILL_CHECK_RESOLVED',
        'SAN_CHECK_RESOLVED',
        'COC_COMBAT_RESOLVED',
        'DND_ATTACK_RESOLVED',
        'SAVING_THROW_RESOLVED',
        'DICE_ROLLED'
      ].includes(e.eventType)
    )
  );
  const foundFirstClue = projectedState.discoveredClues.length > 0;
  const showBeginnerStrip = beginnerMode && !beginnerTipsDismissed && !(didFirstAction && didFirstCheck && foundFirstClue);
  const notifyTyping = (nextText: string) => {
    if (typingIdleRef.current !== null) {
      clearTimeout(typingIdleRef.current);
      typingIdleRef.current = null;
    }
    if (nextText.trim().length > 0) {
      sendTyping(true);
      typingIdleRef.current = window.setTimeout(() => {
        sendTyping(false);
        typingIdleRef.current = null;
      }, 2500);
    } else {
      sendTyping(false);
    }
  };
  const quickChips = isDnd
      ? [
          { label: '/rc 察觉', run: '/rc 察觉' },
          { label: '/atk', insert: '/atk 武器攻击 +4 1d8+2 AC12 ' },
          { label: '/save', insert: '/save 敏捷 12 ' },
          { label: '/cast', insert: '/cast 1 ' },
          { label: '/rest', insert: '/rest short 1 ' },
          { label: '/rc 调查', run: '/rc 调查' },
          { label: '/rc 隐匿 优势', run: '/rc 隐匿 优势' },
          { label: '/r 1d20', run: '/r 1d20' },
          { label: '/fact ', insert: '/fact ' }
        ]
      : [
          { label: '/rc 侦查', run: '/rc 侦查' },
          { label: '/atk', insert: '/atk ' },
          { label: '/heal', insert: '/heal 急救 ' },
          { label: '/grow', insert: '/grow ' },
          { label: '/rc 聆听', run: '/rc 聆听' },
          { label: '/sc 1/1d6', run: '/sc 1/1d6 面对未知异常' },
          { label: '/r 1d100', run: '/r 1d100' },
          { label: '/fact ', insert: '/fact ' }
        ];

  const useQuickCommand = (chip: typeof quickChips[number]) => {
    if (chip.run) {
      void sendTurn({ input: chip.run });
    } else if (chip.insert) {
      const prefix = chip.insert;
      setInput(prev => prev.startsWith(prefix) ? prev : prefix + prev);
      textareaRef.current?.focus();
    }
  };

  return (
    <main className="relative flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--bg-app)]">
      {/* Unified Single-Row Scene Header & Rail Toggles */}
      <div className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-panel)]/90 px-3 sm:px-5 py-1.5">
        <div className="scene-toolbar max-w-[780px] mx-auto flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
            {onToggleLeftRail && (
              <button
                type="button"
                onClick={onToggleLeftRail}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 ${
                  leftRailOpen
                    ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title="展开或收起左侧资料栏（世界书 / 线索 / 纪要）"
              >
                <PanelLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">资料</span>
              </button>
            )}
            <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 hidden sm:inline" />
            <span
              className="font-semibold text-[var(--text-main)] truncate min-w-[72px]"
              title={`${projectedState.scene.location} · ${projectedState.scene.time} · ${projectedState.scene.tension}`}
            >
              {projectedState.scene.location}
            </span>
            <span className="px-1.5 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] text-[10px] text-[var(--warning)] truncate max-w-[100px] hidden 2xl:inline-block shrink-0">
              {projectedState.scene.tension}
            </span>
            {singlePublicClock && (
              <div
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-input)] pl-0.5 pr-2 py-0.5 shrink-0"
                title={`${singlePublicClock.title} (${singlePublicClock.current}/${singlePublicClock.max})`}
              >
                <ClockDial current={singlePublicClock.current} max={singlePublicClock.max} size={18} title={singlePublicClock.title} />
                <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[84px] hidden 2xl:inline">
                  {singlePublicClock.title}
                </span>
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  {singlePublicClock.current}/{singlePublicClock.max}
                </span>
              </div>
            )}
            {onOpenRightBranchTab && branches.length > 1 && (
              <button
                type="button"
                onClick={onOpenRightBranchTab}
                className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--accent)] text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer max-w-[100px] shrink-0"
                title="查看或切换时间线分支"
              >
                <GitBranch className="w-3 h-3 text-[var(--accent)] shrink-0" />
                <span className="truncate">{activeBranch.name}</span>
              </button>
            )}
          </div>

          <div className="scene-controls flex items-center gap-1 shrink-0">
            <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-input)] p-0.5">
              {(campaignState.explorationLocations?.length ?? 0) > 0 && (
                <button
                  type="button"
                  aria-expanded={exploreOpen}
                  onClick={() => {
                    setExploreOpen((v) => !v);
                    if (!exploreOpen) setMapOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-main)] aria-expanded:bg-[var(--accent-soft)] aria-expanded:text-[var(--accent)] aria-expanded:font-medium"
                  title="展开或收起可视化探索地点连线图"
                >
                  <Compass size={13} />
                  <span className="hidden sm:inline">探索图</span>
                </button>
              )}
              <button
                type="button"
                aria-expanded={mapOpen}
                onClick={() => {
                  setMapOpen((v) => !v);
                  if (!mapOpen) setExploreOpen(false);
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-main)] aria-expanded:bg-[var(--accent-soft)] aria-expanded:text-[var(--accent)] aria-expanded:font-medium"
                title="展开或收起 2D 战术地图"
              >
                <MapIcon size={13} />
                <span className="hidden sm:inline">战术图</span>
                {!mapOpen && projectedState.tacticalMap && <span className="rounded-full size-1.5 bg-[var(--success)]" />}
              </button>
            </div>
            <AmbientControl
              location={projectedState.scene.location}
              tension={projectedState.scene.tension}
              campaignName={campaign.name}
            />
            {!seatSession && (
              <button
                type="button"
                onClick={() => {
                  if (!sceneEditorOpen) {
                    setSceneLocation(projectedState.scene.location);
                    setSceneTime(projectedState.scene.time);
                    setSceneTension(projectedState.scene.tension);
                    setSceneBackdrop(projectedState.scene.backdropDataUrl ?? null);
                  }
                  setSceneEditorOpen((v) => !v);
                }}
                className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[11px] cursor-pointer hidden sm:inline-flex"
                title="编辑当前地点、时间与氛围"
              >
                场景
              </button>
            )}
            {onToggleRightRail && (
              <button
                type="button"
                onClick={onToggleRightRail}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer shrink-0 ${
                  rightRailOpen
                    ? 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
                title="展开或收起右侧跑团工具箱（角色卡 / 骰盘 / 分支）"
              >
                <PanelRight className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">桌面</span>
                {projectedState.initiative?.active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--danger)] animate-pulse" />
                )}
              </button>
            )}
          </div>
        </div>

        {sceneEditorOpen && !seatSession && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!sceneLocation.trim() || !sceneTime.trim()) return;
              const ok = await changeScene({
                location: sceneLocation.trim(),
                time: sceneTime.trim(),
                tension: sceneTension.trim() || '平静',
                ...(sceneBackdrop !== undefined ? { backdropDataUrl: sceneBackdrop } : {})
              });
              if (ok) setSceneEditorOpen(false);
            }}
            className="max-w-[780px] mx-auto mt-2 pt-2 border-t border-[var(--border)]/60 flex flex-wrap items-center gap-2 text-xs"
          >
            <input
              type="text"
              placeholder="地点"
              value={sceneLocation}
              onChange={(e) => setSceneLocation(e.target.value)}
              className="flex-1 min-w-[130px] rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <input
              type="text"
              placeholder="时间"
              value={sceneTime}
              onChange={(e) => setSceneTime(e.target.value)}
              className="w-36 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <input
              type="text"
              placeholder="氛围（如：紧绷/诡谲/战斗）"
              value={sceneTension}
              onChange={(e) => setSceneTension(e.target.value)}
              className="w-36 rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1"
            />
            <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer">
              <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{sceneBackdrop ? '换底图' : '场景底图'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const dataUrl = await compressImageFileToDataUrl(f, { maxWidth: 1280, maxHeight: 720, quality: 0.8 });
                    setSceneBackdrop(dataUrl);
                  } catch {
                    // ignore invalid image
                  }
                }}
              />
            </label>
            {sceneBackdrop && (
              <button
                type="button"
                onClick={() => setSceneBackdrop(null)}
                className="px-2 py-1 rounded border border-[var(--border)] text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
              >
                清除底图
              </button>
            )}
            <button
              type="submit"
              disabled={isStreaming}
              className="px-3 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40"
            >
              应用场景
            </button>
          </form>
        )}
      </div>

      {/* Multi-Clock Strip (only when 2+ public clocks exist, or on mobile for single clock) */}
      {publicClocks.length > 0 && (
        <div
          className={`shrink-0 border-b border-[var(--border)] bg-[var(--bg-elevated)]/45 px-3 sm:px-5 py-1 ${
            singlePublicClock ? 'sm:hidden' : ''
          }`}
        >
          <div className="max-w-[780px] mx-auto flex flex-wrap items-center gap-2.5 text-xs">
            {publicClocks.map((clk) => (
              <div
                key={clk.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-panel)] pl-1 pr-2.5 py-0.5"
                title={`${clk.title} (${clk.current}/${clk.max})`}
              >
                <ClockDial current={clk.current} max={clk.max} size={20} title={clk.title} />
                <span className="text-[11px] font-medium text-[var(--text-main)]">{clk.title}</span>
                <span className="font-mono text-[10px] font-semibold text-[var(--accent)]">
                  {clk.current}/{clk.max}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {exploreOpen && <ExplorationMap onClose={() => setExploreOpen(false)} />}
      {mapOpen && <TacticalTable key={activeBranch.id} state={campaignState} />}
      <DiceStageOverlay />

      {/* Reconnecting Network Banner */}
      {wsStatus === 'reconnecting' && (
        <div className="mx-auto w-full max-w-[780px] px-3 sm:px-6 pt-2">
          <div className="rounded-lg border border-[var(--warning)]/55 bg-[var(--warning)]/12 px-3 py-1.5 text-xs text-[var(--warning)] flex items-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0 animate-pulse" />
            <span>联机连接暂时中断，正在自动指数退避重连并同步最新时间线...</span>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorBanner && (
        <div className="mx-auto w-full max-w-[780px] px-3 sm:px-6 pt-3">
          <div className="rounded-lg border border-[var(--danger)]/60 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)] flex items-center justify-between gap-2">
            <span>{errorBanner}</span>
            <button type="button" onClick={clearError} className="underline cursor-pointer shrink-0">
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Timeline Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          nearBottomRef.current = near;
          if (near !== isNearBottom) {
            setIsNearBottom(near);
          }
        }}
        className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-5"
      >
        {projectedState.scene.backdropDataUrl && (
          <div className="max-w-[780px] mx-auto relative rounded-2xl overflow-hidden border border-[var(--border)] h-36 sm:h-44 shadow-md">
            <img
              src={projectedState.scene.backdropDataUrl}
              alt={projectedState.scene.location}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-3.5 sm:p-4">
              <div className="text-[10px] uppercase tracking-[0.18em] text-amber-300/90 font-semibold">
                SCENE BACKDROP · 剧场舞台
              </div>
              <div className="font-chronicle text-lg sm:text-xl font-bold text-white drop-shadow">
                {projectedState.scene.location}
              </div>
              <div className="text-[11px] text-slate-200/90">
                {projectedState.scene.time} · 氛围：{projectedState.scene.tension}
              </div>
            </div>
          </div>
        )}

        {campaignState.isTutorial && (
          <TutorialQuestHud
            onOpenExploreMap={() => setExploreOpen(true)}
            onOpenRecap={onOpenRecap}
            onOpenModules={onOpenModules}
          />
        )}

        {showBeginnerStrip && !campaignState.isTutorial && (
          <div className="max-w-[780px] mx-auto rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/8 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-semibold text-[var(--success)] inline-flex items-center gap-1 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
                新手起手三步：
              </span>
              {[
                { label: '① 选下方建议或输入行动', done: didFirstAction },
                { label: '② 体验一次掷骰检定', done: didFirstCheck },
                { label: '③ 发现首条线索', done: foundFirstClue }
              ].map((step) => (
                <span
                  key={step.label}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${
                    step.done
                      ? 'border-[var(--success)]/50 bg-[var(--success)]/15 text-[var(--success)] line-through opacity-80'
                      : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-main)]'
                  }`}
                >
                  {step.done && <Check className="w-3 h-3" />}
                  {step.label}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setBeginnerTipsDismissed(true)}
              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
              title="暂时隐藏进度提示"
            >
              隐藏
            </button>
          </div>
        )}

        {timeline.map((item) => {
          const { revision, events, activeNarration, narrations } = item;
          if (!activeNarration && events.length && events.every(e => e.eventType.startsWith('MAP_') || e.eventType === 'TACTICAL_MAP_SET')) return null;
          const activeIdx = activeNarration ? narrations.findIndex((n) => n.id === activeNarration.id) : -1;
          const menuOpen = openTurnMenuId === revision.id;

          return (
            <div key={revision.id} className="space-y-2.5 max-w-[780px] mx-auto">
              {/* Committed Structured Events */}
              {events.map((ev) => (
                <EventBadgeCard
                  key={ev.id}
                  ev={ev}
                  canEdit={!seatSession}
                  isStreaming={isStreaming}
                  beginnerMode={beginnerMode}
                  getActorInv={getActorInv}
                  canActForActor={canActForActor}
                  onEditEvent={editEventText}
                  onBurnLuck={burnLuck}
                  onPushRoll={(skillName) => void sendTurn({ input: `/rc ${skillName} 孤注一掷` })}
                  onAcceptCheckRequest={acceptCheckRequest}
                  onPreviewHandout={setLightboxHandout}
                />
              ))}

              {/* Active Narration Card with Swipe & Compact Turn Actions */}
              {activeNarration && (
                <div className="group rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] px-4 sm:px-5 py-3.5 sm:py-4 shadow-sm space-y-2.5">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]/50 text-xs text-[var(--text-muted)]">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-md bg-[var(--accent-soft)] border border-[var(--border)] flex items-center justify-center text-[10px] font-bold text-[var(--accent)] shrink-0">
                        {campaign.rulesetPackId === 'dnd5e-subset' ? 'DM' : 'KP'}
                      </div>
                      <span className="font-semibold text-[var(--accent)] text-xs sm:text-sm truncate">
                        {campaign.rulesetPackId === 'dnd5e-subset' ? '地下城主叙事' : '守密人叙事'}
                      </span>
                      <span className="font-mono text-[10px] opacity-70">#{revision.seqNo}</span>
                    </div>

                    {!seatSession && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Swipe Navigator */}
                        {narrations.length > 1 && (
                          <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-elevated)]">
                            <button
                              type="button"
                              disabled={isStreaming || activeIdx <= 0}
                              onClick={() => selectNarration(revision.id, narrations[activeIdx - 1].id)}
                              className="p-1 disabled:opacity-35 hover:text-[var(--text-main)] cursor-pointer"
                              title="上一版叙事"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-1.5 font-mono text-[11px]">
                              {activeIdx + 1}/{narrations.length}
                            </span>
                            <button
                              type="button"
                              disabled={isStreaming || activeIdx >= narrations.length - 1}
                              onClick={() => selectNarration(revision.id, narrations[activeIdx + 1].id)}
                              className="p-1 disabled:opacity-35 hover:text-[var(--text-main)] cursor-pointer"
                              title="下一版叙事"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {revision.seqNo > 0 && (
                          <div className="relative" data-turn-menu>
                            <button
                              type="button"
                              onClick={() => setOpenTurnMenuId(menuOpen ? null : revision.id)}
                              className="p-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                              title="回合操作（编辑 / 重写旁白 / 分叉）"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                            {menuOpen && (
                              <div className={`absolute right-0 mt-1 ${beginnerMode ? 'w-56' : 'w-40'} rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl py-1 text-xs z-30`}>
                                <button
                                  type="button"
                                  disabled={isStreaming}
                                  onClick={() => {
                                    setOpenTurnMenuId(null);
                                    setEditingNarrationId(activeNarration.id);
                                    setEditingNarrationText(activeNarration.content);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-start gap-2 cursor-pointer disabled:opacity-40"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[var(--accent)] mt-0.5 shrink-0" />
                                  <div>
                                    <div>编辑本段旁白</div>
                                    {beginnerMode && (
                                      <div className="text-[10px] text-[var(--text-muted)]">只润色文字，不改变骰点</div>
                                    )}
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  disabled={isStreaming}
                                  onClick={() => {
                                    setOpenTurnMenuId(null);
                                    void swipeRevision(revision.id);
                                  }}
                                  className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-start gap-2 cursor-pointer disabled:opacity-40"
                                >
                                  <RefreshCw className="w-3.5 h-3.5 text-[var(--accent)] mt-0.5 shrink-0" />
                                  <div>
                                    <div>重写旁白 (Swipe)</div>
                                    {beginnerMode && (
                                      <div className="text-[10px] text-[var(--text-muted)]">锁死骰点结果，只让 AI 换一种写法</div>
                                    )}
                                  </div>
                                </button>
                                {revision.parentRevisionId && (
                                  <button
                                    type="button"
                                    disabled={isStreaming}
                                    onClick={() => {
                                      setOpenTurnMenuId(null);
                                      void forkBranch(revision.parentRevisionId!, `改行动分支 (自 Rev #${revision.seqNo - 1})`);
                                    }}
                                    className="w-full text-left px-3 py-1.5 hover:bg-[var(--bg-elevated)] flex items-start gap-2 cursor-pointer disabled:opacity-40"
                                  >
                                    <GitBranch className="w-3.5 h-3.5 text-[var(--info)] mt-0.5 shrink-0" />
                                    <div>
                                      <div>改行动分叉 (Fork)</div>
                                      {beginnerMode && (
                                        <div className="text-[10px] text-[var(--text-muted)]">退回上一回合另开平行线，原线保留</div>
                                      )}
                                    </div>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {editingNarrationId === activeNarration.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={5}
                        value={editingNarrationText}
                        onChange={(e) => setEditingNarrationText(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-input)] p-3 text-sm leading-relaxed"
                      />
                      <div className="flex justify-end gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setEditingNarrationId(null)}
                          className="px-3 py-1 rounded-lg border border-[var(--border)] cursor-pointer"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          disabled={narrationSaveBusy || !editingNarrationText.trim()}
                          onClick={async () => {
                            setNarrationSaveBusy(true);
                            const ok = await editNarration(activeNarration.id, editingNarrationText);
                            setNarrationSaveBusy(false);
                            if (ok) setEditingNarrationId(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          保存修改
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ChronicleProse content={activeNarration.content} />
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Live Streaming Preview (Self or Remote Teammate's AI Narration) */}
        {isStreaming ? (
          <div className="space-y-2.5 max-w-[780px] mx-auto">
            {streamingEvents.map((ev) => (
              <EventBadgeCard
                key={ev.id}
                ev={ev}
                canEdit={false}
                isStreaming={isStreaming}
                beginnerMode={beginnerMode}
                getActorInv={getActorInv}
                canActForActor={canActForActor}
                onEditEvent={editEventText}
                onBurnLuck={burnLuck}
                onPushRoll={(skillName) => void sendTurn({ input: `/rc ${skillName} 孤注一掷` })}
                onAcceptCheckRequest={acceptCheckRequest}
                onPreviewHandout={setLightboxHandout}
              />
            ))}
            <div className="rounded-2xl border border-[var(--accent)]/60 bg-[var(--bg-panel)] px-4 sm:px-5 py-3.5 space-y-2">
              <div className="text-xs text-[var(--accent)] font-medium flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
                  正在推演并流式叙事...
                </span>
                <button
                  type="button"
                  onClick={abortActiveStream}
                  className="px-2.5 py-1 rounded-md border border-[var(--danger)]/50 bg-[var(--danger)]/15 text-[var(--danger)] hover:bg-[var(--danger)]/25 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  停止生成
                </button>
              </div>
              <ChronicleProse
                content={streamingText || '正在等待服务端裁决与模型首字...'}
                isStreaming={true}
              />
            </div>
          </div>
        ) : remoteStreamingText ? (
          <div className="max-w-[780px] mx-auto">
            <div className="rounded-2xl border border-[var(--info)]/55 bg-[var(--bg-panel)] px-4 sm:px-5 py-3.5 space-y-2">
              <div className="text-xs text-[var(--info)] font-medium flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--info)] animate-pulse" />
                <span>AI 主持人正在为全桌实时流式叙事...</span>
              </div>
              <ChronicleProse content={remoteStreamingText} isStreaming={true} />
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Scroll-to-latest Pill */}
      {!isNearBottom && (
        <div className="pointer-events-none flex justify-center -mt-9 mb-2 z-20">
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--accent)]/60 bg-[var(--bg-panel)]/95 text-[var(--accent)] shadow-lg text-xs font-medium cursor-pointer hover:brightness-110"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            回到最新
          </button>
        </div>
      )}

      {/* Input Composer */}
      <div className="shrink-0 max-h-[46dvh] overflow-y-auto border-t border-[var(--border)] bg-[var(--bg-panel)] px-3 sm:px-5 py-2">
        <div className="max-w-[780px] mx-auto space-y-1.5">
          {/* Live Tabletop Reactions & Turn Spotlight Bar */}
          {tableReactions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {tableReactions.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--text-main)] shadow-xs"
                >
                  <span>{r.emoji}</span>
                  <span className="font-semibold text-[var(--accent)]">{r.playerName}</span>
                  {r.label && <span className="text-[var(--text-muted)]">{r.label}</span>}
                </span>
              ))}
            </div>
          )}

          {(() => {
            const selfSeatId = seatSession?.seat.id ?? seats.find((s) => s.role === 'player')?.id;
            const init = projectedState.initiative;
            const activeInitEntry = init?.active ? init.entries[init.turnIndex] : null;
            const isMyInitTurn = Boolean(
              activeInitEntry &&
                ((seatSession?.seat.actorId && activeInitEntry.actorId === seatSession.seat.actorId) ||
                  (!seatSession && activeInitEntry.actorId === selfActorId))
            );
            const isMySpotlight = Boolean(turnSpotlight && selfSeatId && turnSpotlight.targetSeatId === selfSeatId);
            if (!turnSpotlight && !isMyInitTurn) return null;
            return (
              <div
                className={`rounded-lg border px-2.5 py-1 text-[11px] flex items-center justify-between gap-2 ${
                  isMySpotlight || isMyInitTurn
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'border-[var(--info)]/45 bg-[var(--info)]/10 text-[var(--info)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isMySpotlight
                      ? `⚡ 主持人点名：现在轮到你行动了！${turnSpotlight?.note ? `（${turnSpotlight.note}）` : ''}`
                      : turnSpotlight
                        ? `当前行动焦点：${turnSpotlight.targetName}${turnSpotlight.note ? ` · ${turnSpotlight.note}` : ''}`
                        : `⚡ 先攻第 ${init?.round ?? 1} 轮：现在轮到「${activeInitEntry?.name}」行动！`}
                  </span>
                </span>
                {turnSpotlight && !seatSession && (
                  <button
                    type="button"
                    onClick={() => setTurnSpotlight(null)}
                    className="text-[10px] underline shrink-0 cursor-pointer opacity-80 hover:opacity-100"
                  >
                    取消点名
                  </button>
                )}
              </div>
            );
          })()}

          {showHumanGmCopilot && (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/5 overflow-hidden">
              <button
                type="button"
                onClick={() => setKpExpanded((v) => !v)}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[var(--warning)]/10 cursor-pointer"
              >
                <span className="font-semibold text-[var(--warning)] inline-flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  KP / DM 协作台（AI 副手 / 点名检定 / 发图片线索）
                  {(gmDraft || isDrafting) && (
                    <span className="px-1.5 py-0.2 rounded bg-[var(--warning)] text-black text-[10px] font-semibold">
                      {isDrafting ? '起草中' : '有草稿'}
                    </span>
                  )}
                </span>
                {kpExpanded ? (
                  <ChevronDown className="w-4 h-4 text-[var(--warning)]" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-[var(--warning)]" />
                )}
              </button>

              {kpExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-[var(--warning)]/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-input)] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setKpTab('draft')}
                        className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                          kpTab === 'draft' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        ✍️ 叙事/副手
                      </button>
                      <button
                        type="button"
                        onClick={() => setKpTab('check')}
                        className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                          kpTab === 'check' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        🎯 点名检定
                      </button>
                      <button
                        type="button"
                        onClick={() => setKpTab('handout')}
                        className={`px-2.5 py-0.5 rounded-md cursor-pointer ${
                          kpTab === 'handout' ? 'bg-[var(--warning)] text-black font-semibold' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        🖼️ 发图片线索
                      </button>
                    </div>
                  </div>

              {kpTab === 'draft' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={gmTargetSeatId}
                      onChange={(e) => setGmTargetSeatId(e.target.value)}
                      className="rounded border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px]"
                    >
                      <option value="">发布范围：全桌公开</option>
                      {playerTargetSeats.map((s) => (
                        <option key={s.id} value={s.id}>
                          仅私发给：{s.name}
                        </option>
                      ))}
                    </select>
                    {(gmDraft || gmText) && (
                      <button
                        type="button"
                        onClick={() => {
                          clearGmDraft();
                          setGmText('');
                        }}
                        className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] underline cursor-pointer"
                      >
                        清空
                      </button>
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={gmHint}
                      onChange={(e) => setGmHint(e.target.value)}
                      placeholder="输入给 AI 副手的导演提示（可留空，如：描写走廊异响并提示做聆听检定）"
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--warning)]"
                    />
                    <button
                      type="button"
                      disabled={isDrafting}
                      onClick={() =>
                        void requestGmDraft(
                          gmHint.trim() || '请根据当前局势与秘密设定起草一段守密人叙事草稿',
                          true
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-[var(--warning)]/60 bg-[var(--warning)]/15 text-[var(--warning)] text-xs font-semibold hover:bg-[var(--warning)]/25 disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isDrafting ? '起草中...' : 'AI 起草旁白'}</span>
                    </button>
                  </div>

                  {gmDraft && gmDraft.suggestedChecks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[var(--text-muted)]">建议检定：</span>
                      {gmDraft.suggestedChecks.map((chk, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            setGmText((prev) => (prev ? `${prev}\n（请进行 ${chk} 检定）` : `（请进行 ${chk} 检定）`))
                          }
                          className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] cursor-pointer"
                        >
                          + {chk}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2 items-end">
                    <textarea
                      rows={2}
                      value={gmText}
                      onChange={(e) => setGmText(e.target.value)}
                      placeholder="在此亲自撰写或修改 AI 生成的 KP 叙事，点击右侧按钮同步给玩家..."
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--warning)] resize-none"
                    />
                    <button
                      type="button"
                      disabled={!gmText.trim() || isStreaming}
                      onClick={async () => {
                        const textToSend = gmText.trim();
                        if (!textToSend) return;
                        const ok = await publishGmNarration(textToSend, gmTargetSeatId || null);
                        if (ok) setGmText('');
                      }}
                      className="h-9 px-3 rounded-lg bg-[var(--warning)] text-black font-semibold text-xs inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>发布 KP 叙事</span>
                    </button>
                  </div>
                </>
              )}

              {kpTab === 'check' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!reqSkillName.trim() || isStreaming) return;
                    const targetSeat = playerTargetSeats.find((s) => s.id === reqTargetSeatId);
                    const ok = await requestCheck({
                      targetSeatId: reqTargetSeatId || 'all',
                      targetName: targetSeat?.name ?? '全桌调查员',
                      actorId: targetSeat?.actorId ?? undefined,
                      skillName: reqSkillName.trim(),
                      difficulty: reqDifficulty,
                      reason: reqReason.trim() || '主持人要求进行检定'
                    });
                    if (ok) setReqReason('');
                  }}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"
                >
                  <select
                    value={reqTargetSeatId}
                    onChange={(e) => setReqTargetSeatId(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                  >
                    <option value="all">全桌玩家</option>
                    {playerTargetSeats.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.claimedBy ? `${s.claimedBy} (${s.name})` : s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="技能名（如 侦查 / 察觉）"
                    value={reqSkillName}
                    onChange={(e) => setReqSkillName(e.target.value)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                  />
                  <select
                    value={reqDifficulty}
                    onChange={(e) => setReqDifficulty(e.target.value as 'regular' | 'hard' | 'extreme')}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                  >
                    <option value="regular">常规难度</option>
                    <option value="hard">困难 (1/2 / DC15)</option>
                    <option value="extreme">极难 (1/5 / DC20)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={isStreaming || !reqSkillName.trim()}
                    className="rounded-lg bg-[var(--warning)] text-black font-semibold px-3 py-1.5 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Target className="w-3.5 h-3.5" />
                    发起点名检定
                  </button>
                  <input
                    type="text"
                    placeholder="事由说明（如：观察书架后方隐藏暗门，可选）"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    className="col-span-2 sm:col-span-4 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
                  />
                </form>
              )}

              {kpTab === 'handout' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!handoutTitle.trim() || isStreaming) return;
                    const ok = await shareHandout({
                      title: handoutTitle.trim(),
                      caption: handoutCaption.trim(),
                      imageDataUrl: handoutImageDataUrl ?? undefined,
                      targetSeatId: handoutTargetSeatId || null
                    });
                    if (ok) {
                      setHandoutTitle('');
                      setHandoutCaption('');
                      setHandoutImageDataUrl(null);
                      setHandoutError(null);
                    }
                  }}
                  className="space-y-2 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="线索 / 展示物标题"
                      value={handoutTitle}
                      onChange={(e) => setHandoutTitle(e.target.value)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
                    />
                    <select
                      value={handoutTargetSeatId}
                      onChange={(e) => setHandoutTargetSeatId(e.target.value)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2 py-1.5"
                    >
                      <option value="">全桌公开展示</option>
                      {playerTargetSeats.map((s) => (
                        <option key={s.id} value={s.id}>
                          仅展示给：{s.name}
                        </option>
                      ))}
                    </select>
                    <label className="rounded-lg border border-dashed border-[var(--border-strong)] hover:border-[var(--accent)] px-2.5 py-1.5 text-center cursor-pointer truncate">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setHandoutError(null);
                          if (f.size > 2_500_000) {
                            setHandoutError('图片过大（请压缩至 2.5MB 以内）');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            const res = typeof reader.result === 'string' ? reader.result : '';
                            if (res.length > 3_400_000) {
                              setHandoutError('图片编码超出大小限制，请选择更小的图片');
                              return;
                            }
                            setHandoutImageDataUrl(res);
                          };
                          reader.readAsDataURL(f);
                        }}
                      />
                      {handoutImageDataUrl ? '已选图片（点击更换）' : '+ 上传图片/地图 (<2.5MB)'}
                    </label>
                  </div>
                  {handoutError && <div className="text-[var(--danger)]">{handoutError}</div>}
                  <div className="flex gap-2 items-end">
                    <input
                      type="text"
                      placeholder="线索文字说明 / 档案摘录（可选）"
                      value={handoutCaption}
                      onChange={(e) => setHandoutCaption(e.target.value)}
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      disabled={isStreaming || !handoutTitle.trim()}
                      className="px-3 py-1.5 rounded-lg bg-[var(--warning)] text-black font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      发送展示物
                    </button>
                  </div>
                </form>
              )}
                </div>
              )}
            </div>
          )}

          <PartyPollBar
            composerOpen={pollComposerOpen}
            onCloseComposer={() => setPollComposerOpen(false)}
          />

          {typingMembers.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent)] px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] animate-pulse" />
              <span>{typingMembers.map((m) => m.playerName).join('、')} 正在输入行动...</span>
            </div>
          )}

          {beginnerMode && !whisperTargetSeatId && beginnerOptions.length > 0 && (
            <div className="space-y-1.5">
              {/* Focused Single-Card Mechanic & Consequence Preview when an option chip is clicked */}
              {selectedBeginnerOpt && (
                <div className="rounded-xl border border-[var(--accent)]/45 bg-[var(--bg-elevated)] px-3 py-2 text-[11px] space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                      <span className="font-semibold text-[var(--text-main)] truncate">{selectedBeginnerOpt.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full border text-[10px] shrink-0 ${
                          selectedBeginnerOpt.risk === 'safe'
                            ? 'border-[var(--success)]/45 bg-[var(--success)]/12 text-[var(--success)]'
                            : selectedBeginnerOpt.risk === 'risky'
                              ? 'border-[var(--danger)]/45 bg-[var(--danger)]/12 text-[var(--danger)]'
                              : 'border-[var(--warning)]/45 bg-[var(--warning)]/12 text-[var(--warning)]'
                        }`}
                      >
                        {selectedBeginnerOpt.riskLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedBeginnerOptId(null)}
                      aria-label="收起行动说明"
                      className="p-0.5 rounded hover:bg-[var(--bg-panel)] text-[var(--text-muted)] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] text-[var(--text-muted)] leading-relaxed">
                    <div>
                      <strong className="text-[var(--text-main)]">怎么运行：</strong>
                      {selectedBeginnerOpt.howItWorks}
                    </div>
                    <div>
                      <strong className="text-[var(--text-main)]">可能后果：</strong>
                      {selectedBeginnerOpt.consequence}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[var(--border)]/50">
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => {
                        setInput(selectedBeginnerOpt.actionText);
                        notifyTyping(selectedBeginnerOpt.actionText);
                        setSelectedBeginnerOptId(null);
                        textareaRef.current?.focus();
                      }}
                      className="px-2.5 py-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer disabled:opacity-40"
                    >
                      填入编辑
                    </button>
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => {
                        const textToRun = selectedBeginnerOpt.actionText;
                        setSelectedBeginnerOptId(null);
                        void sendTurn({ input: textToRun });
                      }}
                      className="px-2.5 py-0.5 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-[11px] cursor-pointer disabled:opacity-40"
                    >
                      直接执行
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Single-Row Action Suggestion Ribbon */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[10px] font-semibold text-[var(--success)] inline-flex items-center gap-1 shrink-0">
                  <Sparkles className="w-3 h-3" />
                  建议：
                </span>
                {beginnerOptions.map((opt) => {
                  const active = selectedBeginnerOpt?.id === opt.id;
                  const dotColor =
                    opt.risk === 'safe'
                      ? 'bg-[var(--success)]'
                      : opt.risk === 'risky'
                        ? 'bg-[var(--danger)]'
                        : 'bg-[var(--warning)]';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-expanded={active}
                      onClick={() => setSelectedBeginnerOptId(active ? null : opt.id)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-main)] hover:border-[var(--accent)]/60'
                      }`}
                      title={`点击查看「${opt.label}」的运行方式与可能后果`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="composer-tools">
            <div className="command-strip">
              <label className="command-menu">
                <Zap size={13} />快捷指令<ChevronDown size={12} />
                <select value="" aria-label="快捷指令" disabled={isStreaming || Boolean(whisperTargetSeatId)}
                  onChange={e => useQuickCommand(quickChips[Number(e.target.value)])}>
                  <option value="" disabled>快捷指令</option>
                  {quickChips.map((chip, index) => (
                    <option key={chip.label} value={index}>{chip.insert ?? chip.label}</option>
                  ))}
                </select>
              </label>
              {!beginnerMode &&
                quickChips.slice(0, 5).map(chip => (
                  <button key={chip.label} type="button" disabled={isStreaming || Boolean(whisperTargetSeatId)}
                    title={whisperTargetSeatId ? '切回公开行动后使用' : chip.insert ?? chip.run}
                    onClick={() => useQuickCommand(chip)}
                    className="px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)]">
                    {chip.label}
                  </button>
                ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPollComposerOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] cursor-pointer ${
                  pollComposerOpen || activePoll
                    ? 'border-[var(--info)] bg-[var(--info)]/15 text-[var(--info)] font-medium'
                    : 'border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]'
                }`}
                title="发起全桌决策投票（适合多人决定分头行动或关键抉择）"
              >
                <Vote className="w-3 h-3" />
                <span>{activePoll ? '表决中' : '表决'}</span>
              </button>
              {whisperCandidates.length > 0 && (
                <select
                  aria-label="发送对象"
                  value={whisperTargetSeatId}
                  onChange={(e) => setWhisperTargetSeatId(e.target.value)}
                  className="max-w-[58vw] rounded-md border border-[var(--border)] bg-[var(--bg-input)] px-2 py-0.5 text-[11px] text-[var(--text-main)]"
                >
                  <option value="">公开行动</option>
                  {whisperCandidates.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.role === 'gm' ? `私聊给 GM (${s.name})` : `私聊给 ${s.name}`}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2 items-end">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                notifyTyping(e.target.value);
              }}
              onBlur={() => sendTyping(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={
                whisperTargetSeatId
                  ? '输入私聊密语（仅目标席位与 GM 可见，不触发 AI 公开旁白）...'
                  : campaign.mode === 'human_gm'
                    ? '用大白话描述你的行动，等待主持人裁决…'
                    : beginnerMode
                      ? '用大白话描述你想做什么（例：我仔细检查桌上的旧日记），或直接点上方建议卡片…'
                      : isDnd ? '描述行动，或输入 /rc 察觉…' : '描述行动，或输入 /rc 侦查…'
              }
              className="min-w-0 flex-1 min-h-[44px] max-h-36 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={abortActiveStream}
                className="h-11 px-4 rounded-xl bg-[var(--danger)] text-white font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>停止</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="h-11 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold text-sm inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{whisperTargetSeatId ? '私聊' : '发送'}</span>
              </button>
            )}
          </form>
        </div>
      </div>

      {lightboxHandout && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxHandout(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm">{lightboxHandout.title}</span>
              <button
                type="button"
                onClick={() => setLightboxHandout(null)}
                className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {lightboxHandout.imageDataUrl && (
              <img
                src={lightboxHandout.imageDataUrl}
                alt={lightboxHandout.title}
                className="w-full max-h-[65vh] object-contain rounded-xl border border-[var(--border)] bg-black/40"
              />
            )}
            {lightboxHandout.caption && (
              <p className="text-xs text-[var(--text-muted)] leading-relaxed whitespace-pre-wrap">
                {lightboxHandout.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
