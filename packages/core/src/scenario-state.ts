import type { DiceSource } from './dice.js';
import { buildDestinyDraw, type DestinyChoice, type OpenDestiny } from './destiny-deck.js';
import {
  AdvanceClockPayloadSchema,
  DrawDestinyPayloadSchema,
  InterveneDestinyPayloadSchema,
  NudgeOmenPayloadSchema,
  ResolveDestinyChoicePayloadSchema,
  RevealDestinyPayloadSchema,
  SpendMomentumPayloadSchema,
  UpdateNpcAttitudePayloadSchema
} from './schemas.js';
import type { Command, EventDraft, GameEvent, InvestigatorState, Seat, WorldState } from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

export const SCENARIO_ACTIONS = [
  'ADVANCE_CLOCK',
  'UPDATE_NPC_ATTITUDE',
  'DRAW_DESTINY',
  'SPEND_MOMENTUM',
  'RESOLVE_DESTINY_CHOICE',
  'INTERVENE_DESTINY',
  'REVEAL_DESTINY_EVENT',
  'NUDGE_OMEN'
] as const;
export type ScenarioAction = (typeof SCENARIO_ACTIONS)[number];

function fallbackRng(): DiceSource {
  return {
    roll: (notation: string) => ({ notation, rolls: [1], total: 1, detail: notation }),
    rollD100WithModifiers: () => ({ total: 50, unitsDie: 0, tensDice: [5], chosenTens: 5, bonusDice: 0, penaltyDice: 0 })
  };
}

function resolveChoice(
  state: WorldState,
  choice: DestinyChoice,
  actor: InvestigatorState | undefined,
  rng: DiceSource
): Record<string, unknown> {
  if (state.rulesetPackId === 'dnd5e-subset') {
    const roll = rng.roll('1d20').total;
    const modifier = Number(actor?.skills[choice.skill] ?? actor?.attributes?.[choice.skill] ?? 0);
    const dc = choice.difficulty === 'extreme' ? 20 : choice.difficulty === 'hard' ? 15 : 12;
    const total = roll + modifier;
    const success = roll === 20 || (roll !== 1 && total >= dc);
    const tier = roll === 20 ? 'critical' : roll === 1 ? 'fumble' : success ? (total >= dc + 5 ? 'hard' : 'regular') : 'failure';
    return { roll, rolls: [roll], total, dc, requiredThreshold: dc, modifier, tier, success, dieType: 'd20', skillName: choice.skill };
  }
  const d100 = rng.rollD100WithModifiers(0, 0);
  const skillValue = Number(actor?.skills[choice.skill] ?? 25);
  const fumble = d100.total >= 96;
  const success = !fumble && d100.total <= skillValue;
  const tier = fumble
    ? 'fumble'
    : d100.total <= 1
      ? 'critical'
      : success && d100.total <= Math.floor(skillValue / 5)
        ? 'extreme'
        : success && d100.total <= Math.floor(skillValue / 2)
          ? 'hard'
          : success
            ? 'regular'
            : 'failure';
  return {
    roll: d100.total,
    unitsDie: d100.unitsDie,
    tensDice: d100.tensDice,
    chosenTens: d100.chosenTens,
    skillValue,
    requiredThreshold: skillValue,
    tier,
    success,
    dieType: 'd100',
    skillName: choice.skill
  };
}

export function isScenarioAction(action: string): action is ScenarioAction {
  return (SCENARIO_ACTIONS as readonly string[]).includes(action);
}

export function isScenarioEvent(eventType: string): boolean {
  return (
    eventType === 'CLOCK_ADVANCED' ||
    eventType === 'NPC_ATTITUDE_UPDATED' ||
    eventType === 'DESTINY_CARD_DRAWN' ||
    eventType === 'DESTINY_ATMOSPHERE' ||
    eventType === 'DESTINY_CHOICE_RESOLVED' ||
    eventType === 'DESTINY_INTERVENED' ||
    eventType === 'DESTINY_REVEALED' ||
    eventType === 'OMEN_NUDGED' ||
    eventType === 'MOMENTUM_SPENT' ||
    eventType === 'NPC_CONFIDED'
  );
}

export function validateScenario(state: WorldState, command: Command, seat: Seat): ValidationResult {
  if (command.actionType === 'SPEND_MOMENTUM') {
    const res = SpendMomentumPayloadSchema.safeParse(command.payload);
    if (!res.success) return { ok: false, error: res.error.message };
    if ((state.momentum ?? 0) < 1) {
      return { ok: false, error: '当前团队势头不足（需先通过大成功、线索解锁或命运卡累积势头）' };
    }
    if (seat.role === 'player' && seat.actorId && seat.actorId !== res.data.actorId) {
      return { ok: false, error: '只能为自己的角色消耗团队势头' };
    }
    if (!state.investigators[res.data.actorId]) {
      return { ok: false, error: `找不到角色: ${res.data.actorId}` };
    }
    return { ok: true };
  }

  if (command.actionType === 'RESOLVE_DESTINY_CHOICE' || command.actionType === 'INTERVENE_DESTINY') {
    const open = state.openDestiny;
    if (!open || open.revealed === false && open.hidden && seat.role !== 'gm' && command.actionType === 'RESOLVE_DESTINY_CHOICE') {
      return { ok: false, error: open?.hidden ? '这张命运牌仍只有主持人看得见' : '当前没有待决的命运抉择' };
    }
    if (!open) return { ok: false, error: '当前没有待决的命运抉择' };
    if (command.actionType === 'RESOLVE_DESTINY_CHOICE') {
      const parsed = ResolveDestinyChoicePayloadSchema.safeParse(command.payload);
      if (!parsed.success) return { ok: false, error: parsed.error.message };
      const choice = open.choices?.find((c) => c.id === parsed.data.choiceId);
      if (!choice) return { ok: false, error: '这张命运牌没有这个选项' };
      const actorId = parsed.data.actorId ?? open.actorId ?? '';
      if (actorId && !state.investigators[actorId]) return { ok: false, error: `找不到角色: ${actorId}` };
      if (seat.role === 'player' && seat.actorId && actorId && seat.actorId !== actorId) {
        return { ok: false, error: '只能为自己的角色做出命运抉择' };
      }
      return { ok: true };
    }
    if (open.intervened) return { ok: false, error: '这张命运牌已经改写过一次' };
    const parsed = InterveneDestinyPayloadSchema.safeParse(command.payload);
    if (!parsed.success) return { ok: false, error: parsed.error.message };
    if (seat.role === 'player' && open.hidden && !open.revealed) {
      return { ok: false, error: '你还看不见这张命运牌，不能改写' };
    }
    if (parsed.data.payWith === 'luck') {
      if (state.rulesetPackId === 'dnd5e-subset') return { ok: false, error: '只有 CoC 调查能用 5 点幸运改写命运' };
      const actorId = parsed.data.actorId ?? seat.actorId ?? open.actorId ?? '';
      const inv = actorId ? state.investigators[actorId] : undefined;
      if (!inv) return { ok: false, error: '找不到支付幸运的角色' };
      if (seat.role === 'player' && seat.actorId && seat.actorId !== inv.id) {
        return { ok: false, error: '只能消耗自己的幸运' };
      }
      if (inv.luck < 5) return { ok: false, error: '幸运不足 5 点，无法改写命运' };
      return { ok: true };
    }
    if ((state.momentum ?? 0) < 1) return { ok: false, error: '团队势头不足，无法改写命运' };
    return { ok: true };
  }

  if (seat.role !== 'gm') {
    return { ok: false, error: '仅 GM 席位可执行该剧本/命运操作' };
  }
  if (command.actionType === 'DRAW_DESTINY') {
    const res = DrawDestinyPayloadSchema.safeParse(command.payload);
    if (!res.success) return { ok: false, error: res.error.message };
    if (res.data.actorId && !state.investigators[res.data.actorId]) {
      return { ok: false, error: `找不到指定角色: ${res.data.actorId}` };
    }
    return { ok: true };
  }
  if (command.actionType === 'ADVANCE_CLOCK') {
    const res = AdvanceClockPayloadSchema.safeParse(command.payload);
    if (!res.success) return { ok: false, error: res.error.message };
    const existing = state.clocks?.find((c) => c.id === res.data.clockId);
    if (!existing && !res.data.title) {
      return { ok: false, error: `找不到进度时钟: ${res.data.clockId}` };
    }
    return { ok: true };
  }
  if (command.actionType === 'NUDGE_OMEN') {
    const res = NudgeOmenPayloadSchema.safeParse(command.payload);
    return res.success ? { ok: true } : { ok: false, error: res.error.message };
  }
  if (command.actionType === 'REVEAL_DESTINY_EVENT') {
    if (!state.openDestiny?.hidden || state.openDestiny.revealed) {
      return { ok: false, error: '没有可揭晓的暗命运' };
    }
    return { ok: true };
  }
  if (command.actionType === 'UPDATE_NPC_ATTITUDE') {
    const res = UpdateNpcAttitudePayloadSchema.safeParse(command.payload);
    if (!res.success) return { ok: false, error: res.error.message };
    const existing = state.npcTracks?.find((n) => n.id === res.data.npcId);
    if (!existing && !res.data.name) {
      return { ok: false, error: `找不到 NPC 记录: ${res.data.npcId}` };
    }
    return { ok: true };
  }
  return { ok: false, error: `未知剧本动作: ${command.actionType}` };
}

export function adjudicateScenario(state: WorldState, command: Command, rng?: DiceSource): EventDraft[] {
  if (command.actionType === 'DRAW_DESTINY') {
    const p = DrawDestinyPayloadSchema.parse(command.payload);
    const targetActor =
      (p.actorId ? state.investigators[p.actorId] : undefined) ??
      Object.values(state.investigators).find((i) => !i.isEnemy);
    const drawn = buildDestinyDraw(state, rng ?? fallbackRng(), {
      cardId: p.cardId,
      visibility: p.visibility,
      actorId: targetActor?.id ?? null
    });
    return drawn.events;
  }
  if (command.actionType === 'NUDGE_OMEN') {
    const p = NudgeOmenPayloadSchema.parse(command.payload);
    const current = state.omenTension ?? 0;
    const summed = Math.max(0, Math.min(6, current + p.delta));
    const fired = summed >= 6 && p.delta > 0;
    const events: EventDraft[] = [
      {
        visibility: 'public',
        eventType: 'OMEN_NUDGED',
        payload: {
          delta: p.delta,
          omenDelta: p.delta,
          omenTensionAfter: fired ? 0 : summed
        }
      }
    ];
    if (fired && rng) {
      events.push(
        ...buildDestinyDraw({ ...state, omenTension: 0 }, rng, {
          actorId: Object.values(state.investigators).find((i) => !i.isEnemy)?.id ?? null
        }).events
      );
    }
    return events;
  }
  if (command.actionType === 'RESOLVE_DESTINY_CHOICE') {
    const p = ResolveDestinyChoicePayloadSchema.parse(command.payload);
    const open = state.openDestiny;
    const choice = open?.choices?.find((c) => c.id === p.choiceId);
    if (!open || !choice) return [];
    const actorId = p.actorId ?? open.actorId ?? Object.keys(state.investigators)[0] ?? '';
    const actor = state.investigators[actorId];
    const rolled = resolveChoice(state, choice, actor, rng ?? fallbackRng());
    const success = rolled.success;
    const momentumDelta = success ? (choice.successMomentum ?? 0) : (choice.failureMomentum ?? 0);
    const hpDelta = success ? (choice.successHp ?? 0) : (choice.failureHp ?? 0);
    const luckDelta = success ? (choice.successLuck ?? 0) : (choice.failureLuck ?? 0);
    const bondDelta = 1 + (success ? (choice.successBond ?? 0) : (choice.failureBond ?? 0));
    return [
      {
        visibility: open.hidden && !open.revealed ? 'gm_only' : 'public',
        eventType: 'DESTINY_CHOICE_RESOLVED',
        payload: {
          cardId: open.cardId,
          title: open.title,
          choiceId: choice.id,
          choiceLabel: choice.label,
          skill: choice.skill,
          actorId: actor?.id ?? actorId,
          actorName: actor?.name ?? actorId,
          ...rolled,
          success,
          momentumDelta,
          hpDelta,
          luckDelta,
          bondDelta,
          clearOpenDestiny: true,
          applyNow: true
        }
      }
    ];
  }
  if (command.actionType === 'INTERVENE_DESTINY') {
    const p = InterveneDestinyPayloadSchema.parse(command.payload);
    const open = state.openDestiny;
    if (!open) return [];
    const actorId = p.actorId ?? open.actorId ?? Object.keys(state.investigators)[0] ?? null;
    const costMomentum = p.payWith === 'momentum' ? -1 : 0;
    const costLuck = p.payWith === 'luck' ? -5 : 0;
    const drawn = buildDestinyDraw(
      { ...state, recentDestinyIds: [...(state.recentDestinyIds ?? []), open.cardId] },
      rng ?? fallbackRng(),
      {
        visibility: open.hidden && !open.revealed ? 'gm_only' : 'public',
        actorId,
        avoidIds: [open.cardId],
        intervened: true
      }
    );
    const replacement = drawn.events[0];
    return [
      {
        visibility: open.hidden && !open.revealed ? 'gm_only' : 'public',
        eventType: 'DESTINY_INTERVENED',
        payload: {
          previousCardId: open.cardId,
          payWith: p.payWith,
          actorId,
          actorName: actorId ? state.investigators[actorId]?.name ?? actorId : null,
          momentumDelta: costMomentum + (open.effectsApplied ? -(open.momentumDelta ?? 0) : 0),
          luckDelta: costLuck + (open.effectsApplied ? -(open.luckDelta ?? 0) : 0),
          hpDelta: open.effectsApplied ? -(open.hpDelta ?? 0) : 0,
          applyNow: true,
          clearOpenDestiny: true
        }
      },
      ...drawn.events.map((ev) =>
        ev === replacement
          ? {
              ...ev,
              payload: {
                ...ev.payload,
                intervened: true,
                openDestiny: ev.payload.openDestiny
                  ? { ...(ev.payload.openDestiny as OpenDestiny), intervened: true }
                  : ev.payload.openDestiny
              }
            }
          : ev
      )
    ];
  }
  if (command.actionType === 'REVEAL_DESTINY_EVENT') {
    RevealDestinyPayloadSchema.parse(command.payload);
    const open = state.openDestiny;
    if (!open || !open.hidden || open.revealed) return [];
    const hasChoices = Boolean(open.choices && open.choices.length >= 2);
    return [
      {
        visibility: 'public',
        eventType: 'DESTINY_REVEALED',
        payload: {
          cardId: open.cardId,
          kind: open.kind,
          title: open.title,
          subtitle: open.subtitle,
          description: open.description,
          effectHint: open.effectHint,
          choices: open.choices ?? null,
          actorId: open.actorId,
          actorName: open.actorId ? state.investigators[open.actorId]?.name ?? null : null,
          momentumDelta: hasChoices ? 0 : open.momentumDelta,
          luckDelta: hasChoices ? 0 : open.luckDelta,
          hpDelta: hasChoices ? 0 : open.hpDelta,
          applyNow: !hasChoices && !open.effectsApplied,
          openDestiny: { ...open, hidden: false, revealed: true, effectsApplied: !hasChoices || open.effectsApplied },
          clearOpenDestiny: false
        }
      }
    ];
  }
  if (command.actionType === 'SPEND_MOMENTUM') {
    const p = SpendMomentumPayloadSchema.parse(command.payload);
    const inv = state.investigators[p.actorId];
    return [
      {
        visibility: 'public',
        eventType: 'MOMENTUM_SPENT',
        payload: {
          actorId: p.actorId,
          actorName: p.actorName ?? inv?.name ?? p.actorId,
          amount: 1,
          remaining: Math.max(0, (state.momentum ?? 0) - 1),
          purpose: p.purpose ?? '激发团队势头，扭转当前战局'
        }
      }
    ];
  }
  if (command.actionType === 'ADVANCE_CLOCK') {
    const p = AdvanceClockPayloadSchema.parse(command.payload);
    const existing = state.clocks?.find((c) => c.id === p.clockId);
    const max = p.max ?? existing?.max ?? 6;
    const prev = existing?.current ?? 0;
    const current = Math.max(0, Math.min(max, prev + p.delta));
    const visibility = existing?.visibility ?? p.visibility ?? 'public';
    return [
      {
        visibility: visibility === 'gm_only' ? 'gm_only' : 'public',
        eventType: 'CLOCK_ADVANCED',
        payload: {
          clockId: p.clockId,
          title: p.title ?? existing?.title ?? p.clockId,
          delta: p.delta,
          previous: prev,
          current,
          max,
          visibility,
          reason: p.reason ?? ''
        }
      }
    ];
  }
  if (command.actionType === 'UPDATE_NPC_ATTITUDE') {
    const p = UpdateNpcAttitudePayloadSchema.parse(command.payload);
    const existing = state.npcTracks?.find((n) => n.id === p.npcId);
    return [
      {
        visibility: 'public',
        eventType: 'NPC_ATTITUDE_UPDATED',
        payload: {
          npcId: p.npcId,
          name: p.name ?? existing?.name ?? p.npcId,
          previousAttitude: existing?.attitude ?? 'neutral',
          attitude: p.attitude,
          locationId: p.locationId ?? existing?.locationId,
          publicSummary: p.publicSummary ?? existing?.publicSummary ?? '',
          reason: p.reason ?? ''
        }
      }
    ];
  }
  return [];
}

export function applyScenarioEvent(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
  const next = structuredClone(state);
  if (
    event.eventType === 'DESTINY_CARD_DRAWN' ||
    event.eventType === 'DESTINY_CHOICE_RESOLVED' ||
    event.eventType === 'DESTINY_INTERVENED' ||
    event.eventType === 'DESTINY_REVEALED'
  ) {
    const p = event.payload;
    if (p.deferred === true || p.applyNow === false) return next;
    const mDelta = Number(p.momentumDelta ?? 0);
    if (mDelta !== 0) {
      next.momentum = Math.max(0, Math.min(3, (next.momentum ?? 0) + mDelta));
    }
    const actorId = typeof p.actorId === 'string' ? p.actorId : '';
    const inv = actorId ? next.investigators[actorId] : undefined;
    if (inv) {
      const luckDelta = Number(p.luckDelta ?? 0);
      if (luckDelta !== 0) {
        inv.luck = Math.max(0, Math.min(99, inv.luck + luckDelta));
      }
      const hpDelta = Number(p.hpDelta ?? 0);
      if (hpDelta !== 0) {
        inv.hp = Math.max(1, Math.min(inv.maxHp, inv.hp + hpDelta));
      }
    }
    if (p.darkenScene === true || p.title === '灯光骤灭') {
      next.sceneDarkness = true;
      next.illuminated = false;
    }
    return next;
  }
  if (event.eventType === 'MOMENTUM_SPENT') {
    const amt = Math.max(1, Number(event.payload.amount ?? 1));
    next.momentum = Math.max(0, (next.momentum ?? 0) - amt);
    return next;
  }
  if (event.eventType === 'CLOCK_ADVANCED') {
    const p = event.payload;
    const clockId = String(p.clockId ?? '');
    if (!clockId) return next;
    const clocks = (next.clocks = next.clocks ?? []);
    const idx = clocks.findIndex((c) => c.id === clockId);
    const max = Math.max(1, Number(p.max ?? (idx >= 0 ? clocks[idx].max : 6)));
    const current = Math.max(0, Math.min(max, Number(p.current ?? 0)));
    const visibility = p.visibility === 'gm_only' ? 'gm_only' : 'public';
    if (idx === -1) {
      clocks.push({
        id: clockId,
        title: String(p.title ?? clockId),
        current,
        max,
        visibility
      });
    } else {
      clocks[idx] = {
        ...clocks[idx],
        title: typeof p.title === 'string' && p.title ? p.title : clocks[idx].title,
        current,
        max,
        visibility
      };
    }
    return next;
  }
  if (event.eventType === 'NPC_ATTITUDE_UPDATED') {
    const p = event.payload;
    const npcId = String(p.npcId ?? '');
    if (!npcId) return next;
    const list = (next.npcTracks = next.npcTracks ?? []);
    const idx = list.findIndex((n) => n.id === npcId);
    const attitude = (p.attitude as NonNullable<WorldState['npcTracks']>[number]['attitude']) ?? 'neutral';
    if (idx === -1) {
      list.push({
        id: npcId,
        name: String(p.name ?? npcId),
        attitude,
        ...(typeof p.locationId === 'string' ? { locationId: p.locationId } : {}),
        publicSummary: String(p.publicSummary ?? '')
      });
    } else {
      list[idx] = {
        ...list[idx],
        name: typeof p.name === 'string' && p.name ? p.name : list[idx].name,
        attitude,
        ...(typeof p.locationId === 'string' ? { locationId: p.locationId } : {}),
        ...(typeof p.publicSummary === 'string' && p.publicSummary ? { publicSummary: p.publicSummary } : {}),
        ...(typeof p.memory === 'string' && p.memory
          ? { memories: [...(list[idx].memories ?? []), p.memory].slice(-5) }
          : {}),
        ...(typeof p.successStreak === 'number' ? { successStreak: p.successStreak } : {}),
        ...(typeof p.attitudeShifts === 'number' ? { attitudeShifts: p.attitudeShifts } : {}),
        ...(typeof p.shiftLocation === 'string' ? { shiftLocation: p.shiftLocation } : {})
      };
    }
    return next;
  }
  if (event.eventType === 'NPC_CONFIDED') {
    const p = event.payload;
    const npcId = String(p.npcId ?? '');
    const npc = next.npcTracks?.find((row) => row.id === npcId);
    if (npc) npc.secretShared = true;
    return next;
  }
  return next;
}
