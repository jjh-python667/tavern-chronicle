import { MAP_ACTIONS } from '../schemas.js';
import { adjudicateMap, applyMapEvent, isMapAction, isMapEvent, validateMap } from '../tactical-map.js';
import {
  AddInvestigatorPayloadSchema,
  AdjustStatPayloadSchema,
  AttemptCheckPayloadSchema,
  BurnLuckPayloadSchema,
  ChangeScenePayloadSchema,
  EstablishFactPayloadSchema,
  GmPublishNarrationPayloadSchema,
  GmSecretNotePayloadSchema,
  ItemPayloadSchema,
  RequestCheckPayloadSchema,
  RevealCluePayloadSchema,
  RollDicePayloadSchema,
  SanCheckPayloadSchema,
  SetInitiativePayloadSchema,
  ShareHandoutPayloadSchema,
  SpeakPayloadSchema,
  UpdateInvestigatorPayloadSchema,
  UpdateSummaryPayloadSchema,
  WhisperPayloadSchema
} from '../schemas.js';
import { assertValidDiceNotation, type DiceSource } from '../dice.js';
import { COC7E_BOUTS_OF_MADNESS } from './chargen.js';
import type { CheckDifficulty, CheckTier, Command, EventDraft, GameEvent, Seat, WorldState } from '../types.js';
import type { RulesetPack, ValidationResult } from './interface.js';

export function evaluateCoc7eTier(roll: number, skillValue: number, difficulty: CheckDifficulty): {
  tier: CheckTier;
  requiredThreshold: number;
  success: boolean;
} {
  const hardThreshold = Math.floor(skillValue / 2);
  const extremeThreshold = Math.floor(skillValue / 5);

  const requiredThreshold =
    difficulty === 'extreme' ? extremeThreshold : difficulty === 'hard' ? hardThreshold : skillValue;
  const fumbleThreshold = requiredThreshold < 50 ? 96 : 100;

  let tier: CheckTier;
  if (roll === 1) {
    tier = 'critical';
  } else if (roll >= fumbleThreshold) {
    tier = 'fumble';
  } else if (roll <= extremeThreshold) {
    tier = 'extreme';
  } else if (roll <= hardThreshold) {
    tier = 'hard';
  } else if (roll <= skillValue) {
    tier = 'regular';
  } else {
    tier = 'failure';
  }

  const success = roll <= requiredThreshold && tier !== 'fumble';
  return { tier, requiredThreshold, success };
}

export const Coc7eSubsetRuleset: RulesetPack = {
  manifest: {
    packId: 'coc7e-subset',
    version: '1.0.0',
    name: 'CoC 7e 调查规则子集',
    description: '基于 BRP/d100 调查流派的确定性规则核心：技能等级检定、奖惩骰、理智检定、HP/SAN 状态追踪与线索披露。',
    supportedActions: [
      ...MAP_ACTIONS,
      'SPEAK',
      'ATTEMPT_CHECK',
      'SAN_CHECK',
      'ADJUST_STAT',
      'ADD_ITEM',
      'REMOVE_ITEM',
      'REVEAL_CLUE',
      'GM_SECRET_NOTE',
      'ESTABLISH_FACT',
      'ROLL_DICE',
      'WHISPER',
      'ADD_INVESTIGATOR',
      'GM_PUBLISH_NARRATION',
      'UPDATE_INVESTIGATOR',
      'BURN_LUCK',
      'REQUEST_CHECK',
      'SHARE_HANDOUT',
      'CHANGE_SCENE',
      'SET_INITIATIVE',
      'UPDATE_SUMMARY'
    ]
  },

  createInitialState(seed?: Partial<WorldState>): WorldState {
    return {
      rulesetPackId: 'coc7e-subset',
      rulesetVersion: '1.0.0',
      round: seed?.round ?? 0,
      ...(seed?.tacticalMap !== undefined ? { tacticalMap: seed.tacticalMap } : {}),
      scene: seed?.scene ?? {
        location: '布莱克伍德庄园 · 门厅',
        time: '1924年秋 · 暴雨深夜',
        tension: '悬疑警戒'
      },
      investigators: seed?.investigators ?? {},
      discoveredClues: seed?.discoveredClues ?? [],
      handouts: seed?.handouts ?? [],
      initiative: seed?.initiative,
      rollingSummary: seed?.rollingSummary,
      secretNotes: seed?.secretNotes ?? [],
      facts: seed?.facts ?? []
    };
  },

  validate(state: WorldState, command: Command, seat: Seat): ValidationResult {
    if (isMapAction(command.actionType)) return validateMap(state, command, seat);
    switch (command.actionType) {
      case 'SPEAK': {
        const res = SpeakPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'ATTEMPT_CHECK': {
        const res = AttemptCheckPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        if (inv.skills[res.data.skillName] === undefined && res.data.skillName !== '幸运') {
          return { ok: false, error: `调查员 ${inv.name} 没有技能: ${res.data.skillName}` };
        }
        return { ok: true };
      }
      case 'SAN_CHECK': {
        const res = SanCheckPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) {
          return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        }
        try {
          assertValidDiceNotation(res.data.successLoss);
          assertValidDiceNotation(res.data.failureLoss);
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : '无效理智损失表达式' };
        }
        return { ok: true };
      }
      case 'ADJUST_STAT': {
        const res = AdjustStatPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) {
          return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        }
        return { ok: true };
      }
      case 'ADD_ITEM':
      case 'REMOVE_ITEM': {
        const res = ItemPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) {
          return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        }
        return { ok: true };
      }
      case 'REVEAL_CLUE': {
        if (seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以披露线索' };
        }
        const res = RevealCluePayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'GM_SECRET_NOTE': {
        if (seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以写入 GM 秘密笔记' };
        }
        const res = GmSecretNotePayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'ESTABLISH_FACT': {
        const res = EstablishFactPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'ROLL_DICE': {
        const res = RollDicePayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (res.data.secret && seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以投掷暗骰' };
        }
        try {
          assertValidDiceNotation(res.data.notation);
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : '无效骰子表达式' };
        }
        return { ok: true };
      }
      case 'WHISPER': {
        const res = WhisperPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'ADD_INVESTIGATOR': {
        const res = AddInvestigatorPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'GM_PUBLISH_NARRATION': {
        if (seat.role !== 'gm') {
          return { ok: false, error: '仅 GM 席位可以发布主持人旁白' };
        }
        const res = GmPublishNarrationPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'UPDATE_INVESTIGATOR': {
        const res = UpdateInvestigatorPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'BURN_LUCK': {
        const res = BurnLuckPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        if (inv.luck < res.data.amount) return { ok: false, error: `幸运不足（当前 ${inv.luck}，需消耗 ${res.data.amount}）` };
        return { ok: true };
      }
      case 'REQUEST_CHECK': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可点名要求检定' };
        const res = RequestCheckPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'SHARE_HANDOUT': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可分发物证图片' };
        const res = ShareHandoutPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'CHANGE_SCENE': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可切换场景' };
        const res = ChangeScenePayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'SET_INITIATIVE': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可维护战斗先攻轮' };
        const res = SetInitiativePayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'UPDATE_SUMMARY': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 GM 可更新剧情纪要' };
        const res = UpdateSummaryPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      default:
        return { ok: false, error: `未知动作类型: ${command.actionType}` };
    }
  },

  adjudicate(state: WorldState, command: Command, rng: DiceSource): EventDraft[] {
    if (isMapAction(command.actionType)) return adjudicateMap(command.actionType, command.payload);
    switch (command.actionType) {
      case 'SPEAK': {
        const p = SpeakPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'DIALOGUE_SPOKEN',
            payload: { actorId: p.actorId, actorName: p.actorName ?? p.actorId, text: p.text }
          }
        ];
      }
      case 'ATTEMPT_CHECK': {
        const p = AttemptCheckPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const skillValue = p.skillName === '幸运' ? inv.luck : inv.skills[p.skillName];
        const d100 = rng.rollD100WithModifiers(p.bonusDice, p.penaltyDice);
        const evalRes = evaluateCoc7eTier(d100.total, skillValue, p.difficulty);
        return [
          {
            visibility: 'public',
            eventType: 'SKILL_CHECK_RESOLVED',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              skillName: p.skillName,
              skillValue,
              difficulty: p.difficulty,
              requiredThreshold: evalRes.requiredThreshold,
              roll: d100.total,
              unitsDie: d100.unitsDie,
              tensDice: d100.tensDice,
              bonusDice: d100.bonusDice,
              penaltyDice: d100.penaltyDice,
              tier: evalRes.tier,
              success: evalRes.success,
              pushed: p.pushed,
              stakes: p.stakes ?? '',
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'SAN_CHECK': {
        const p = SanCheckPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const d100 = rng.rollD100WithModifiers(0, 0);
        const success = d100.total <= inv.san && d100.total < 100;
        const lossNotation = success ? p.successLoss : p.failureLoss;
        const lossRoll = rng.roll(lossNotation);
        if (!Number.isFinite(lossRoll.total)) {
          throw new Error(`理智损失骰值无效: ${lossNotation}`);
        }
        const sanLoss = Math.max(0, Math.floor(lossRoll.total));
        const temporaryInsanityTriggered = sanLoss >= 5;
        let madnessSymptom: string | undefined;
        if (temporaryInsanityTriggered) {
          const symRoll = rng.roll('1d10').total;
          madnessSymptom =
            COC7E_BOUTS_OF_MADNESS[Math.abs(symRoll - 1) % COC7E_BOUTS_OF_MADNESS.length];
        }
        return [
          {
            visibility: 'public',
            eventType: 'SAN_CHECK_RESOLVED',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              reason: p.reason,
              currentSan: inv.san,
              roll: d100.total,
              success,
              lossNotation,
              lossRolls: lossRoll.rolls,
              sanLoss,
              temporaryInsanityTriggered,
              madnessSymptom
            }
          }
        ];
      }
      case 'ADJUST_STAT': {
        const p = AdjustStatPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'STAT_CHANGED',
            payload: {
              actorId: p.actorId,
              stat: p.stat,
              delta: p.delta,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'ADD_ITEM': {
        const p = ItemPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'INVENTORY_CHANGED',
            payload: { actorId: p.actorId, op: 'add', item: p.item }
          }
        ];
      }
      case 'REMOVE_ITEM': {
        const p = ItemPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'INVENTORY_CHANGED',
            payload: { actorId: p.actorId, op: 'remove', item: p.item }
          }
        ];
      }
      case 'REVEAL_CLUE': {
        const p = RevealCluePayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'CLUE_REVEALED',
            payload: {
              clueId: p.clueId,
              title: p.title,
              summary: p.summary,
              unlockLoreIds: p.unlockLoreIds ?? [],
              targetSeatId
            }
          }
        ];
      }
      case 'GM_SECRET_NOTE': {
        const p = GmSecretNotePayloadSchema.parse(command.payload);
        let rollSummary = '';
        if (p.hiddenRollNotation) {
          const rec = rng.roll(p.hiddenRollNotation);
          rollSummary = `${rec.notation} = ${rec.total}`;
        }
        return [
          {
            visibility: 'gm_only',
            eventType: 'GM_SECRET_RECORDED',
            payload: {
              title: p.title,
              content: p.content,
              rollSummary
            }
          }
        ];
      }
      case 'ESTABLISH_FACT': {
        const p = EstablishFactPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'FACT_ESTABLISHED',
            payload: { fact: p.fact }
          }
        ];
      }
      case 'ROLL_DICE': {
        const p = RollDicePayloadSchema.parse(command.payload);
        const rec = rng.roll(p.notation);
        return [
          {
            visibility: p.secret ? 'gm_only' : 'public',
            eventType: 'DICE_ROLLED',
            payload: {
              label: p.label ?? (p.secret ? 'GM 暗骰' : '公开投骰'),
              notation: rec.notation,
              rolls: rec.rolls,
              total: rec.total,
              detail: rec.detail ?? ''
            }
          }
        ];
      }
      case 'WHISPER': {
        const p = WhisperPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'seat_scoped',
            visibleSeatId: p.targetSeatId,
            eventType: 'PRIVATE_MESSAGE_SENT',
            payload: {
              senderSeatId: p.senderSeatId,
              senderName: p.senderName,
              targetSeatId: p.targetSeatId,
              targetName: p.targetName ?? p.targetSeatId,
              text: p.text
            }
          }
        ];
      }
      case 'ADD_INVESTIGATOR': {
        const p = AddInvestigatorPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'INVESTIGATOR_ADDED',
            payload: { investigator: p.investigator }
          }
        ];
      }
      case 'GM_PUBLISH_NARRATION': {
        const p = GmPublishNarrationPayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'GM_NARRATION_PUBLISHED',
            payload: {
              text: p.text,
              targetSeatId,
              authorName: p.authorName ?? '守密人 (KP)'
            }
          }
        ];
      }
      case 'UPDATE_INVESTIGATOR': {
        const p = UpdateInvestigatorPayloadSchema.parse(command.payload);
        const existing = state.investigators[p.actorId];
        return [
          {
            visibility: 'public',
            eventType: 'INVESTIGATOR_UPDATED',
            payload: {
              ...p,
              summary: `更新了 ${p.name ?? existing?.name ?? p.actorId} 的角色卡属性/技能`
            }
          }
        ];
      }
      case 'BURN_LUCK': {
        const p = BurnLuckPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        return [
          {
            visibility: 'public',
            eventType: 'LUCK_BURNED',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              amount: p.amount,
              skillName: p.skillName,
              previousRoll: p.previousRoll ?? null,
              requiredThreshold: p.requiredThreshold ?? null,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'REQUEST_CHECK': {
        const p = RequestCheckPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'CHECK_REQUESTED', payload: p }];
      }
      case 'SHARE_HANDOUT': {
        const p = ShareHandoutPayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'HANDOUT_SHARED',
            payload: { ...p, targetSeatId }
          }
        ];
      }
      case 'CHANGE_SCENE': {
        const p = ChangeScenePayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'SCENE_CHANGED', payload: p }];
      }
      case 'SET_INITIATIVE': {
        const p = SetInitiativePayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'INITIATIVE_UPDATED', payload: { initiative: p } }];
      }
      case 'UPDATE_SUMMARY': {
        const p = UpdateSummaryPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'SUMMARY_UPDATED', payload: p }];
      }
      default:
        return [];
    }
  },

  reduce(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
    if (isMapEvent(event.eventType)) return applyMapEvent(state, event);
    const next: WorldState = structuredClone(state);
    switch (event.eventType) {
      case 'DIALOGUE_SPOKEN': {
        next.round += 1;
        return next;
      }
      case 'SKILL_CHECK_RESOLVED': {
        next.round += 1;
        return next;
      }
      case 'SAN_CHECK_RESOLVED': {
        next.round += 1;
        const actorId = String(event.payload.actorId ?? '');
        const sanLoss = Number(event.payload.sanLoss ?? 0);
        const inv = next.investigators[actorId];
        if (inv) {
          inv.san = Math.max(0, Math.min(inv.maxSan, inv.san - sanLoss));
          if (event.payload.temporaryInsanityTriggered) {
            if (!inv.conditions.includes('临时性疯狂')) {
              inv.conditions.push('临时性疯狂');
            }
            if (typeof event.payload.madnessSymptom === 'string' && event.payload.madnessSymptom) {
              const tag = `疯狂症状:${event.payload.madnessSymptom}`;
              if (!inv.conditions.includes(tag)) inv.conditions.push(tag);
            }
          }
        }
        return next;
      }
      case 'STAT_CHANGED': {
        const actorId = String(event.payload.actorId ?? '');
        const stat = event.payload.stat as 'hp' | 'san' | 'mp' | 'luck';
        const delta = Number(event.payload.delta ?? 0);
        const inv = next.investigators[actorId];
        if (inv) {
          if (stat === 'hp') inv.hp = Math.max(0, Math.min(inv.maxHp, inv.hp + delta));
          if (stat === 'san') inv.san = Math.max(0, Math.min(inv.maxSan, inv.san + delta));
          if (stat === 'mp') inv.mp = Math.max(0, Math.min(inv.maxMp, inv.mp + delta));
          if (stat === 'luck') inv.luck = Math.max(0, Math.min(99, inv.luck + delta));
        }
        return next;
      }
      case 'INVENTORY_CHANGED': {
        const actorId = String(event.payload.actorId ?? '');
        const op = String(event.payload.op ?? '');
        const item = String(event.payload.item ?? '').trim();
        const inv = next.investigators[actorId];
        if (inv && item) {
          if (op === 'add' && !inv.inventory.includes(item)) {
            inv.inventory.push(item);
          } else if (op === 'remove') {
            inv.inventory = inv.inventory.filter((x) => x !== item);
          }
        }
        return next;
      }
      case 'CLUE_REVEALED': {
        const clueId = String(event.payload.clueId ?? '');
        const title = String(event.payload.title ?? '');
        const summary = String(event.payload.summary ?? '');
        const targetSeatId =
          typeof event.payload.targetSeatId === 'string' && event.payload.targetSeatId
            ? event.payload.targetSeatId
            : null;
        if (clueId) {
          const existing = next.discoveredClues.find((c) => c.id === clueId);
          if (!existing) {
            next.discoveredClues.push({ id: clueId, title, summary, visibleSeatId: targetSeatId });
          } else if (existing.visibleSeatId && !targetSeatId) {
            existing.title = title;
            existing.summary = summary;
            existing.visibleSeatId = null;
          }
        }
        return next;
      }
      case 'INVESTIGATOR_ADDED': {
        const inv = event.payload.investigator as WorldState['investigators'][string] | undefined;
        if (inv?.id && !next.investigators[inv.id]) {
          next.investigators[inv.id] = inv;
        }
        return next;
      }
      case 'GM_NARRATION_PUBLISHED': {
        if (!event.payload.targetSeatId) {
          next.round += 1;
        }
        return next;
      }
      case 'GM_SECRET_RECORDED': {
        next.secretNotes.push({
          id: `note_${next.secretNotes.length + 1}`,
          title: String(event.payload.title ?? '秘密笔记'),
          content: String(event.payload.content ?? ''),
          rollSummary: event.payload.rollSummary ? String(event.payload.rollSummary) : undefined
        });
        return next;
      }
      case 'FACT_ESTABLISHED': {
        const fact = String(event.payload.fact ?? '').trim();
        if (fact && !next.facts.includes(fact)) {
          next.facts.push(fact);
        }
        return next;
      }
      case 'LUCK_BURNED': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const amount = Number(event.payload.amount ?? 0);
        if (inv && amount > 0) {
          inv.luck = Math.max(0, inv.luck - amount);
        }
        return next;
      }
      case 'INVESTIGATOR_UPDATED': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        if (inv) {
          const p = event.payload as Record<string, unknown>;
          if (typeof p.name === 'string') inv.name = p.name;
          if (typeof p.occupation === 'string') inv.occupation = p.occupation;
          if (typeof p.maxHp === 'number') inv.maxHp = Math.max(1, p.maxHp);
          if (typeof p.hp === 'number') inv.hp = Math.max(0, Math.min(inv.maxHp, p.hp));
          if (typeof p.maxSan === 'number') inv.maxSan = Math.max(0, p.maxSan);
          if (typeof p.san === 'number') inv.san = Math.max(0, Math.min(inv.maxSan, p.san));
          if (typeof p.maxMp === 'number') inv.maxMp = Math.max(0, p.maxMp);
          if (typeof p.mp === 'number') inv.mp = Math.max(0, Math.min(inv.maxMp, p.mp));
          if (typeof p.luck === 'number') inv.luck = Math.max(0, Math.min(99, p.luck));
          if (typeof p.notes === 'string') inv.notes = p.notes;
          if (p.attributes && typeof p.attributes === 'object') {
            inv.attributes = { ...(inv.attributes ?? {}), ...(p.attributes as Record<string, number>) };
          }
          if (p.skills && typeof p.skills === 'object') {
            inv.skills = { ...inv.skills, ...(p.skills as Record<string, number>) };
          }
          if (Array.isArray(p.inventory)) inv.inventory = p.inventory.map(String);
        }
        return next;
      }
      case 'HANDOUT_SHARED': {
        const id = String(event.payload.handoutId ?? '');
        if (!id) return next;
        const list = (next.handouts = next.handouts ?? []);
        const rec = {
          id,
          title: String(event.payload.title ?? ''),
          caption: String(event.payload.caption ?? ''),
          imageDataUrl: typeof event.payload.imageDataUrl === 'string' ? event.payload.imageDataUrl : null,
          visibleSeatId:
            typeof event.payload.targetSeatId === 'string' && event.payload.targetSeatId
              ? event.payload.targetSeatId
              : null
        };
        const idx = list.findIndex((h) => h.id === id);
        if (idx === -1) list.push(rec);
        else list[idx] = rec;
        return next;
      }
      case 'SCENE_CHANGED': {
        next.scene = {
          location: String(event.payload.location ?? next.scene.location),
          time: String(event.payload.time ?? next.scene.time),
          tension: String(event.payload.tension ?? next.scene.tension)
        };
        return next;
      }
      case 'INITIATIVE_UPDATED': {
        next.initiative = event.payload.initiative as WorldState['initiative'];
        return next;
      }
      case 'SUMMARY_UPDATED': {
        next.rollingSummary = String(event.payload.summary ?? '');
        return next;
      }
      default:
        return next;
    }
  }
};
