import { MAP_ACTIONS } from '../schemas.js';
import { adjudicateMap, applyMapEvent, isMapAction, isMapEvent, validateMap } from '../tactical-map.js';
import { SCENARIO_ACTIONS, adjudicateScenario, applyScenarioEvent, isScenarioAction, isScenarioEvent, validateScenario } from '../scenario-state.js';
import { GAMEPLAY_ACTIONS, adjudicateGameplay, applyGameplayEvent, depthSeed, evaluateNpcSocialOutcome, isGameplayAction, isGameplayEvent, noteResolvedCheck, resolveCheckModifiers, validateGameplay } from '../gameplay-depth.js';
import { DIRECTOR_ACTIONS, adjudicateDirectorAction, applyDirectorEvent, isDirectorAction, isDirectorEvent, validateDirectorAction } from '../director.js';
import { META_ACTIONS, adjudicateMetaAction, applyMetaEvent, isMetaAction, isMetaEvent, validateMetaAction } from '../meta-narrative.js';
import { installRollFeel } from '../roll-feel.js';
import {
  AddInvestigatorPayloadSchema,
  AdjustStatPayloadSchema,
  ApplyHealingPayloadSchema,
  AttemptCheckPayloadSchema,
  BurnLuckPayloadSchema,
  CastSpellPayloadSchema,
  ChangeScenePayloadSchema,
  DeathSavePayloadSchema,
  EstablishFactPayloadSchema,
  GmPublishNarrationPayloadSchema,
  GmSecretNotePayloadSchema,
  ItemPayloadSchema,
  RequestCheckPayloadSchema,
  ResolveDndAttackPayloadSchema,
  RevealCluePayloadSchema,
  RollDicePayloadSchema,
  SavingThrowPayloadSchema,
  SetInitiativePayloadSchema,
  ShareHandoutPayloadSchema,
  SpeakPayloadSchema,
  TakeRestPayloadSchema,
  UpdateConditionPayloadSchema,
  UpdateInvestigatorPayloadSchema,
  UpdateSummaryPayloadSchema,
  WhisperPayloadSchema
} from '../schemas.js';
import { assertValidDiceNotation, type DiceSource } from '../dice.js';
import type { CheckDifficulty, CheckTier, Command, EventDraft, GameEvent, Seat, WorldState } from '../types.js';
import type { RulesetPack, ValidationResult } from './interface.js';

const DND_ABILITY_ALIASES: Record<string, string> = {
  str: '力量', 力量: '力量',
  dex: '敏捷', 敏捷: '敏捷',
  con: '体质', 体质: '体质',
  int: '智力', 智力: '智力',
  wis: '感知', 感知: '感知',
  cha: '魅力', 魅力: '魅力'
};
const DND_ABILITY_KEYS = Object.keys(DND_ABILITY_ALIASES).filter((key) => /^[a-z]+$/.test(key));

export function normalizeDndAbility(raw: string): string {
  return DND_ABILITY_ALIASES[raw.trim().toLowerCase()] ?? DND_ABILITY_ALIASES[raw.trim()] ?? raw.trim();
}

export function doubleDiceNotationForCrit(notation: string): string {
  return notation.replace(/(\d*)d(\d+)/gi, (_match, countStr: string, sides: string) => {
    const count = countStr ? parseInt(countStr, 10) : 1;
    return `${count * 2}d${sides}`;
  });
}

function assertDndActorOwned(seat: Seat, actorId: string): ValidationResult {
  if (seat.role === 'gm') return { ok: true };
  if (seat.role === 'player' && seat.actorId === actorId) return { ok: true };
  return { ok: false, error: '仅 DM 或该冒险者所属玩家可执行此操作' };
}

function dndAbilityMod(inv: WorldState['investigators'][string], ability: string): number {
  const canonical = normalizeDndAbility(ability);
  const key = DND_ABILITY_KEYS.find((key) => DND_ABILITY_ALIASES[key] === canonical);
  const score = inv.attributes?.[canonical] ?? (key ? inv.attributes?.[key.toUpperCase()] ?? inv.attributes?.[key] : undefined) ?? 10;
  return Math.floor((score - 10) / 2);
}

function dndHitDice(inv: WorldState['investigators'][string]) {
  return inv.hitDice ?? { current: inv.level ?? 1, max: inv.level ?? 1, die: '1d8' };
}

function applyDndHpConditions(inv: WorldState['investigators'][string], previousHp: number): void {
  if (inv.hp === 0) {
    inv.conditions = inv.conditions.filter((c) => c !== '专注');
    if (previousHp > 0) {
      if (!inv.conditions.includes('倒地')) inv.conditions.push('倒地');
      if (!inv.conditions.includes('昏迷')) inv.conditions.push('昏迷');
      inv.conditions = inv.conditions.filter((c) => c !== '稳定');
    }
  } else if (previousHp === 0) {
    inv.deathSaves = { successes: 0, failures: 0 };
    inv.conditions = inv.conditions.filter((c) => c !== '昏迷' && c !== '稳定');
  }
}

function dndProficiencyBonus(level = 1): number {
  return Math.floor((Math.max(1, level) - 1) / 4) + 2;
}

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
      ...SCENARIO_ACTIONS,
      ...GAMEPLAY_ACTIONS,
      ...DIRECTOR_ACTIONS,
      ...META_ACTIONS,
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
      'UPDATE_SUMMARY',
      'RESOLVE_DND_ATTACK',
      'SAVING_THROW',
      'CAST_SPELL',
      'DEATH_SAVE',
      'UPDATE_CONDITION',
      'TAKE_REST',
      'APPLY_HEALING'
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
      ...(seed?.clocks !== undefined ? { clocks: structuredClone(seed.clocks) } : {}),
      ...(seed?.npcTracks !== undefined ? { npcTracks: structuredClone(seed.npcTracks) } : {}),
      ...(seed?.moduleDestinyEvents !== undefined ? { moduleDestinyEvents: structuredClone(seed.moduleDestinyEvents) } : {}),
      ...depthSeed(seed),
      rollingSummary: seed?.rollingSummary,
      secretNotes: seed?.secretNotes ?? [],
      facts: seed?.facts ?? []
    };
  },

  validate(state: WorldState, command: Command, seat: Seat): ValidationResult {
    if (isMapAction(command.actionType)) return validateMap(state, command, seat);
    if (isScenarioAction(command.actionType)) return validateScenario(state, command, seat);
    if (isGameplayAction(command.actionType)) return validateGameplay(state, command, seat);
    if (isDirectorAction(command.actionType)) return validateDirectorAction(state, command, seat);
    if (isMetaAction(command.actionType)) return validateMetaAction(state, command, seat);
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
      case 'UPDATE_SUMMARY': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 DM 席位可执行该操作' };
        return { ok: true };
      }
      case 'SET_INITIATIVE': {
        if (seat.role !== 'gm') return { ok: false, error: '仅 DM 可维护战斗先攻轮' };
        const res = SetInitiativePayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        if (res.data.rollForInvestigatorIds?.some((id) => !Object.hasOwn(state.investigators, id))) {
          return { ok: false, error: '先攻名单包含不存在的冒险者' };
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
      case 'ESTABLISH_FACT': {
        const res = EstablishFactPayloadSchema.safeParse(command.payload);
        return res.success ? { ok: true } : { ok: false, error: res.error.message };
      }
      case 'RESOLVE_DND_ATTACK': {
        const res = ResolveDndAttackPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        if (res.data.targetActorId && !state.investigators[res.data.targetActorId]) {
          return { ok: false, error: `找不到攻击目标: ${res.data.targetActorId}` };
        }
        try {
          assertValidDiceNotation(res.data.damageNotation);
          const criticalNotation = doubleDiceNotationForCrit(res.data.damageNotation);
          if (criticalNotation !== res.data.damageNotation) assertValidDiceNotation(criticalNotation);
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : '无效伤害骰表达式' };
        }
        return { ok: true };
      }
      case 'SAVING_THROW': {
        const res = SavingThrowPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'CAST_SPELL': {
        const res = CastSpellPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        if (inv.hp === 0) return { ok: false, error: `${inv.name} 当前生命值为 0，无法施法` };
        if (res.data.slotLevel > 0) {
          const pool = inv.spellSlots?.[String(res.data.slotLevel)];
          if (!pool || pool.current <= 0) {
            return { ok: false, error: `${inv.name} 没有剩余的 ${res.data.slotLevel} 环法术位` };
          }
        }
        return { ok: true };
      }
      case 'DEATH_SAVE': {
        const res = DeathSavePayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        if (inv.hp > 0) return { ok: false, error: `${inv.name} 当前生命值大于 0，无需进行死亡豁免` };
        if (
          (inv.deathSaves?.successes ?? 0) >= 3 || (inv.deathSaves?.failures ?? 0) >= 3 ||
          inv.conditions.includes('稳定') || inv.conditions.includes('阵亡')
        ) {
          return { ok: false, error: `${inv.name} 的死亡豁免已结束` };
        }
        return { ok: true };
      }
      case 'UPDATE_CONDITION': {
        const res = UpdateConditionPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        return { ok: true };
      }
      case 'TAKE_REST': {
        const res = TakeRestPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到冒险者: ${res.data.actorId}` };
        if (inv.conditions.includes('阵亡') || (inv.deathSaves?.failures ?? 0) >= 3 || (res.data.kind === 'long' && inv.hp === 0)) {
          return { ok: false, error: `${inv.name} 当前无法完成休整` };
        }
        if (res.data.kind === 'short' && res.data.hitDiceToSpend > dndHitDice(inv).current) {
          return { ok: false, error: `${inv.name} 的剩余生命骰不足` };
        }
        return { ok: true };
      }
      case 'APPLY_HEALING': {
        const res = ApplyHealingPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertDndActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到施救者: ${res.data.actorId}` };
        const target = state.investigators[res.data.targetActorId];
        if (!target) return { ok: false, error: `找不到治疗目标: ${res.data.targetActorId}` };
        if (target.conditions.includes('阵亡') || (target.deathSaves?.failures ?? 0) >= 3) {
          return { ok: false, error: `${target.name} 已阵亡，无法接受普通治疗` };
        }
        if (res.data.notation) {
          try {
            assertValidDiceNotation(res.data.notation);
          } catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : '无效治疗骰表达式' };
          }
        }
        return { ok: true };
      }
      default:
        return { ok: false, error: `D&D 5e 规则包不支持动作: ${command.actionType}` };
    }
  },

  adjudicate(state: WorldState, command: Command, rng: DiceSource): EventDraft[] {
    if (isMapAction(command.actionType)) return adjudicateMap(command.actionType, command.payload);
    if (isScenarioAction(command.actionType)) return adjudicateScenario(state, command, rng);
    if (isGameplayAction(command.actionType)) return adjudicateGameplay(state, command, rng);
    if (isDirectorAction(command.actionType)) return adjudicateDirectorAction(state, command);
    if (isMetaAction(command.actionType)) return adjudicateMetaAction(state, command);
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
        const bonusFromItem = inv.pendingBonusDie ? 1 : 0;
        const mods = resolveCheckModifiers(state, p.skillName, p.npcId);
        const bonusDice = p.bonusDice + bonusFromItem + (mods.npcFavored ? 1 : 0);
        const penaltyDice = p.penaltyDice + (mods.darknessPenalty ? 1 : 0);
        const r1 = rng.roll('1d20').total;
        let chosenRoll = r1;
        let rolls = [r1];
        if (bonusDice > 0 && penaltyDice === 0) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          chosenRoll = Math.max(r1, r2);
        } else if (penaltyDice > 0 && bonusDice === 0) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          chosenRoll = Math.min(r1, r2);
        }
        const evalRes = evaluateDnd5eDc(chosenRoll, modifier, p.difficulty);
        const npcOutcome = evaluateNpcSocialOutcome(state, {
          npcId: p.npcId,
          skillName: p.skillName,
          success: evalRes.success,
          tier: evalRes.tier
        });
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
              bonusDice,
              penaltyDice,
              tier: evalRes.tier,
              success: evalRes.success,
              reason: p.reason ?? '',
              consumedBonusDie: bonusFromItem > 0,
              ...(mods.npcFavored ? { npcFavored: true } : {}),
              ...(mods.darknessPenalty ? { darknessPenalty: true } : {}),
              ...(p.npcId ? { npcId: p.npcId } : {}),
              ...npcOutcome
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
            payload: { actorId: p.actorId, stat: p.stat, delta: p.delta, reason: p.reason ?? '', applyHpConditions: p.stat === 'hp' }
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
            payload: {
              ...p,
              applyHpConditions: p.hp !== undefined,
              summary: `更新了 ${p.name ?? state.investigators[p.actorId]?.name ?? p.actorId} 的角色卡数据`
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
            payload: {
              clueId: p.clueId,
              title: p.title,
              summary: p.summary,
              targetSeatId,
              ...(p.loopSliceId ? { loopSliceId: p.loopSliceId } : {}),
              ...(p.failForward ? { failForward: true } : {})
            }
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
        const { rollForInvestigatorIds, ...initiative } = SetInitiativePayloadSchema.parse(command.payload);
        const rolls = rollForInvestigatorIds && [...new Set(rollForInvestigatorIds)].map((actorId) => {
          const inv = state.investigators[actorId];
          const roll = rng.roll('1d20').total;
          return { actorId, name: inv.name, roll, modifier: dndAbilityMod(inv, '敏捷') };
        });
        if (rolls) {
          initiative.entries = rolls.map(({ actorId, name, roll, modifier }) => ({
            actorId, name, score: roll + modifier, isNpc: false
          })).sort((a, b) => b.score - a.score);
        }
        return [{ visibility: 'public', eventType: 'INITIATIVE_UPDATED', payload: { initiative, ...(rolls ? { rolls } : {}) } }];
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
      case 'RESOLVE_DND_ATTACK': {
        const p = ResolveDndAttackPayloadSchema.parse(command.payload);
        const attacker = state.investigators[p.actorId];
        const target = p.targetActorId ? state.investigators[p.targetActorId] : undefined;
        const targetName = target?.name ?? p.targetName;
        const targetAc = p.targetAc ?? target?.ac ?? 12;
        const r1 = rng.roll('1d20').total;
        let roll = r1;
        let rolls = [r1];
        if (p.advantage && !p.disadvantage) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          roll = Math.max(r1, r2);
        } else if (p.disadvantage && !p.advantage) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          roll = Math.min(r1, r2);
        }
        const critical = roll === 20;
        const fumble = roll === 1;
        const total = roll + p.attackBonus;
        const hit = critical || (!fumble && total >= targetAc);
        let damage = 0;
        let damageNotationUsed = p.damageNotation;
        let concentrationCheckDc: number | null = null;
        if (hit) {
          damageNotationUsed = critical ? doubleDiceNotationForCrit(p.damageNotation) : p.damageNotation;
          const dmgRoll = rng.roll(damageNotationUsed);
          damage = Math.max(0, Math.floor(dmgRoll.total));
          if (target && target.hp > 0 && target.conditions.includes('专注') && damage > 0 && damage < target.hp + (target.tempHp ?? 0)) {
            concentrationCheckDc = Math.max(10, Math.floor(damage / 2));
          }
        }
        return [
          {
            visibility: 'public',
            eventType: 'DND_ATTACK_RESOLVED',
            payload: {
              actorId: attacker.id,
              actorName: attacker.name,
              targetActorId: target?.id ?? null,
              targetName,
              attackName: p.attackName,
              attackBonus: p.attackBonus,
              targetAc,
              roll,
              rolls,
              total,
              advantage: p.advantage,
              disadvantage: p.disadvantage,
              critical,
              fumble,
              hit,
              damage,
              damageNotation: damageNotationUsed,
              concentrationCheckDc,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'SAVING_THROW': {
        const p = SavingThrowPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const ability = normalizeDndAbility(p.ability);
        const proficient = (inv.savingThrowProficiencies ?? []).map(normalizeDndAbility).includes(ability);
        const modifier = dndAbilityMod(inv, ability) + (proficient ? dndProficiencyBonus(inv.level) : 0);
        const r1 = rng.roll('1d20').total;
        let roll = r1;
        let rolls = [r1];
        if (p.advantage && !p.disadvantage) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          roll = Math.max(r1, r2);
        } else if (p.disadvantage && !p.advantage) {
          const r2 = rng.roll('1d20').total;
          rolls = [r1, r2];
          roll = Math.min(r1, r2);
        }
        const total = roll + modifier;
        const success = total >= p.dc;
        return [
          {
            visibility: 'public',
            eventType: 'SAVING_THROW_RESOLVED',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              ability,
              proficient,
              modifier,
              dc: p.dc,
              roll,
              rolls,
              total,
              success,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'CAST_SPELL': {
        const p = CastSpellPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const pool = p.slotLevel > 0 ? inv.spellSlots?.[String(p.slotLevel)] : undefined;
        return [
          {
            visibility: 'public',
            eventType: 'SPELL_CAST',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              spellName: p.spellName,
              slotLevel: p.slotLevel,
              remainingSlots: pool ? Math.max(0, pool.current - 1) : null,
              concentration: p.concentration,
              note: p.note ?? ''
            }
          }
        ];
      }
      case 'DEATH_SAVE': {
        const p = DeathSavePayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const roll = rng.roll('1d20').total;
        const outcome = roll === 20 ? 'revive' : roll === 1 ? 'crit_fail' : roll >= 10 ? 'success' : 'failure';
        return [
          {
            visibility: 'public',
            eventType: 'DEATH_SAVE_RESOLVED',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              roll,
              outcome,
              successesDelta: outcome === 'success' ? 1 : 0,
              failuresDelta: outcome === 'crit_fail' ? 2 : outcome === 'failure' ? 1 : 0
            }
          }
        ];
      }
      case 'UPDATE_CONDITION': {
        const p = UpdateConditionPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        return [
          {
            visibility: 'public',
            eventType: 'CONDITION_UPDATED',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              op: p.op,
              condition: p.condition
            }
          }
        ];
      }
      case 'TAKE_REST': {
        const p = TakeRestPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const hitDice = dndHitDice(inv);
        if (p.kind === 'short') {
          const spent = Math.min(Math.max(0, p.hitDiceToSpend), hitDice.current);
          const conMod = dndAbilityMod(inv, '体质');
          let healed = 0;
          const rolls: number[] = [];
          for (let i = 0; i < spent; i++) {
            const r = rng.roll(hitDice.die).total;
            rolls.push(r);
            healed += Math.max(0, r + conMod);
          }
          return [
            {
              visibility: 'public',
              eventType: 'REST_TAKEN',
              payload: {
                actorId: inv.id,
                actorName: inv.name,
                kind: 'short',
                hitDiceSpent: spent,
                rolls,
                hpRestored: Math.max(0, Math.min(inv.maxHp - inv.hp, healed)),
                initializeHitDice: !inv.hitDice && spent > 0,
                slotsRestored: false
              }
            }
          ];
        }
        const hitDiceRecovered = Math.max(1, Math.floor(hitDice.max / 2));
        return [
          {
            visibility: 'public',
            eventType: 'REST_TAKEN',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              kind: 'long',
              hitDiceSpent: 0,
              hitDiceRecovered,
              hpRestored: Math.max(0, inv.maxHp - inv.hp),
              slotsRestored: true,
              clearTempHp: true
            }
          }
        ];
      }
      case 'APPLY_HEALING': {
        const p = ApplyHealingPayloadSchema.parse(command.payload);
        const healer = state.investigators[p.actorId];
        const target = state.investigators[p.targetActorId];
        const notation = p.notation ?? (p.mode === 'potion' ? '2d4+2' : p.mode === 'spell' ? '1d8+3' : '1d4');
        const roll = rng.roll(notation);
        const amount = Math.max(0, Math.floor(roll.total));
        return [
          {
            visibility: 'public',
            eventType: 'HEALING_APPLIED',
            payload: {
              actorId: healer.id,
              actorName: healer.name,
              targetActorId: target.id,
              targetName: target.name,
              mode: p.mode,
              notation: roll.notation,
              amount,
              stabilized: target.hp === 0,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      default:
        return [];
    }
  },

  reduce(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
    if (isMapEvent(event.eventType)) return applyMapEvent(state, event);
    if (isScenarioEvent(event.eventType)) return applyScenarioEvent(state, event);
    if (isGameplayEvent(event.eventType)) return applyGameplayEvent(state, event);
    if (isDirectorEvent(event.eventType)) return applyDirectorEvent(state, event);
    if (isMetaEvent(event.eventType)) return applyMetaEvent(state, event);
    const next: WorldState = structuredClone(state);
    switch (event.eventType) {
      case 'DIALOGUE_SPOKEN': {
        next.round += 1;
        return next;
      }
      case 'SKILL_CHECK_RESOLVED': {
        next.round += 1;
        noteResolvedCheck(next, event.payload);
        if (event.payload.tier === 'critical') {
          next.momentum = Math.min(3, (next.momentum ?? 0) + 1);
        } else if (event.payload.tier === 'fumble' && (next.momentum ?? 0) > 0) {
          next.momentum = Math.max(0, (next.momentum ?? 0) - 1);
        }
        return next;
      }
      case 'DND_ATTACK_RESOLVED': {
        next.round += 1;
        const targetId = typeof event.payload.targetActorId === 'string' ? event.payload.targetActorId : '';
        const hit = Boolean(event.payload.hit);
        const damage = Number(event.payload.damage ?? 0);
        const target = targetId ? next.investigators[targetId] : undefined;
        if (hit && target && damage > 0) {
          const temp = target.tempHp ?? 0;
          const absorbed = Math.min(temp, damage);
          target.tempHp = temp - absorbed;
          const remaining = damage - absorbed;
          target.hp = Math.max(0, target.hp - remaining);
          if (target.hp === 0) {
            if (!target.conditions.includes('倒地')) target.conditions.push('倒地');
            if (!target.conditions.includes('昏迷')) target.conditions.push('昏迷');
            target.conditions = target.conditions.filter((c) => c !== '专注');
          }
        }
        return next;
      }
      case 'SAVING_THROW_RESOLVED': {
        next.round += 1;
        return next;
      }
      case 'SPELL_CAST': {
        next.round += 1;
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const slotLevel = Number(event.payload.slotLevel ?? 0);
        if (inv) {
          if (slotLevel > 0 && inv.spellSlots?.[String(slotLevel)]) {
            inv.spellSlots[String(slotLevel)].current = Math.max(0, inv.spellSlots[String(slotLevel)].current - 1);
          }
          if (event.payload.concentration && !inv.conditions.includes('专注')) {
            inv.conditions.push('专注');
          }
        }
        return next;
      }
      case 'DEATH_SAVE_RESOLVED': {
        next.round += 1;
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        if (inv) {
          const ds = (inv.deathSaves = inv.deathSaves ?? { successes: 0, failures: 0 });
          const outcome = String(event.payload.outcome ?? '');
          if (outcome === 'revive') {
            inv.hp = 1;
            inv.deathSaves = { successes: 0, failures: 0 };
            inv.conditions = inv.conditions.filter((c) => c !== '昏迷' && c !== '稳定');
          } else {
            ds.successes = Math.min(3, ds.successes + Number(event.payload.successesDelta ?? 0));
            ds.failures = Math.min(3, ds.failures + Number(event.payload.failuresDelta ?? 0));
            if (ds.successes >= 3 && !inv.conditions.includes('稳定')) inv.conditions.push('稳定');
            if (ds.failures >= 3 && !inv.conditions.includes('阵亡')) inv.conditions.push('阵亡');
          }
        }
        return next;
      }
      case 'CONDITION_UPDATED': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const op = String(event.payload.op ?? '');
        const cond = String(event.payload.condition ?? '').trim();
        if (inv && cond) {
          if (op === 'add' && !inv.conditions.includes(cond)) inv.conditions.push(cond);
          if (op === 'remove') inv.conditions = inv.conditions.filter((c) => c !== cond);
        }
        return next;
      }
      case 'REST_TAKEN': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const kind = String(event.payload.kind ?? '');
        if (inv) {
          if (kind === 'short') {
            const spent = Number(event.payload.hitDiceSpent ?? 0);
            const restored = Number(event.payload.hpRestored ?? 0);
            const previousHp = inv.hp;
            inv.hp = Math.min(inv.maxHp, inv.hp + restored);
            if (event.payload.initializeHitDice && !inv.hitDice) inv.hitDice = dndHitDice(inv);
            if (inv.hitDice) {
              inv.hitDice.current = Math.max(0, inv.hitDice.current - spent);
            }
            if (restored > 0 && event.payload.initializeHitDice !== undefined) applyDndHpConditions(inv, previousHp);
          } else if (kind === 'long') {
            inv.hp = inv.maxHp;
            if (event.payload.clearTempHp && inv.tempHp !== undefined) inv.tempHp = 0;
            if (inv.spellSlots) {
              for (const k of Object.keys(inv.spellSlots)) {
                inv.spellSlots[k].current = inv.spellSlots[k].max;
              }
            }
            if (inv.hitDice) {
              const recovered = Number(event.payload.hitDiceRecovered ?? Math.max(1, Math.floor(inv.hitDice.max / 2)));
              inv.hitDice.current = Math.min(inv.hitDice.max, inv.hitDice.current + recovered);
            }
            inv.deathSaves = { successes: 0, failures: 0 };
            inv.conditions = inv.conditions.filter((c) => c !== '昏迷' && c !== '稳定');
          }
        }
        return next;
      }
      case 'HEALING_APPLIED': {
        const target = next.investigators[String(event.payload.targetActorId ?? '')];
        const amount = Number(event.payload.amount ?? 0);
        if (target) {
          target.hp = Math.max(0, Math.min(target.maxHp, target.hp + amount));
          if (target.hp > 0) {
            target.deathSaves = { successes: 0, failures: 0 };
            target.conditions = target.conditions.filter((c) => c !== '昏迷' && c !== '稳定');
          }
        }
        return next;
      }
      case 'STAT_CHANGED': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const stat = event.payload.stat as 'hp' | 'luck';
        const delta = Number(event.payload.delta ?? 0);
        if (inv) {
          const previousHp = inv.hp;
          if (stat === 'hp') inv.hp = Math.max(0, Math.min(inv.maxHp, inv.hp + delta));
          if (stat === 'luck') inv.luck = Math.max(0, Math.min(99, inv.luck + delta));
          if (event.payload.applyHpConditions) applyDndHpConditions(inv, previousHp);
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
          const previousHp = inv.hp;
          if (typeof p.name === 'string') inv.name = p.name;
          if (typeof p.occupation === 'string') inv.occupation = p.occupation;
          if (typeof p.maxHp === 'number') inv.maxHp = Math.max(1, p.maxHp);
          if (typeof p.hp === 'number') inv.hp = Math.max(0, Math.min(inv.maxHp, p.hp));
          if (typeof p.luck === 'number') inv.luck = Math.max(0, Math.min(99, p.luck));
          if (typeof p.ac === 'number') inv.ac = p.ac;
          if (typeof p.level === 'number') inv.level = p.level;
          if (typeof p.tempHp === 'number') inv.tempHp = Math.max(0, p.tempHp);
          if (p.spellSlots && typeof p.spellSlots === 'object') {
            inv.spellSlots = structuredClone(p.spellSlots as Record<string, { current: number; max: number }>);
          }
          if (p.hitDice && typeof p.hitDice === 'object') {
            inv.hitDice = structuredClone(p.hitDice as { current: number; max: number; die: string });
          }
          if (p.deathSaves && typeof p.deathSaves === 'object') {
            inv.deathSaves = structuredClone(p.deathSaves as { successes: number; failures: number });
          }
          if (Array.isArray(p.savingThrowProficiencies)) {
            inv.savingThrowProficiencies = p.savingThrowProficiencies.map(String);
          }
          if (typeof p.notes === 'string') inv.notes = p.notes;
          if (p.avatarDataUrl !== undefined) {
            inv.avatarDataUrl = typeof p.avatarDataUrl === 'string' && p.avatarDataUrl ? p.avatarDataUrl : null;
          }
          if (p.attributes && typeof p.attributes === 'object') {
            inv.attributes = { ...(inv.attributes ?? {}), ...(p.attributes as Record<string, number>) };
          }
          if (p.skills && typeof p.skills === 'object') {
            inv.skills = { ...inv.skills, ...(p.skills as Record<string, number>) };
          }
          if (Array.isArray(p.inventory)) inv.inventory = p.inventory.map(String);
          if (p.applyHpConditions) applyDndHpConditions(inv, previousHp);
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
          if (!existing) {
            next.discoveredClues.push({
              id: clueId,
              ...(typeof event.payload.handoutTemplate === 'string' ? { handoutTemplate: event.payload.handoutTemplate } : {}),
              title,
              summary,
              visibleSeatId: targetSeatId,
              ...(typeof event.payload._loopSliceId === 'string'
                ? { loopSliceId: event.payload._loopSliceId }
                : typeof event.payload.loopSliceId === 'string' && event.payload.loopSliceId
                ? { loopSliceId: event.payload.loopSliceId }
                : {})
            });
          } else if (existing.visibleSeatId && !targetSeatId) {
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
        const prevLoc = next.scene.location;
        const nextBackdrop =
          event.payload.backdropDataUrl !== undefined
            ? typeof event.payload.backdropDataUrl === 'string' && event.payload.backdropDataUrl
              ? event.payload.backdropDataUrl
              : null
            : next.scene.backdropDataUrl;
        const nextLoc = String(event.payload.location ?? next.scene.location);
        next.scene = {
          location: nextLoc,
          time: String(event.payload.time ?? next.scene.time),
          tension: String(event.payload.tension ?? next.scene.tension),
          ...(nextBackdrop !== undefined ? { backdropDataUrl: nextBackdrop } : {})
        };
        if (nextLoc !== prevLoc) {
          next.sceneDarkness = false;
          next.illuminated = false;
        }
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
installRollFeel(Dnd5eSubsetRuleset);
