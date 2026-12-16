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
  ChangeScenePayloadSchema,
  EstablishFactPayloadSchema,
  GmPublishNarrationPayloadSchema,
  GmSecretNotePayloadSchema,
  GrowSkillsPayloadSchema,
  ItemPayloadSchema,
  RequestCheckPayloadSchema,
  ResolveCocCombatPayloadSchema,
  RevealCluePayloadSchema,
  RollDicePayloadSchema,
  SanCheckPayloadSchema,
  SetInitiativePayloadSchema,
  ShareHandoutPayloadSchema,
  SpeakPayloadSchema,
  UpdateConditionPayloadSchema,
  UpdateInvestigatorPayloadSchema,
  UpdateSummaryPayloadSchema,
  WhisperPayloadSchema
} from '../schemas.js';
import { assertValidDiceNotation, type DiceSource } from '../dice.js';
import { COC7E_BOUTS_OF_MADNESS } from './chargen.js';
import type { CheckDifficulty, CheckTier, Command, EventDraft, GameEvent, Seat, WorldState } from '../types.js';
import type { RulesetPack, ValidationResult } from './interface.js';

const COC_TIER_RANK: Record<CheckTier, number> = {
  fumble: 0,
  failure: 1,
  regular: 2,
  hard: 3,
  extreme: 4,
  critical: 5
};

function assertCocActorOwned(seat: Seat, actorId: string): ValidationResult {
  if (seat.role === 'gm') return { ok: true };
  if (seat.role === 'player' && seat.actorId === actorId) return { ok: true };
  return { ok: false, error: '仅 GM 或该调查员所属玩家可执行此操作' };
}

function cocIsDying(inv: WorldState['investigators'][string]): boolean {
  return inv.hp === 0 && (
    inv.conditions.includes('濒死') ||
    (inv.conditions.includes('昏迷/濒死') && inv.conditions.includes('重伤'))
  );
}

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
      ...SCENARIO_ACTIONS,
      ...GAMEPLAY_ACTIONS,
      ...DIRECTOR_ACTIONS,
      ...META_ACTIONS,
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
      'UPDATE_SUMMARY',
      'RESOLVE_COC_COMBAT',
      'APPLY_HEALING',
      'GROW_SKILLS',
      'UPDATE_CONDITION'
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
      case 'RESOLVE_COC_COMBAT': {
        const res = ResolveCocCombatPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertCocActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        const attacker = state.investigators[res.data.actorId];
        if (!attacker) return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        if (attacker.skills[res.data.attackSkill] === undefined) {
          return { ok: false, error: `调查员 ${attacker.name} 没有战斗技能: ${res.data.attackSkill}` };
        }
        if (res.data.targetActorId && !state.investigators[res.data.targetActorId]) {
          return { ok: false, error: `找不到目标调查员: ${res.data.targetActorId}` };
        }
        try {
          assertValidDiceNotation(res.data.damageNotation);
          if (res.data.damageBonus?.trim()) assertValidDiceNotation(res.data.damageBonus);
          if (res.data.defenseMode === 'fight_back') {
            assertValidDiceNotation(res.data.counterDamageNotation);
            if (res.data.counterDamageBonus?.trim()) assertValidDiceNotation(res.data.counterDamageBonus);
          }
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : '无效伤害表达式' };
        }
        return { ok: true };
      }
      case 'APPLY_HEALING': {
        const res = ApplyHealingPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertCocActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到施救者: ${res.data.actorId}` };
        const target = state.investigators[res.data.targetActorId];
        if (!target) return { ok: false, error: `找不到治疗目标: ${res.data.targetActorId}` };
        if (target.conditions.includes('阵亡')) return { ok: false, error: `${target.name} 已阵亡，无法治疗` };
        if (cocIsDying(target) && res.data.mode !== 'first_aid') {
          return { ok: false, error: `${target.name} 濒死，必须先用急救稳定` };
        }
        if (res.data.mode === 'first_aid' && target.hp === 0 && target.conditions.includes('已稳定')) {
          return { ok: false, error: `${target.name} 已稳定，请使用医学治疗` };
        }
        if (res.data.notation && (
          (res.data.mode === 'first_aid' && res.data.notation.trim() !== '1') ||
          (res.data.mode === 'medicine' && res.data.notation.trim().toLowerCase() !== '1d3')
        )) {
          return { ok: false, error: '急救恢复 1 HP，医学治疗恢复 1d3 HP' };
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
      case 'GROW_SKILLS': {
        const res = GrowSkillsPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertCocActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        const inv = state.investigators[res.data.actorId];
        if (!inv) return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        const checked = inv.checkedSkills ?? [];
        const targets = res.data.skills?.length ? res.data.skills : checked;
        if (targets.length === 0) return { ok: false, error: '当前没有可进行幕间成长的已勾选技能' };
        for (const sk of targets) {
          if (inv.skills[sk] === undefined) return { ok: false, error: `调查员 ${inv.name} 没有技能: ${sk}` };
          if (!checked.includes(sk)) return { ok: false, error: `技能尚未勾选成长: ${sk}` };
        }
        return { ok: true };
      }
      case 'UPDATE_CONDITION': {
        const res = UpdateConditionPayloadSchema.safeParse(command.payload);
        if (!res.success) return { ok: false, error: res.error.message };
        const own = assertCocActorOwned(seat, res.data.actorId);
        if (!own.ok) return own;
        if (!state.investigators[res.data.actorId]) return { ok: false, error: `找不到调查员: ${res.data.actorId}` };
        return { ok: true };
      }
      default:
        return { ok: false, error: `未知动作类型: ${command.actionType}` };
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
        const skillValue = p.skillName === '幸运' ? inv.luck : inv.skills[p.skillName];
        const bonusFromItem = inv.pendingBonusDie ? 1 : 0;
        const mods = resolveCheckModifiers(state, p.skillName, p.npcId);
        const effBonus = Math.min(2, p.bonusDice + bonusFromItem + (mods.npcFavored ? 1 : 0));
        const effPenalty = Math.min(2, p.penaltyDice + (mods.darknessPenalty ? 1 : 0));
        const d100 = rng.rollD100WithModifiers(effBonus, effPenalty);
        const evalRes = evaluateCoc7eTier(d100.total, skillValue, p.difficulty);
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
        const sanLoss = Math.min(inv.san, Math.max(0, Math.floor(lossRoll.total)));
        const temporaryInsanityTriggered = sanLoss >= 5;
        const priorSessionLoss = inv.sanLostInSession ?? 0;
        const indefiniteThreshold = Math.max(1, Math.ceil((inv.san + priorSessionLoss) / 5));
        const indefiniteInsanityTriggered =
          !inv.conditions.includes('不定性疯狂') &&
          priorSessionLoss < indefiniteThreshold &&
          priorSessionLoss + sanLoss >= indefiniteThreshold;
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
              indefiniteInsanityTriggered,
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
              targetSeatId,
              ...(p.loopSliceId ? { loopSliceId: p.loopSliceId } : {}),
              ...(p.failForward ? { failForward: true } : {})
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
      case 'RESOLVE_COC_COMBAT': {
        const p = ResolveCocCombatPayloadSchema.parse(command.payload);
        const attacker = state.investigators[p.actorId];
        const target = p.targetActorId ? state.investigators[p.targetActorId] : undefined;
        const targetName = target?.name ?? p.targetName;
        const attackSkillValue = attacker.skills[p.attackSkill];
        const attD100 = rng.rollD100WithModifiers(p.attackBonusDice, p.attackPenaltyDice);
        const attEval = evaluateCoc7eTier(attD100.total, attackSkillValue, 'regular');
        const defenseSkill = p.defenseSkill ?? (p.defenseMode === 'fight_back' ? '格斗' : '闪避');

        let defenseRoll: number | null = null;
        let defenseTier: CheckTier | null = null;
        let defenseSkillValue: number | null = null;
        let winner: 'attacker' | 'defender' | 'miss' = 'miss';

        if (p.defenseMode === 'none') {
          winner = attEval.success ? 'attacker' : 'miss';
        } else {
          defenseSkillValue =
            (target ? target.skills[defenseSkill] : undefined) ??
            p.defenseSkillValue ??
            (p.defenseMode === 'dodge' ? 35 : 40);
          const defD100 = rng.rollD100WithModifiers(p.defenseBonusDice, p.defensePenaltyDice);
          const defEval = evaluateCoc7eTier(defD100.total, defenseSkillValue, 'regular');
          defenseRoll = defD100.total;
          defenseTier = defEval.tier;

          if (p.defenseMode === 'dodge') {
            if (!attEval.success) {
              winner = 'miss';
            } else if (!defEval.success) {
              winner = 'attacker';
            } else {
              // CoC 7e: defender wins ties when dodging
              winner = COC_TIER_RANK[attEval.tier] > COC_TIER_RANK[defEval.tier] ? 'attacker' : 'defender';
            }
          } else {
            // fight_back: attacker wins ties
            if (!attEval.success && !defEval.success) {
              winner = 'miss';
            } else if (
              attEval.success &&
              (!defEval.success || COC_TIER_RANK[attEval.tier] >= COC_TIER_RANK[defEval.tier])
            ) {
              winner = 'attacker';
            } else {
              winner = 'defender';
            }
          }
        }

        let damage = 0;
        let damageDetail = '';
        let damagedActorId: string | null = null;
        let majorWoundTriggered = false;
        let conCheckSuggested = false;
        let woundOutcome: 'unconscious' | 'dying' | 'dead' | null = null;

        if (winner === 'attacker' || (winner === 'defender' && p.defenseMode === 'fight_back')) {
          const counter = winner === 'defender';
          const baseRoll = rng.roll(counter ? p.counterDamageNotation : p.damageNotation);
          const bonusNotation = (counter ? p.counterDamageBonus : p.damageBonus)?.trim();
          const bonusRoll = bonusNotation ? rng.roll(bonusNotation) : null;
          damage = Math.max(0, Math.floor(baseRoll.total + (bonusRoll?.total ?? 0)));
          damageDetail = bonusRoll
            ? `${baseRoll.notation}(${baseRoll.total}) + DB ${bonusRoll.notation}(${bonusRoll.total}) = ${damage}`
            : `${baseRoll.notation} = ${damage}`;
          damagedActorId = winner === 'attacker' ? (target?.id ?? null) : attacker.id;
          const victim = damagedActorId ? state.investigators[damagedActorId] : undefined;
          if (victim && damage > 0) {
            majorWoundTriggered = damage >= Math.ceil(victim.maxHp / 2);
            if (damage >= victim.maxHp) {
              woundOutcome = 'dead';
            } else if (damage >= victim.hp) {
              woundOutcome = majorWoundTriggered || victim.conditions.includes('重伤') ? 'dying' : 'unconscious';
            } else {
              conCheckSuggested = majorWoundTriggered;
            }
          }
        }

        return [
          {
            visibility: 'public',
            eventType: 'COC_COMBAT_RESOLVED',
            payload: {
              actorId: attacker.id,
              actorName: attacker.name,
              targetActorId: target?.id ?? null,
              targetName,
              attackSkill: p.attackSkill,
              attackSkillValue,
              attackRoll: attD100.total,
              attackTier: attEval.tier,
              attackSuccess: attEval.success,
              defenseMode: p.defenseMode,
              defenseSkill: p.defenseMode === 'none' ? null : defenseSkill,
              defenseSkillValue,
              defenseRoll,
              defenseTier,
              winner,
              damage,
              damageDetail,
              damagedActorId,
              majorWoundTriggered,
              conCheckSuggested,
              woundOutcome,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'APPLY_HEALING': {
        const p = ApplyHealingPayloadSchema.parse(command.payload);
        const healer = state.investigators[p.actorId];
        const target = state.investigators[p.targetActorId];
        const notation = p.notation ?? (p.mode === 'first_aid' ? '1' : p.mode === 'medicine' ? '1d3' : '1d6');
        const stabilizeOnly = p.mode === 'first_aid' && cocIsDying(target);
        const amount = stabilizeOnly
          ? 0
          : Math.max(0, Math.min(target.maxHp - target.hp, Math.floor(rng.roll(notation).total)));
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
              notation: notation.trim(),
              amount,
              stabilized: stabilizeOnly || (target.hp === 0 && amount > 0),
              stabilizeOnly,
              reason: p.reason ?? ''
            }
          }
        ];
      }
      case 'GROW_SKILLS': {
        const p = GrowSkillsPayloadSchema.parse(command.payload);
        const inv = state.investigators[p.actorId];
        const skills = [...new Set(p.skills?.length ? p.skills : (inv.checkedSkills ?? []))];
        const results = skills.map((skillName) => {
          const before = inv.skills[skillName];
          const checkRoll = rng.rollD100WithModifiers(0, 0).total;
          const improved = checkRoll > before || checkRoll >= 96;
          const gain = improved ? Math.min(99 - before, Math.max(0, rng.roll('1d10').total)) : 0;
          return { skillName, before, checkRoll, improved, gain, after: before + gain };
        });
        return [
          {
            visibility: 'public',
            eventType: 'SKILLS_GROWN',
            payload: {
              actorId: inv.id,
              actorName: inv.name,
              results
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
        if (event.payload.success === true) {
          const actorId = String(event.payload.actorId ?? '');
          const skillName = String(event.payload.skillName ?? '');
          const inv = next.investigators[actorId];
          if (inv && skillName && skillName !== '幸运' && inv.skills[skillName] !== undefined) {
            const list = (inv.checkedSkills = inv.checkedSkills ?? []);
            if (!list.includes(skillName)) list.push(skillName);
          }
          if (event.payload.tier === 'critical') {
            next.momentum = Math.min(3, (next.momentum ?? 0) + 1);
          }
        } else if (event.payload.tier === 'fumble' && (next.momentum ?? 0) > 0) {
          next.momentum = Math.max(0, (next.momentum ?? 0) - 1);
        }
        return next;
      }
      case 'SAN_CHECK_RESOLVED': {
        next.round += 1;
        const actorId = String(event.payload.actorId ?? '');
        const sanLoss = Number(event.payload.sanLoss ?? 0);
        const inv = next.investigators[actorId];
        if (inv) {
          inv.san = Math.max(0, Math.min(inv.maxSan, inv.san - sanLoss));
          inv.sanLostInSession = (inv.sanLostInSession ?? 0) + sanLoss;
          if (event.payload.temporaryInsanityTriggered) {
            if (!inv.conditions.includes('临时性疯狂')) {
              inv.conditions.push('临时性疯狂');
            }
            if (typeof event.payload.madnessSymptom === 'string' && event.payload.madnessSymptom) {
              const tag = `疯狂症状:${event.payload.madnessSymptom}`;
              if (!inv.conditions.includes(tag)) inv.conditions.push(tag);
            }
          }
          if (event.payload.indefiniteInsanityTriggered && !inv.conditions.includes('不定性疯狂')) {
            inv.conditions.push('不定性疯狂');
          }
        }
        return next;
      }
      case 'COC_COMBAT_RESOLVED': {
        next.round += 1;
        const actorId = String(event.payload.actorId ?? '');
        const attackSkill = String(event.payload.attackSkill ?? '');
        const attacker = next.investigators[actorId];
        if (attacker && event.payload.attackSuccess === true && attacker.skills[attackSkill] !== undefined) {
          const list = (attacker.checkedSkills = attacker.checkedSkills ?? []);
          if (!list.includes(attackSkill)) list.push(attackSkill);
        }
        const damagedActorId = typeof event.payload.damagedActorId === 'string' ? event.payload.damagedActorId : '';
        const damage = Number(event.payload.damage ?? 0);
        const victim = damagedActorId ? next.investigators[damagedActorId] : undefined;
        if (victim && damage > 0) {
          victim.hp = Math.max(0, victim.hp - damage);
          if (event.payload.majorWoundTriggered && !victim.conditions.includes('重伤')) {
            victim.conditions.push('重伤');
          }
          if (event.payload.woundOutcome === undefined) {
            if (victim.hp === 0 && !victim.conditions.includes('昏迷/濒死')) victim.conditions.push('昏迷/濒死');
          } else if (victim.hp === 0) {
            victim.conditions = victim.conditions.filter((c) => c !== '昏迷/濒死' && c !== '已稳定');
            if (event.payload.woundOutcome === 'dead') {
              victim.conditions = victim.conditions.filter((c) => c !== '昏迷' && c !== '濒死');
              if (!victim.conditions.includes('阵亡')) victim.conditions.push('阵亡');
            } else if (!victim.conditions.includes('阵亡')) {
              if (!victim.conditions.includes('昏迷')) victim.conditions.push('昏迷');
              if (event.payload.woundOutcome === 'dying' && !victim.conditions.includes('濒死')) {
                victim.conditions.push('濒死');
              }
            }
          }
        }
        return next;
      }
      case 'HEALING_APPLIED': {
        const target = next.investigators[String(event.payload.targetActorId ?? '')];
        const amount = Number(event.payload.amount ?? 0);
        if (target) {
          target.hp = Math.max(0, Math.min(target.maxHp, target.hp + amount));
          if (event.payload.stabilizeOnly) {
            target.conditions = target.conditions.filter((c) => c !== '濒死' && c !== '昏迷/濒死');
            if (!target.conditions.includes('昏迷')) target.conditions.push('昏迷');
            if (!target.conditions.includes('已稳定')) target.conditions.push('已稳定');
          } else if (target.hp > 0 && event.payload.stabilizeOnly === false) {
            target.conditions = target.conditions.filter((c) => !['昏迷/濒死', '昏迷', '濒死', '已稳定'].includes(c));
          } else if (target.hp > 0) {
            target.conditions = target.conditions.filter((c) => c !== '昏迷/濒死');
          }
        }
        return next;
      }
      case 'SKILLS_GROWN': {
        const inv = next.investigators[String(event.payload.actorId ?? '')];
        const results = Array.isArray(event.payload.results)
          ? (event.payload.results as Array<{ skillName?: string; after?: number }>)
          : [];
        if (inv) {
          const processed = new Set<string>();
          for (const r of results) {
            if (typeof r.skillName === 'string' && typeof r.after === 'number') {
              inv.skills[r.skillName] = Math.max(0, Math.min(99, r.after));
              processed.add(r.skillName);
            }
          }
          if (inv.checkedSkills) {
            inv.checkedSkills = inv.checkedSkills.filter((s) => !processed.has(s));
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
          if (Array.isArray(p.checkedSkills)) inv.checkedSkills = p.checkedSkills.map(String);
          if (typeof p.sanLostInSession === 'number') inv.sanLostInSession = Math.max(0, p.sanLostInSession);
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
      default:
        return next;
    }
  }
};

installRollFeel(Coc7eSubsetRuleset);
