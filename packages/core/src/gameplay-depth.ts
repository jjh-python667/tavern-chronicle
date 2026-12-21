import type { DiceSource } from './dice.js';
import {
  GEAR_CATALOG,
  gearEffectLabel,
  isMedicalEffect,
  makeGear,
  starterGearFor
} from './gear-catalog.js';
import type { Command, DeductionDef, EventDraft, GearEffect, GearItem, InvestigatorState, Seat, WorldState } from './types.js';
import { SubmitDeductionPayloadSchema, UseItemPayloadSchema } from './schemas.js';

export { GEAR_CATALOG, gearEffectLabel, isMedicalEffect, makeGear, starterGearFor };
export type { GearTemplate } from './gear-catalog.js';

export const GAMEPLAY_ACTIONS = ['USE_ITEM', 'SUBMIT_DEDUCTION'] as const;
export type GameplayAction = (typeof GAMEPLAY_ACTIONS)[number];

const GAMEPLAY_EVENTS = new Set(['ITEM_USED', 'DEDUCTION_SOLVED', 'DEDUCTION_MISSED']);
const VISUAL_SKILLS = new Set(['侦查', '察觉', '搜索', '侦察', '远程射击', '射击', '远程攻击', '弓术']);
const ATTITUDE_ORDER = ['hostile', 'wary', 'neutral', 'friendly', 'trusted'] as const;
const ATTITUDE_LABEL: Record<string, string> = {
  hostile: '敌对', wary: '警惕', neutral: '中立', friendly: '友善', trusted: '信任'
};

export function isGameplayAction(actionType: string): actionType is GameplayAction {
  return (GAMEPLAY_ACTIONS as readonly string[]).includes(actionType);
}

export function isGameplayEvent(eventType: string): boolean {
  return GAMEPLAY_EVENTS.has(eventType);
}

export function depthSeed(seed?: Partial<WorldState>): Partial<WorldState> {
  return {
    ...(seed?.deductions !== undefined ? { deductions: structuredClone(seed.deductions) } : {}),
    ...(seed?.solvedDeductionIds !== undefined ? { solvedDeductionIds: [...seed.solvedDeductionIds] } : {}),
    ...(seed?.illuminated ? { illuminated: true } : {}),
    ...(seed?.sceneDarkness ? { sceneDarkness: true } : {}),
    ...(seed?.failureStreak ? { failureStreak: seed.failureStreak } : {}),
    ...(seed?.partyBond !== undefined ? { partyBond: seed.partyBond } : {}),
    ...(seed?.momentum !== undefined ? { momentum: seed.momentum } : {}),
    ...(seed?.omenTension !== undefined ? { omenTension: seed.omenTension } : {})
  };
}

export function inferNpcId(state: WorldState, npcId: string | undefined, reason?: string): string | undefined {
  const tracks = state.npcTracks ?? [];
  if (npcId && tracks.some((npc) => npc.id === npcId)) return npcId;
  const text = reason ?? '';
  if (!text) return npcId;
  const exact = tracks.find((npc) => text.includes(npc.name));
  if (exact) return exact.id;
  const short = tracks.filter((npc) => {
    const tail = npc.name.slice(-2);
    return tail.length === 2 && text.includes(tail);
  });
  return short.length === 1 ? short[0].id : npcId;
}

export function checkDiceAdjust(
  state: WorldState,
  inv: InvestigatorState,
  skillName: string,
  npcId: string | undefined,
  requestedBonus: number,
  requestedPenalty: number
): { bonus: number; penalty: number; fromItem: boolean; favored: boolean; darkness: boolean } {
  let bonus = requestedBonus + (inv.pendingBonusDie ? 1 : 0);
  let penalty = requestedPenalty;
  const npc = npcId ? state.npcTracks?.find((row) => row.id === npcId) : undefined;
  const favored = Boolean(npc?.favoredSkills?.includes(skillName));
  if (favored) bonus += 1;
  const darkness = Boolean(state.sceneDarkness) && !state.illuminated && VISUAL_SKILLS.has(skillName);
  if (darkness) penalty += 1;
  const cap = state.rulesetPackId === 'dnd5e-subset' ? 1 : 2;
  bonus = Math.min(cap, Math.max(0, bonus));
  penalty = Math.min(cap, Math.max(0, penalty));
  const net = bonus - penalty;
  return {
    bonus: net > 0 ? net : 0,
    penalty: net < 0 ? -net : 0,
    fromItem: Boolean(inv.pendingBonusDie),
    favored,
    darkness
  };
}

export function projectDeductions(state: WorldState, isGm: boolean): DeductionDef[] | undefined {
  if (!state.deductions) return undefined;
  const solved = new Set(state.solvedDeductionIds ?? []);
  return state.deductions.map((row) => {
    if (isGm || solved.has(row.id)) return row;
    return { id: row.id, title: row.title, hint: row.hint, requiredClueIds: [], summary: '' };
  });
}

export function projectNpcForAudience<T extends { attitude: string; gmAgenda?: string; secretHint?: string }>(npc: T, isGm: boolean): T {
  if (isGm) return npc;
  const { gmAgenda: _agenda, secretHint, ...rest } = npc;
  const open = npc.attitude === 'friendly' || npc.attitude === 'trusted';
  return (open && secretHint ? { ...rest, secretHint } : rest) as T;
}

function ownsActor(seat: Seat, actorId: string): boolean {
  if (seat.role === 'gm') return true;
  return seat.actorId === actorId;
}

function findGear(inv: InvestigatorState, itemId?: string, itemName?: string): { index: number; item: GearItem } | null {
  const gear = inv.gear ?? [];
  const index = gear.findIndex((item) => (itemId && item.id === itemId) || (itemName && item.name === itemName));
  if (index < 0) return null;
  return { index, item: gear[index] };
}

export function validateGameplay(state: WorldState, command: Command, seat: Seat): { ok: true } | { ok: false; error: string } {
  if (command.actionType === 'USE_ITEM') {
    const parsed = UseItemPayloadSchema.safeParse(command.payload);
    if (!parsed.success) return { ok: false, error: '道具用法不完整' };
    if (!parsed.data.itemId && !parsed.data.itemName) return { ok: false, error: '请指定要使用的道具' };
    if (!ownsActor(seat, parsed.data.actorId)) return { ok: false, error: '只能使用自己角色的道具' };
    const inv = state.investigators[parsed.data.actorId];
    if (!inv || inv.isEnemy) return { ok: false, error: '找不到持有这件道具的角色' };
    const held = findGear(inv, parsed.data.itemId, parsed.data.itemName);
    const name = parsed.data.itemName ?? held?.item.name ?? '';
    const catalog = GEAR_CATALOG[name] ?? (held ? null : GEAR_CATALOG[parsed.data.itemId ?? '']);
    if (!held && !catalog) return { ok: false, error: '背包里没有这件道具' };
    if (!held && name && !inv.inventory.includes(name)) return { ok: false, error: '背包里没有这件道具' };
    const uses = held ? held.item.uses : catalog?.uses ?? 0;
    if (uses <= 0 || held?.item.exhausted) return { ok: false, error: '这件道具已经用尽' };
    const targetId = parsed.data.targetActorId ?? parsed.data.actorId;
    const target = state.investigators[targetId];
    if (!target) return { ok: false, error: '找不到道具的使用对象' };
    const effect = held?.item.effect ?? catalog?.effect;
    if (effect && isMedicalEffect(effect)) {
      if (target.isEnemy) return { ok: false, error: '这件道具不能用在敌对目标身上' };
      const down = target.hp <= 0 || target.conditions.includes('阵亡');
      if (down) return { ok: false, error: '对方已经倒下，这件道具救不回来' };
      if (effect.type === 'heal_hp' && target.hp >= target.maxHp) return { ok: false, error: '生命已经满了，不必浪费次数' };
      if (effect.type === 'restore_san' && target.san >= target.maxSan) return { ok: false, error: '理智已经稳住，不必浪费次数' };
    }
    return { ok: true };
  }
  if (command.actionType === 'SUBMIT_DEDUCTION') {
    const parsed = SubmitDeductionPayloadSchema.safeParse(command.payload);
    if (!parsed.success) return { ok: false, error: '请点选两条到三条线索再验证' };
    if (!ownsActor(seat, parsed.data.actorId)) return { ok: false, error: '只能提交自己的推理' };
    if (!state.investigators[parsed.data.actorId]) return { ok: false, error: '找不到推理的角色' };
    const unique = new Set(parsed.data.clueIds);
    if (unique.size !== parsed.data.clueIds.length) return { ok: false, error: '同一条线索不用重复点选' };
    for (const clueId of parsed.data.clueIds) {
      const clue = state.discoveredClues.find((row) => row.id === clueId);
      const visible = clue && (seat.role === 'gm' || !clue.visibleSeatId || clue.visibleSeatId === seat.id);
      if (!visible) return { ok: false, error: '包含尚未发现的线索' };
    }
    const matched = matchDeduction(state, parsed.data.clueIds);
    if (matched && (state.solvedDeductionIds ?? []).includes(matched.id)) {
      return { ok: false, error: '这条推理已经成立' };
    }
    return { ok: true };
  }
  return { ok: false, error: '未知的玩法动作' };
}

function matchDeduction(state: WorldState, clueIds: string[]): DeductionDef | undefined {
  const given = new Set(clueIds);
  return (state.deductions ?? []).find((row) => {
    if (row.requiredClueIds.length !== given.size) return false;
    return row.requiredClueIds.every((id) => given.has(id));
  });
}

function healAmount(effect: GearEffect, rng: DiceSource): number {
  if (effect.notation) return Math.max(0, rng.roll(effect.notation).total);
  return Math.max(0, effect.amount ?? 0);
}

export function adjudicateGameplay(state: WorldState, command: Command, rng: DiceSource): EventDraft[] {
  if (command.actionType === 'USE_ITEM') {
    const parsed = UseItemPayloadSchema.parse(command.payload);
    const inv = state.investigators[parsed.actorId];
    const held = findGear(inv, parsed.itemId, parsed.itemName);
    const name = held?.item.name ?? parsed.itemName ?? '';
    const effect = held?.item.effect ?? GEAR_CATALOG[name].effect;
    const targetId = parsed.targetActorId ?? parsed.actorId;
    const target = state.investigators[targetId];
    const before = held?.item.uses ?? GEAR_CATALOG[name].uses;
    const amount = effect.type === 'heal_hp' ? healAmount(effect, rng) : effect.type === 'restore_san' ? effect.amount ?? 0 : 0;
    return [{
      visibility: 'public',
      eventType: 'ITEM_USED',
      payload: {
        actorId: inv.id,
        actorName: inv.name,
        itemId: held?.item.id ?? `${inv.id}:${name}`,
        itemName: name,
        kind: held?.item.kind ?? GEAR_CATALOG[name].kind,
        effect: effect.type,
        amount,
        usesBefore: before,
        usesAfter: Math.max(0, before - 1),
        materialized: !held,
        targetActorId: target.id,
        targetName: target.name,
        allyAid: target.id !== inv.id && isMedicalEffect(effect),
        summary: describeItemUse(inv.name, name, target.name, effect.type, amount)
      }
    }];
  }

  const parsed = SubmitDeductionPayloadSchema.parse(command.payload);
  const inv = state.investigators[parsed.actorId];
  const matched = matchDeduction(state, parsed.clueIds);
  if (!matched || (state.solvedDeductionIds ?? []).includes(matched.id)) {
    return [{
      visibility: 'public',
      eventType: 'DEDUCTION_MISSED',
      payload: {
        actorId: inv.id,
        actorName: inv.name,
        clueIds: parsed.clueIds,
        guess: parsed.guess ?? '',
        note: partialDeductionNote(state, parsed.clueIds)
      }
    }];
  }
  return [{
    visibility: 'public',
    eventType: 'DEDUCTION_SOLVED',
    payload: {
      actorId: inv.id,
      actorName: inv.name,
      deductionId: matched.id,
      title: matched.title,
      summary: matched.summary,
      clueIds: parsed.clueIds,
      guess: parsed.guess ?? '',
      unlockClueId: matched.unlockClueId ?? '',
      unlockClueTitle: matched.unlockClueTitle ?? '',
      unlockClueSummary: matched.unlockClueSummary ?? '',
      momentumReward: matched.momentumReward ?? 1,
      bondReward: matched.bondReward ?? 1,
      clockId: matched.clockAdvance?.clockId ?? '',
      clockDelta: matched.clockAdvance?.delta ?? 0
    }
  }];
}

function describeItemUse(actor: string, item: string, target: string, effect: string, amount: number): string {
  if (effect === 'heal_hp') return `${actor}用「${item}」为${target}处理伤口，回复 ${amount} 点生命。`;
  if (effect === 'restore_san') return `${actor}用「${item}」让${target}稳住心神，回复 ${amount} 点理智。`;
  if (effect === 'grant_bonus_die') return `${actor}用「${item}」为下一次检定备好一枚奖励骰。`;
  if (effect === 'grant_momentum') return `${actor}用「${item}」把队伍的势头往前推了一步。`;
  return `${actor}点亮「${item}」。💡 驱散黑暗，全队视野恢复。`;
}

function partialDeductionNote(state: WorldState, clueIds: string[]): string {
  const solved = new Set(state.solvedDeductionIds ?? []);
  const open = (state.deductions ?? []).filter((row) => !solved.has(row.id));
  const hits = clueIds.filter((id) => open.some((row) => row.requiredClueIds.includes(id))).length;
  if (hits === 1) return '其中一条线索似乎很关键，试着换另一条与它搭配。';
  return '这几条线索还对不上，先收着，不会因此受罚。';
}

export function applyGameplayEvent(state: WorldState, event: Pick<{ eventType: string; payload: Record<string, unknown> }, 'eventType' | 'payload'>): WorldState {
  const next = structuredClone(state);
  const p = event.payload;
  if (event.eventType === 'ITEM_USED') {
    const actor = next.investigators[String(p.actorId ?? '')];
    const target = next.investigators[String(p.targetActorId ?? p.actorId ?? '')];
    if (actor) {
      const gear = actor.gear ?? [];
      const itemId = String(p.itemId ?? '');
      const itemName = String(p.itemName ?? '');
      let index = gear.findIndex((item) => item.id === itemId || item.name === itemName);
      if (index < 0 && p.materialized === true && GEAR_CATALOG[itemName]) {
        const created = makeGear(itemId || `${actor.id}:${itemName}`, itemName);
        if (created) {
          created.uses = Number(p.usesBefore ?? created.uses);
          gear.push(created);
          index = gear.length - 1;
        }
      }
      if (index >= 0) {
        const usesAfter = Math.max(0, Number(p.usesAfter ?? gear[index].uses - 1));
        gear[index] = { ...gear[index], uses: usesAfter, exhausted: usesAfter <= 0 };
      }
      actor.gear = gear;
      if (p.effect === 'grant_bonus_die') {
        const beneficiary = target ?? actor;
        beneficiary.pendingBonusDie = true;
      }
    }
    if (target && p.effect === 'heal_hp') {
      target.hp = Math.max(0, Math.min(target.maxHp, target.hp + Number(p.amount ?? 0)));
    }
    if (target && p.effect === 'restore_san') {
      target.san = Math.max(0, Math.min(target.maxSan, target.san + Number(p.amount ?? 0)));
    }
    if (p.effect === 'grant_momentum') next.momentum = Math.min(3, (next.momentum ?? 0) + 1);
    if (p.effect === 'clear_darkness') {
      next.illuminated = true;
      next.sceneDarkness = false;
      if (actor) actor.conditions = actor.conditions.filter((row) => row !== '黑暗' && row !== '目盲');
    }
    return next;
  }
  if (event.eventType === 'DEDUCTION_SOLVED') {
    const id = String(p.deductionId ?? '');
    const solved = new Set(next.solvedDeductionIds ?? []);
    if (id && !solved.has(id)) {
      solved.add(id);
      next.solvedDeductionIds = [...solved];
      next.momentum = Math.min(3, (next.momentum ?? 0) + Number(p.momentumReward ?? 1));
      const unlockId = String(p.unlockClueId ?? '');
      if (unlockId && !next.discoveredClues.some((clue) => clue.id === unlockId)) {
        next.discoveredClues.push({
          id: unlockId,
          title: String(p.unlockClueTitle || '被推理揭开的线索'),
          summary: String(p.unlockClueSummary || p.summary || '')
        });
      }
      const clockId = String(p.clockId ?? '');
      const delta = Number(p.clockDelta ?? 0);
      if (clockId && delta > 0 && next.clocks) {
        next.clocks = next.clocks.map((clock) => clock.id === clockId
          ? { ...clock, current: Math.min(clock.max, clock.current + delta) }
          : clock);
      }
    }
    return next;
  }
  return next;
}

export function noteResolvedCheck(state: WorldState, payload: Record<string, unknown>): void {
  const actor = state.investigators[String(payload.actorId ?? '')];
  if (actor && payload.consumedBonusDie === true) actor.pendingBonusDie = false;
}

export function socialAftermath(state: WorldState, payload: Record<string, unknown>): EventDraft[] {
  const npcId = String(payload.npcId ?? '');
  if (!npcId || !state.npcTracks) return [];
  const npc = state.npcTracks.find((row) => row.id === npcId);
  if (!npc) return [];
  const skill = String(payload.skillName ?? '交涉');
  const success = payload.success === true;
  const tier = String(payload.tier ?? '');
  const location = state.scene.location;
  const sameScene = npc.shiftLocation === location;
  const shifts = sameScene ? (npc.attitudeShifts ?? 0) : 0;
  const streak = success ? (npc.successStreak ?? 0) + 1 : 0;
  let delta = 0;
  if (tier === 'fumble') delta = -1;
  else if (success && (tier === 'critical' || tier === 'extreme' || streak >= 2)) delta = 1;
  const idx = ATTITUDE_ORDER.indexOf(npc.attitude as (typeof ATTITUDE_ORDER)[number]);
  let nextAttitude = npc.attitude;
  let applied = 0;
  if (delta > 0 && shifts >= 2) delta = 0;
  if (delta !== 0 && idx >= 0) {
    const nextIdx = Math.max(0, Math.min(ATTITUDE_ORDER.length - 1, idx + delta));
    if (nextIdx !== idx) {
      nextAttitude = ATTITUDE_ORDER[nextIdx];
      applied = 1;
    }
  }
  const label = ATTITUDE_LABEL[nextAttitude] ?? nextAttitude;
  const memory = tier === 'fumble'
    ? `「${skill}」露了馅，惹恼了${npc.name}${applied ? `，态度转为${label}` : ''}`
    : success
      ? `用「${skill}」稳住了${npc.name}${applied ? `，态度转为${label}` : ''}`
      : `用「${skill}」试探${npc.name}，没有谈拢`;
  const events: EventDraft[] = [{
    visibility: 'public',
    eventType: 'NPC_ATTITUDE_UPDATED',
    payload: {
      npcId,
      name: npc.name,
      attitude: nextAttitude,
      previousAttitude: npc.attitude,
      reason: memory,
      memory,
      successStreak: streak,
      attitudeShifts: shifts + applied,
      shiftLocation: location
    }
  }];
  const rising = applied > 0 && (nextAttitude === 'friendly' || nextAttitude === 'trusted');
  const wasClosed = npc.attitude !== 'friendly' && npc.attitude !== 'trusted';
  if (rising && wasClosed && npc.secretHint && !npc.secretShared) {
    events.push({
      visibility: 'public',
      eventType: 'NPC_CONFIDED',
      payload: { npcId, name: npc.name, secretHint: npc.secretHint, attitude: nextAttitude }
    });
  }
  return events;
}
