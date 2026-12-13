import type { DiceSource } from './dice.js';
import { listDestinyDeck, pickDestinyCardByIndex } from './destiny-deck.js';
import {
  AdvanceClockPayloadSchema,
  DrawDestinyPayloadSchema,
  SpendMomentumPayloadSchema,
  UpdateNpcAttitudePayloadSchema
} from './schemas.js';
import type { Command, EventDraft, GameEvent, Seat, WorldState } from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

export const SCENARIO_ACTIONS = ['ADVANCE_CLOCK', 'UPDATE_NPC_ATTITUDE', 'DRAW_DESTINY', 'SPEND_MOMENTUM'] as const;
export type ScenarioAction = (typeof SCENARIO_ACTIONS)[number];

export function isScenarioAction(action: string): action is ScenarioAction {
  return (SCENARIO_ACTIONS as readonly string[]).includes(action);
}

export function isScenarioEvent(eventType: string): boolean {
  return (
    eventType === 'CLOCK_ADVANCED' ||
    eventType === 'NPC_ATTITUDE_UPDATED' ||
    eventType === 'DESTINY_CARD_DRAWN' ||
    eventType === 'MOMENTUM_SPENT'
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
    const deck = listDestinyDeck(state.rulesetPackId);
    const explicit = p.cardId ? deck.find((c) => c.id === p.cardId) : undefined;
    const roll = explicit ? 1 : rng ? rng.roll(`1d${deck.length}`).total : 1;
    const card = explicit ?? pickDestinyCardByIndex(state.rulesetPackId, roll);
    const targetActor =
      (p.actorId ? state.investigators[p.actorId] : undefined) ??
      Object.values(state.investigators).find((i) => !i.isEnemy);
    return [
      {
        visibility: 'public',
        eventType: 'DESTINY_CARD_DRAWN',
        payload: {
          cardId: card.id,
          kind: card.kind,
          title: card.title,
          subtitle: card.subtitle,
          description: card.description,
          effectHint: card.effectHint,
          actorId: targetActor?.id ?? null,
          actorName: targetActor?.name ?? null,
          momentumDelta: card.momentumDelta ?? 0,
          luckDelta: card.luckDelta ?? 0,
          hpDelta: card.hpDelta ?? 0,
          spawnEnemyTemplateId: card.spawnEnemyTemplateId ?? null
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
  if (event.eventType === 'DESTINY_CARD_DRAWN') {
    const p = event.payload;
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
        ...(typeof p.publicSummary === 'string' && p.publicSummary ? { publicSummary: p.publicSummary } : {})
      };
    }
    return next;
  }
  return next;
}
