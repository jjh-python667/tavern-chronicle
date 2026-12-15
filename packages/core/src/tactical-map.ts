import {
  MAP_ACTIONS, MoveMapTokenPayloadSchema, RemoveMapTokenPayloadSchema, SetTacticalMapPayloadSchema,
  ToggleMapLightPayloadSchema, ToggleMapDoorPayloadSchema, UpdateMapFogPayloadSchema, UpsertMapTokenPayloadSchema
} from './schemas.js';
import type { Command, EventDraft, GameEvent, MapAction, MapDoor, MapPoint, Seat, TacticalMapState, WorldState } from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

const payloads = {
  SET_TACTICAL_MAP: SetTacticalMapPayloadSchema,
  UPSERT_MAP_TOKEN: UpsertMapTokenPayloadSchema,
  MOVE_MAP_TOKEN: MoveMapTokenPayloadSchema,
  REMOVE_MAP_TOKEN: RemoveMapTokenPayloadSchema,
  UPDATE_MAP_FOG: UpdateMapFogPayloadSchema,
  TOGGLE_MAP_LIGHT: ToggleMapLightPayloadSchema,
  TOGGLE_MAP_DOOR: ToggleMapDoorPayloadSchema
};
const events = {
  SET_TACTICAL_MAP: 'TACTICAL_MAP_SET',
  UPSERT_MAP_TOKEN: 'MAP_TOKEN_UPSERTED',
  MOVE_MAP_TOKEN: 'MAP_TOKEN_MOVED',
  REMOVE_MAP_TOKEN: 'MAP_TOKEN_REMOVED',
  UPDATE_MAP_FOG: 'MAP_FOG_UPDATED',
  TOGGLE_MAP_LIGHT: 'MAP_LIGHT_TOGGLED',
  TOGGLE_MAP_DOOR: 'MAP_DOOR_TOGGLED'
} satisfies Record<MapAction, string>;

function resolveNextDoorState(
  door: MapDoor,
  patch: ReturnType<typeof ToggleMapDoorPayloadSchema.parse>
): { valid: true; door: MapDoor } | { valid: false; error: string } {
  if (patch.open === true && patch.locked === true) {
    return { valid: false, error: '门扇不能同时处于开启且上锁状态' };
  }
  const nextSecret = patch.secret ?? door.secret;
  let nextLocked = patch.locked ?? door.locked;
  let nextOpen: boolean;
  if (patch.open !== undefined) {
    nextOpen = patch.open;
    if (nextOpen && nextLocked && patch.locked === undefined) {
      nextLocked = false;
    }
  } else if (patch.locked === true) {
    nextOpen = false;
  } else if (patch.locked === false || patch.secret !== undefined) {
    nextOpen = door.open;
  } else {
    nextOpen = !door.open;
    if (nextOpen && nextLocked) {
      nextLocked = false;
    }
  }
  return {
    valid: true,
    door: {
      ...door,
      open: nextOpen,
      ...(nextLocked !== undefined ? { locked: nextLocked } : {}),
      ...(nextSecret !== undefined ? { secret: nextSecret } : {})
    }
  };
}

export function isMapAction(action: string): action is MapAction {
  return MAP_ACTIONS.some(a => a === action);
}

export function isMapEvent(event: string): boolean {
  return Object.values(events).includes(event);
}

export function validateMap(state: WorldState, command: Command, seat: Seat): ValidationResult {
  const action = command.actionType;
  const denied = { ok: false, error: '无权操作该地图或棋子' } as const;
  if (!isMapAction(action) || seat.id !== command.seatId || seat.campaignId !== command.campaignId) return denied;
  if (seat.role !== 'gm' && action !== 'MOVE_MAP_TOKEN' && action !== 'TOGGLE_MAP_DOOR' && action !== 'TOGGLE_MAP_LIGHT') return denied;
  const parsed = payloads[action].safeParse(command.payload);
  if (!parsed.success) {
    if (action === 'TOGGLE_MAP_LIGHT' && seat.role !== 'gm') {
      return { ok: false, error: '仅 GM 或已入座玩家可操作公开且未锁定的光源' };
    }
    return { ok: false, error: '无效的地图参数' };
  }
  const p = parsed.data;
  if (action === 'SET_TACTICAL_MAP') {
    const board = p as ReturnType<typeof SetTacticalMapPayloadSchema.parse>;
    const inBoard = (pt: MapPoint) => pt.x <= board.width && pt.y <= board.height;
    if (board.walls) {
      const wallIds = new Set(board.walls.map(w => w.id));
      if (wallIds.size !== board.walls.length || !board.walls.every(w => w.points.every(inBoard))) {
        return { ok: false, error: '墙体坐标越界或标识重复' };
      }
    }
    if (board.doors) {
      const doorIds = new Set(board.doors.map(d => d.id));
      if (
        doorIds.size !== board.doors.length ||
        !board.doors.every(
          d =>
            inBoard({ x: d.x1, y: d.y1 }) &&
            inBoard({ x: d.x2, y: d.y2 }) &&
            (d.x1 !== d.x2 || d.y1 !== d.y2) &&
            !(d.open && d.locked)
        )
      ) {
        return { ok: false, error: '门扇坐标越界、长度无效、标识重复或状态冲突' };
      }
    }
    if (board.lights) {
      const lightIds = new Set(board.lights.map(l => l.id));
      if (lightIds.size !== board.lights.length || !board.lights.every(l => inBoard(l))) {
        return { ok: false, error: '光源坐标越界或标识重复' };
      }
    }
    return { ok: true };
  }
  if (action === 'TOGGLE_MAP_LIGHT') {
    const patch = p as ReturnType<typeof ToggleMapLightPayloadSchema.parse>;
    const light = state.tacticalMap?.lights?.find(l => l.id === patch.id);
    if (seat.role !== 'gm' && (seat.role !== 'player' || seat.claimedBy === null ||
        !light || light.secret || light.locked || patch.locked !== undefined ||
        patch.secret !== undefined || patch.label !== undefined)) {
      return { ok: false, error: '仅 GM 或已入座玩家可操作公开且未锁定的光源' };
    }
    return light ? { ok: true } : { ok: false, error: '找不到对应光源' };
  }
  if (action === 'TOGGLE_MAP_DOOR') {
    const pDoor = p as ReturnType<typeof ToggleMapDoorPayloadSchema.parse>;
    if (seat.role !== 'gm' && (seat.role !== 'player' || seat.claimedBy === null)) {
      return { ok: false, error: '仅 GM 或已入座玩家可操作门扇' };
    }
    if (seat.role !== 'gm' && (pDoor.locked !== undefined || pDoor.secret !== undefined)) {
      return { ok: false, error: '仅 GM / 房主可修改门锁或暗门属性' };
    }
    const map = state.tacticalMap;
    if (!map) return { ok: false, error: '请先创建战术地图' };
    const door = map.doors?.find(d => d.id === pDoor.id);
    if (seat.role !== 'gm' && (!door || (door.secret && !door.open) || door.locked)) {
      return { ok: false, error: '仅 GM / 房主可操作未公开或上锁的门扇' };
    }
    if (!door) return { ok: false, error: '找不到对应战术门扇' };
    const resolved = resolveNextDoorState(door, pDoor);
    return resolved.valid ? { ok: true } : { ok: false, error: resolved.error };
  }
  const map = state.tacticalMap;
  if (!map) return { ok: false, error: '请先创建战术地图' };
  const inside = (pt: MapPoint) => pt.x <= map.width && pt.y <= map.height;
  const invalid = { ok: false, error: '坐标越界、标识重复或数量超限' } as const;
  if ('shapes' in p) {
    const ids = new Set(p.shapes.map(s => s.id));
    return ids.size === p.shapes.length && p.shapes.every(s => s.points.every(inside)) ? { ok: true } : invalid;
  }
  if ('tokens' in p || 'kind' in p) {
    const tokens = 'tokens' in p ? p.tokens : [p];
    const ids = new Set(tokens.map(t => t.id));
    if (ids.size !== tokens.length || !tokens.every(inside)) return invalid;
    if (tokens.some(t => t.actorId && !Object.hasOwn(state.investigators, t.actorId))) {
      return { ok: false, error: '角色不存在' };
    }
    return map.tokens.filter(t => !ids.has(t.id)).length + ids.size <= 256 ? { ok: true } : invalid;
  }
  if ('moves' in p) {
    const moveIds = new Set(p.moves.map(m => m.id));
    if (moveIds.size !== p.moves.length) return invalid;
    for (const move of p.moves) {
      if (!inside(move)) return invalid;
      const token = map.tokens.find(t => t.id === move.id);
      if (!token) return denied;
      if (seat.role !== 'gm' && (seat.role !== 'player' || !seat.actorId || seat.actorId !== token.actorId ||
          token.kind !== 'pc' || token.hidden || token.locked)) {
        return denied;
      }
    }
    return { ok: true };
  }
  if (!('id' in p)) return invalid;
  const token = map.tokens.find(t => t.id === p.id);
  if (!token) return denied;
  if (seat.role !== 'gm' && (seat.role !== 'player' || !seat.actorId || seat.actorId !== token.actorId ||
      token.kind !== 'pc' || token.hidden || token.locked)) return denied;
  return action === 'MOVE_MAP_TOKEN' && !inside(p as MapPoint) ? invalid : { ok: true };
}

export function adjudicateMap(action: MapAction, payload: Command['payload']): EventDraft[] {
  // A token may be hidden later. Public clients receive a fresh projection, never historical positions.
  return [{ eventType: events[action], visibility: 'gm_only', payload: payloads[action].parse(payload) }];
}

export function applyMapEvent(state: WorldState, event: Pick<GameEvent, 'eventType' | 'payload'>): WorldState {
  const previous = state.tacticalMap;
  const p = event.payload;
  if (event.eventType === events.SET_TACTICAL_MAP) {
    const { reset, ...board } = SetTacticalMapPayloadSchema.parse(p);
    const keep = previous && !reset &&
      (previous.assetId ?? null) === (board.assetId ?? null) &&
      (previous.presetId ?? null) === (board.presetId ?? null) &&
      previous.width === board.width && previous.height === board.height;
    return { ...state, tacticalMap: {
      ...board,
      ...(keep && board.walls === undefined && previous.walls ? { walls: previous.walls } : {}),
      ...(keep && board.doors === undefined && previous.doors ? { doors: previous.doors } : {}),
      ...(keep && board.lights === undefined && previous.lights ? { lights: previous.lights } : {}),
      ...(keep && board.dynamicVision === undefined && previous.dynamicVision !== undefined
        ? { dynamicVision: previous.dynamicVision }
        : {}),
      tokens: keep ? previous.tokens : [],
      fog: keep ? previous.fog : { enabled: false, shapes: [] }
    } };
  }
  if (!previous) throw new Error('地图事件缺少底板');
  const map: TacticalMapState = { ...previous };
  switch (event.eventType) {
    case events.UPSERT_MAP_TOKEN: {
      const data = UpsertMapTokenPayloadSchema.parse(p);
      const tokens = new Map(map.tokens.map(t => [t.id, t]));
      for (const token of 'tokens' in data ? data.tokens : [data]) tokens.set(token.id, token);
      map.tokens = [...tokens.values()];
      break;
    }
    case events.MOVE_MAP_TOKEN: {
      const data = MoveMapTokenPayloadSchema.parse(p);
      const updates = new Map<string, MapPoint>(
        'moves' in data ? data.moves.map(m => [m.id, { x: m.x, y: m.y }]) : [[data.id, { x: data.x, y: data.y }]]
      );
      map.tokens = map.tokens.map(t => {
        const nextPos = updates.get(t.id);
        return nextPos ? { ...t, x: nextPos.x, y: nextPos.y } : t;
      });
      break;
    }
    case events.REMOVE_MAP_TOKEN:
      map.tokens = map.tokens.filter(t => t.id !== p.id);
      break;
    case events.UPDATE_MAP_FOG:
      map.fog = UpdateMapFogPayloadSchema.parse(p);
      break;
    case events.TOGGLE_MAP_LIGHT: {
      const patch = ToggleMapLightPayloadSchema.parse(p);
      map.lights = map.lights?.map(light => {
        if (light.id !== patch.id) return light;
        // Legacy lights are on. A property edit alone must never flip the switch.
        return Object.keys(patch).length === 1
          ? { ...light, enabled: light.enabled === false }
          : { ...light, ...patch };
      });
      break;
    }
    case events.TOGGLE_MAP_DOOR: {
      const data = ToggleMapDoorPayloadSchema.parse(p);
      map.doors = (map.doors ?? []).map((door) => {
        if (door.id !== data.id) return door;
        const resolved = resolveNextDoorState(door, data);
        return resolved.valid ? resolved.door : door;
      });
      break;
    }
  }
  return { ...state, tacticalMap: map };
}
