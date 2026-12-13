import { AdvanceClockPayloadSchema, UpdateNpcAttitudePayloadSchema } from './schemas.js';
import type { Command, EventDraft, GameEvent, Seat, WorldState } from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

export const SCENARIO_ACTIONS = ['ADVANCE_CLOCK', 'UPDATE_NPC_ATTITUDE'] as const;
export type ScenarioAction = (typeof SCENARIO_ACTIONS)[number];

export function isScenarioAction(action: string): action is ScenarioAction {
  return (SCENARIO_ACTIONS as readonly string[]).includes(action);
}

export function isScenarioEvent(eventType: string): boolean {
  return eventType === 'CLOCK_ADVANCED' || eventType === 'NPC_ATTITUDE_UPDATED';
}

export function validateScenario(state: WorldState, command: Command, seat: Seat): ValidationResult {
  if (seat.role !== 'gm') {
    return { ok: false, error: '仅 GM 席位可调整剧情进度时钟或 NPC 态度' };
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

export function adjudicateScenario(state: WorldState, command: Command): EventDraft[] {
  if (command.actionType === 'ADVANCE_CLOCK') {
    const p = AdvanceClockPayloadSchema.parse(command.payload);
    const existing = state.clocks?.find((c) => c.id === p.clockId);
    const max = p.max ?? existing?.max ?? 6;
    const prev = existing?.current ?? 0;
    const current = Math.max(0, Math.min(max, prev + p.delta));
    const visibility = p.visibility ?? existing?.visibility ?? 'public';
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
