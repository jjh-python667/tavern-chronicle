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
  SetInitiativePayloadSchema,
  ShareHandoutPayloadSchema,
  SpeakPayloadSchema,
  UpdateInvestigatorPayloadSchema,
  UpdateSummaryPayloadSchema,
  WhisperPayloadSchema
} from '../schemas.js';
import { assertValidDiceNotation, type DiceSource } from '../dice.js';
import type { CheckDifficulty, CheckTier, Command, EventDraft, GameEvent, Seat, WorldState } from '../types.js';
import type { RulesetPack, ValidationResult } from './interface.js';

export function evaluateDnd5eDc(
  d20Roll: number,
  modifier: number,
  difficulty: CheckDifficulty
): {
  dc: number;
  total: number;
  tier: CheckTier;
  success: boolean;
} {
  const dc = difficulty === 'extreme' ? 20 : difficulty === 'hard' ? 15 : 12;
  const total = d20Roll + modifier;
  let tier: CheckTier;
  if (d20Roll === 20) {
    tier = 'critical';
  } else if (d20Roll === 1) {
    tier = 'fumble';
  } else if (total >= dc + 5) {
    tier = 'hard';
  } else if (total >= dc) {
    tier = 'regular';
  } else {
    tier = 'failure';
  }
  const success = d20Roll === 20 || (d20Roll !== 1 && total >= dc);
  return { dc, total, tier, success };
}

export const Dnd5eSubsetRuleset: RulesetPack = {
  manifest: {
    packId: 'dnd5e-subset',
    version: '1.0.0',
    name: 'D&D 5e 冒险规则子集 (d20)',
    description: '基于 d20 + 调整值对比 DC 的经典奇幻桌游规则：优势/劣势、大成功/大失败、HP/AC、先攻轮与物证分发。',
    supportedActions: [
      ...MAP_ACTIONS,
      'SPEAK',
      'ATTEMPT_CHECK',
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
      rulesetPackId: 'dnd5e-subset',
      rulesetVersion: '1.0.0',
      round: seed?.round ?? 0,
      ...(seed?.tacticalMap !== undefined ? { tacticalMap: seed.tacticalMap } : {}),
      scene: seed?.scene ?? {
        location: '灰岩镇 · 橡木酒馆大厅',
        time: '黄昏微雨',
        tension: '冒险启程'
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
        if (!inv) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'ADJUST_STAT': {
        const res = AdjustStatPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'ADD_ITEM':
      case 'REMOVE_ITEM': {
        const res = ItemPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'UPDATE_INVESTIGATOR': {
        const res = UpdateInvestigatorPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'BURN_LUCK': {
        const res = BurnLuckPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        if (inv.luck < res.data.amount) return { ok: false, error: '幸运/激励点数不足' };
        return { ok: true };
      }
      case 'ROLL_DICE': {
        const res = RollDicePayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (res.data.secret && seat.role !== 'gm') return { ok: false, error: '仅 DM 可投掷暗骰' };
        try {
          assertValidDiceNotation(res.data.notation);
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : '无效骰子表达式' };
        }
        return { ok: true };
      }
      case 'REVEAL_CLUE':
      case 'GM_SECRET_NOTE':
      case 'GM_PUBLISH_NARRATION':
      case 'REQUEST_CHECK':
      case 'SHARE_HANDOUT':
      case 'CHANGE_SCENE':
      case 'SET_INITIATIVE':
      case 'UPDATE_SUMMARY': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 DM 席位可执行该操作' };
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
      case 'ESTABLISH_FACT': {
        const res = EstablishFactPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      default:
        return { ok: false, error: `D&D 5e 规则包不支持动作: ${command.actionType}` };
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
        const modifier = inv.skills[p.skillName] ?? inv.attributes?.[p.skillName] ?? 0;
        const r1 = rng.roll('1d20').total;
        let chosenRoll = r1;
        let rolls = [r1];
        if (p.bonusDice > 0 && p.penaltyDice === 0) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          chosenRoll = Math.max(r1, r2);
        } else if (p.penaltyDice > 0 && p.bonusDice === 0) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          chosenRoll = Math.min(r1, r2);
        }
        const evalRes = evaluateDnd5eDc(chosenRoll, modifier, p.difficulty);
        return [
          {
            visibility: 'public',
            eventType: 'SKILL_CHECK_RESOLVED',
            payload: {
              dieType: 'd20',
              actorId: inv.id,
              actorName: inv.name,
              skillName: p.skillName,
              skillValue: modifier,
              modifier,
              difficulty: p.difficulty,
              requiredThreshold: evalRes.dc,
              roll: chosenRoll,
              rolls,
              total: evalRes.total,
              bonusDice: p.bonusDice,
              penaltyDice: p.penaltyDice,
              tier: evalRes.tier,
              success: evalRes.success,
              reason: p.reason ?? ''
            }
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
              label: p.label ?? (p.secret ? 'DM 暗骰' : '公开投骰'),
              notation: rec.notation,
              rolls: rec.rolls,
              total: rec.total,
              detail: rec.detail ?? ''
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
            payload: { actorId: p.actorId, stat: p.stat, delta: p.delta, reason: p.reason ?? '' }
          }
        ];
      }
      case 'ADD_ITEM': {
        const p = ItemPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'INVENTORY_CHANGED', payload: { actorId: p.actorId, op: 'add', item: p.item } }];
      }
      case 'REMOVE_ITEM': {
        const p = ItemPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'INVENTORY_CHANGED', payload: { actorId: p.actorId, op: 'remove', item: p.item } }];
      }
      case 'UPDATE_INVESTIGATOR': {
        const p = UpdateInvestigatorPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'INVESTIGATOR_UPDATED',
            payload: { ...p, summary: `更新了 ${p.name ?? state.investigators[p.actorId]?.name ?? p.actorId} 的角色卡数据` }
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
              requiredThreshold: p.requiredThreshold ?? null
            }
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
            payload: { clueId: p.clueId, title: p.title, summary: p.summary, targetSeatId }
          }
        ];
      }
      case 'REQUEST_CHECK': {
        const p = RequestCheckPayloadSchema.parse(command.payload);
        return [
          {
            visibility: 'public',
            eventType: 'CHECK_REQUESTED',
            payload: p
          }
        ];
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
      case 'GM_SECRET_NOTE': {
        const p = GmSecretNotePayloadSchema.parse(command.payload);
        const rollSummary = p.hiddenRollNotation ? `${p.hiddenRollNotation} = ${rng.roll(p.hiddenRollNotation).total}` : '';
        return [{ visibility: 'gm_only', eventType: 'GM_SECRET_RECORDED', payload: { title: p.title, content: p.content, rollSummary } }];
      }
      case 'ESTABLISH_FACT': {
        const p = EstablishFactPayloadSchema.parse(command.payload);
        return [{ visibility: 'public', eventType: 'FACT_ESTABLISHED', payload: { fact: p.fact } }];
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
        return [{ visibility: 'public', eventType: 'INVESTIGATOR_ADDED', payload: { investigator: p.investigator } }];
      }
      case 'GM_PUBLISH_NARRATION': {
        const p = GmPublishNarrationPayloadSchema.parse(command.payload);
        const targetSeatId = p.targetSeatId ?? null;
        return [
          {
            visibility: targetSeatId ? 'seat_scoped' : 'public',
            visibleSeatId: targetSeatId,
            eventType: 'GM_NARRATION_PUBLISHED',
            payload: { text: p.text, targetSeatId, authorName: p.authorName ?? '地下城主 (DM)' }
          }
        ];
      }
      default:
        return [];
    }
  },

  reduce(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
    if (isMapEvent(event.eventType)) return applyMapEvent(state, event);
    const next: WorldState = structuredClone(state);
    switch (event.eventType) {
      case 'DIALOGUE_SPOKEN':
      case 'SKILL_CHECK_RESOLVED': {
        next.round += 1;
        return next;
      }
      case 'STAT_CHANGED': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const stat = event.payload.stat as 'hp' | 'luck';
        const delta = Number(event.payload.delta ?? 0);
        if (inv) {
          if (stat === 'hp') inv.hp = Math.max(0, Math.min(inv.maxHp, inv.hp + delta));
          if (stat === 'luck') inv.luck = Math.max(0, Math.min(99, inv.luck + delta));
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
      case 'INVENTORY_CHANGED': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const item = String(event.payload.item ?? '').trim();
        if (inv && item) {
          if (event.payload.op === 'add' && !inv.inventory.includes(item)) inv.inventory.push(item);
          if (event.payload.op === 'remove') inv.inventory = inv.inventory.filter((x) => x !== item);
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
          if (typeof p.luck === 'number') inv.luck = Math.max(0, Math.min(99, p.luck));
          if (typeof p.ac === 'number') inv.ac = p.ac;
          if (typeof p.level === 'number') inv.level = p.level;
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
      case 'INVESTIGATOR_ADDED': {
        const inv = event.payload.investigator as WorldState['investigators'][string] | undefined;
        if (inv?.id && !next.investigators[inv.id]) next.investigators[inv.id] = inv;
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
          if (!existing) next.discoveredClues.push({ id: clueId, title, summary, visibleSeatId: targetSeatId });
          else if (existing.visibleSeatId && !targetSeatId) {
            existing.title = title;
            existing.summary = summary;
            existing.visibleSeatId = null;
          }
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
      case 'GM_NARRATION_PUBLISHED': {
        if (!event.payload.targetSeatId) next.round += 1;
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
        if (fact && !next.facts.includes(fact)) next.facts.push(fact);
        return next;
      }
      default:
        return next;
    }
  }
};
