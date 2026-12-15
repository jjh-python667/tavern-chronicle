import {
  MAP_ACTIONS, MoveMapTokenPayloadSchema, RemoveMapTokenPayloadSchema, SetTacticalMapPayloadSchema,
  UpdateMapFogPayloadSchema, UpsertMapTokenPayloadSchema
} from './schemas.js';
import type { Command, EventDraft, GameEvent, MapAction, MapPoint, Seat, TacticalMapState, WorldState } from './types.js';
import type { ValidationResult } from './rulesets/interface.js';

const payloads = {
  SET_TACTICAL_MAP: SetTacticalMapPayloadSchema,
  UPSERT_MAP_TOKEN: UpsertMapTokenPayloadSchema,
  MOVE_MAP_TOKEN: MoveMapTokenPayloadSchema,
  REMOVE_MAP_TOKEN: RemoveMapTokenPayloadSchema,
  UPDATE_MAP_FOG: UpdateMapFogPayloadSchema
};
const events = {
  SET_TACTICAL_MAP: 'TACTICAL_MAP_SET',
  UPSERT_MAP_TOKEN: 'MAP_TOKEN_UPSERTED',
  MOVE_MAP_TOKEN: 'MAP_TOKEN_MOVED',
  REMOVE_MAP_TOKEN: 'MAP_TOKEN_REMOVED',
  UPDATE_MAP_FOG: 'MAP_FOG_UPDATED'
} satisfies Record<MapAction, string>;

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
  if (seat.role !== 'gm' && action !== 'MOVE_MAP_TOKEN') return denied;
  const parsed = payloads[action].safeParse(command.payload);
  if (!parsed.success) return { ok: false, error: '无效的地图参数' };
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
    if (board.lights) {
      const lightIds = new Set(board.lights.map(l => l.id));
      if (lightIds.size !== board.lights.length || !board.lights.every(l => inBoard(l))) {
        return { ok: false, error: '光源坐标越界或标识重复' };
      }
    }
    return { ok: true };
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
  }
  return { ...state, tacticalMap: map };
}
