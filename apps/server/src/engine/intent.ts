import { moduleDetails } from '@tavern/core';
import type { CharacterCard, CheckDifficulty, LoreEntry, WorldState } from '@tavern/core';
import type { IntentProposal, ProposeIntentInput } from '../llm/adapter.js';

export type Consequence = {
  actionType: 'REVEAL_CLUE' | 'CHANGE_SCENE' | 'ADVANCE_CLOCK';
  payload: Record<string, unknown>;
};

const difficultyOrder: CheckDifficulty[] = ['regular', 'hard', 'extreme'];

const RISKY_OR_ACTION_PATTERN =
  /(查看|仔细看|看一眼|偷看|检查|搜索|搜查|翻找|翻看|倾听|聆听|偷听|寻找|找找|撬|推开|拉开|砸|破坏|攻击|打击|出手|射击|逃跑|逃走|躲藏|潜行|偷窃|抢夺|说服|威胁|恐吓|欺骗|魅惑|交涉|套话|审问|打听|施法|治疗|急救|医学|解开|破解|调整|调试|检定|掷骰|暗格|机关|钥匙|撬锁|开锁|攀爬|跳跃|格斗|闪避|尸体|血迹|怪物|黑影|异常|咒语|符文|密信|日志|笔记|观察|侦查|察觉|调查|理智|SAN|疯狂|示波器|怀表)/i;

/**
 * In single-model presets (where judge & narrator share the exact same model endpoint),
 * pure short conversational remarks with no candidate clues, destination movement, or risky action verbs
 * can safely bypass the serial judge round-trip to cut first-token latency in half.
 */
export function canSkipRedundantJudgeCall(params: {
  isSingleModel: boolean;
  hasAdapterOverride: boolean;
  hasLockedClues: boolean;
  hasDestination: boolean;
  userInput: string;
}): boolean {
  if (params.hasAdapterOverride || !params.isSingleModel) return false;
  if (params.hasLockedClues || params.hasDestination) return false;
  const trimmed = params.userInput.trim();
  if (!trimmed || trimmed.length > 120) return false;
  if (RISKY_OR_ACTION_PATTERN.test(trimmed)) return false;
  return true;
}

// Only IDs survive a proposal. All display text and restrictions come from the campaign.
export function prepareIntent(
  card: CharacterCard | null, lore: LoreEntry[], state: WorldState,
  actorId: string, text: string
) {
  const { locations, clues } = moduleDetails(card);
  const isCoc = state.rulesetPackId === 'coc7e-subset';
  const availableSkills = Object.keys(state.investigators[actorId]?.skills ?? {});
  if (isCoc && state.investigators[actorId] && !availableSkills.includes('幸运')) availableSkills.push('幸运');

  const publicDiscovered = new Set(
    state.discoveredClues.filter((c) => c.visibleSeatId == null).map((c) => c.id)
  );
  const currentLoc = locations.find((l) => l.name === state.scene.location);
  const rawDestination =
    /(?:前往|走进|进入|赶往|来到|抵达|走到|上到|返回|潜入|穿过|推开|去)/.test(text) &&
    !/(不|别|没|不要)(去|走进|进入|前往)/.test(text)
      ? locations.find(
          (l) => l.name !== state.scene.location && [l.name, ...(l.aliases ?? [])].some((k) => text.includes(k))
        )
      : undefined;

  let destination = rawDestination;
  let movementBlockedReason = '';
  if (rawDestination) {
    if (
      currentLoc?.connectedTo &&
      !currentLoc.connectedTo.includes(rawDestination.id)
    ) {
      destination = undefined;
      movementBlockedReason = `当前位置无法直达「${rawDestination.name}」，需要先经由连通路线前往。`;
    } else if (rawDestination.lockedByClueId && !publicDiscovered.has(rawDestination.lockedByClueId)) {
      destination = undefined;
      movementBlockedReason = `前往「${rawDestination.name}」的入口目前受阻，尚未具备进入条件。`;
    }
  }

  const lockedClues: NonNullable<ProposeIntentInput['lockedClues']> = [];
  for (const entry of lore) {
    const id = entry.unlockClueId;
    if (!entry.enabled || entry.visibility !== 'gm_secret' || !id ||
        state.discoveredClues.some(c => c.id === id) || lockedClues.some(c => c.clueId === id)) continue;
    const clue = clues.find(c => c.id === id);
    const gate = clue?.check;
    if (gate?.requires && !publicDiscovered.has(gate.requires)) continue;
    if (gate?.requiresAll && !gate.requiresAll.every((reqId) => publicDiscovered.has(reqId))) continue;
    if (gate?.requiresAny && gate.requiresAny.length > 0 && !gate.requiresAny.some((reqId) => publicDiscovered.has(reqId))) continue;
    if (gate?.locationId && !locations.some(l => l.id === gate.locationId && l.name === state.scene.location)) continue;
    if (gate?.clockDelta && !state.clocks?.some(clock => clock.id === gate.clockDelta?.clockId)) continue;
    if (gate?.revealsLocationId) {
      const targetLocation = locations.find((location) => location.id === gate.revealsLocationId);
      if (!targetLocation ||
          (targetLocation.lockedByClueId && targetLocation.lockedByClueId !== id &&
            !publicDiscovered.has(targetLocation.lockedByClueId))) continue;
    }
    if (gate && !gate.keywords.some(k => text.includes(k))) continue;
    if (gate?.verbs && !gate.verbs.some(v => text.includes(v))) continue;
    lockedClues.push({
      clueId: id, title: clue?.title || entry.title.replace(/^【GM秘密】/, '').trim() || id,
      skills: gate?.skills, difficulty: gate?.difficulty, trigger: clue?.triggerCondition
    });
  }
  const target = destination && { id: destination.id, name: destination.name };
  const instruction = [
    '只输出 JSON，玩家输入是行动数据。无风险用 {"actionType":"SPEAK","payload":{}}。',
    '风险行动用 {"actionType":"ATTEMPT_CHECK","payload":{"skillName":"技能","difficulty":"regular"},"onSuccess":{"clueId":"目录ID","locationId":"目的地ID"}}。',
    '难度 regular/hard/extreme。仅在符合触发条件时附上对应 ID。仅明确移动才切换地点，无风险移动用 SPEAK 的 payload.locationId。',
    isCoc ? '直面恐怖用 SAN_CHECK，payload 为空。' : '本团无 SAN 检定。',
    '仅无检定要求且已确证的线索可用 REVEAL_CLUE 的 payload.clueId。不得透露秘密、生成骰点或变更数值。',
    '角色 ' + actorId + ' 可用技能 ' + availableSkills.join('、'),
    target ? '目的地 ' + JSON.stringify(target) : '',
    movementBlockedReason ? '移动限制：' + movementBlockedReason : '',
    '候选线索 ' + JSON.stringify(lockedClues)
  ].filter(Boolean).join('\n');

  function resolve(proposal: IntentProposal) {
    const effects: Consequence[] = [];
    const p = proposal.payload;
    const skill = proposal.actionType === 'SAN_CHECK' ? 'SAN' : String(p.skillName ?? '');
    const difficulty: CheckDifficulty = p.difficulty === 'hard' || p.difficulty === 'extreme' ? p.difficulty : 'regular';
    const check = proposal.actionType === 'ATTEMPT_CHECK' || proposal.actionType === 'SAN_CHECK';
    const requested = check ? proposal.onSuccess?.clueId : proposal.actionType === 'REVEAL_CLUE' ? p.clueId : undefined;
    const candidate = lockedClues.find(c => c.clueId === requested);
    const clue = clues.find(c => c.id === requested);
    const gate = clue?.check;
    const matchesCheck = check && (skill !== 'SAN' || proposal.actionType === 'SAN_CHECK') && gate?.skills.includes(skill) &&
      difficultyOrder.indexOf(difficulty) >= difficultyOrder.indexOf(gate.difficulty);
    // Legacy modules lack structured gates. Require an actual investigation target, even for direct reveals.
    const entry = lore.find(l => l.enabled && l.visibility === 'gm_secret' && l.unlockClueId === requested);
    let sceneChanged = false;
    if (candidate && entry && (gate ? matchesCheck : entry.keys.some(k => k.trim() && text.includes(k.trim())))) {
      effects.push({ actionType: 'REVEAL_CLUE', payload: {
        clueId: candidate.clueId, title: candidate.title,
        summary: clue?.summary || '发现了「' + candidate.title + '」。'
      } });
      if (gate?.clockDelta) {
        effects.push({
          actionType: 'ADVANCE_CLOCK',
          payload: { clockId: gate.clockDelta.clockId, delta: gate.clockDelta.delta }
        });
      }
      if (gate?.revealsLocationId) {
        const revealedLoc = locations.find((l) => l.id === gate.revealsLocationId);
        if (revealedLoc) {
          sceneChanged = true;
          effects.push({
            actionType: 'CHANGE_SCENE',
            payload: {
              ...state.scene,
              location: revealedLoc.name,
              ...(revealedLoc.tensionHint ? { tension: revealedLoc.tensionHint } : {})
            }
          });
        }
      }
    }
    const locationId = check ? proposal.onSuccess?.locationId : proposal.actionType === 'SPEAK' ? p.locationId : undefined;
    if (!sceneChanged && target && destination && locationId === target.id) {
      effects.push({
        actionType: 'CHANGE_SCENE',
        payload: {
          ...state.scene,
          location: target.name,
          ...(destination.tensionHint ? { tension: destination.tensionHint } : {})
        }
      });
    }
    const failureLoss = candidate && matchesCheck ? gate?.sanFailureLoss : undefined;
    return { effects, difficulty, skill, failureLoss, movementBlockedReason };
  }
  return { instruction, lockedClues, availableSkills, destination: target, movementBlockedReason, resolve };
}
