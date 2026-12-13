import { describe, expect, it } from 'vitest';
import {
  FixedDiceSource, getRulesetPack, projectWorldStateForAudience, replayState,
  type Command, type EventDraft, type MapAction, type Seat
} from '../src/index.js';

const gm: Seat = { id: 'kp', campaignId: 'camp', role: 'gm', controllerType: 'human', name: 'KP' };
const player: Seat = { ...gm, id: 'seat', role: 'player', actorId: 'hero' };
const command = (actionType: MapAction, payload: Command['payload'], seat = gm): Command => ({
  commandId: 'cmd', campaignId: 'camp', branchId: 'b', expectedRevisionId: 'r', seatId: seat.id, actionType, payload
});
const board = { width: 640, height: 480, assetId: null, grid: { size: 48 } };
const monster = { id: 'secret', label: '幕后的怪物', kind: 'monster', hidden: true, x: 80, y: 120 };

describe.each(['coc7e-subset', 'dnd5e-subset', 'freeform-tavern'])('%s tactical map', id => {
  const pack = getRulesetPack(id);
  it('replays every operation from legacy state without changing the round', () => {
    const initial = pack.createInitialState({ round: 7 });
    expect(initial.tacticalMap).toBeUndefined();
    const events: EventDraft[] = [];
    let state = initial;
    const apply = (action: MapAction, payload: Command['payload']) => {
      const cmd = command(action, payload);
      expect(pack.validate(state, cmd, gm)).toEqual({ ok: true });
      const drafts = pack.adjudicate(state, cmd, new FixedDiceSource());
      events.push(...drafts);
      state = replayState(pack, state, drafts);
      expect(state.round).toBe(7);
    };
    apply('SET_TACTICAL_MAP', board);
    apply('UPSERT_MAP_TOKEN', monster);
    apply('MOVE_MAP_TOKEN', { id: 'secret', x: 120.25, y: 5 });
    const points = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 250 }];
    apply('UPDATE_MAP_FOG', { enabled: true, shapes: [{ id: 'a', mode: 'cover', points }, { id: 'b', mode: 'reveal', points }] });
    apply('SET_TACTICAL_MAP', { ...board, grid: { size: 64, offsetX: -2 } });
    expect(state.tacticalMap?.tokens[0].x).toBe(120.25);
    expect(state.tacticalMap?.fog.shapes.map(s => s.mode)).toEqual(['cover', 'reveal']);
    for (const audience of ['player', 'public_narrator'] as const) {
      expect(projectWorldStateForAudience(state, audience).tacticalMap?.tokens).toEqual([]);
    }
    expect(replayState(pack, initial, events)).toEqual(state);
    apply('REMOVE_MAP_TOKEN', { id: 'secret' });
    expect(state.tacticalMap?.tokens).toEqual([]);
    apply('SET_TACTICAL_MAP', { ...board, assetId: 'map_2' });
    expect(state.tacticalMap?.fog.shapes).toEqual([]);
    expect(replayState(pack, initial, events)).toEqual(state);
    expect(initial.tacticalMap).toBeUndefined();
  });

  it('refuses ownership spoofing, out-of-bounds moves and embedded data', () => {
    const state = pack.createInitialState();
    const validate = (cmd: Command, seat = gm) => pack.validate(state, cmd, seat).ok;
    expect(validate(command('SET_TACTICAL_MAP', { ...board, image: 'data:image/png;base64,abc' }))).toBe(false);
    expect(validate(command('SET_TACTICAL_MAP', { ...board, grid: { size: 0 } }))).toBe(false);
    const token = { ...monster, kind: 'pc' as const, size: 1, color: '#123abc', actorId: 'hero', locked: false, hidden: false };
    state.tacticalMap = { ...board, grid: { size: 40, enabled: true, offsetX: 0, offsetY: 0, unitLabel: 'ft', unitScale: 5 },
      tokens: [token], fog: { enabled: false, shapes: [] } };
    const move = { id: token.id, x: 0, y: 20 };
    expect(validate(command('MOVE_MAP_TOKEN', move, player), player)).toBe(true);
    for (const extra of [{ actorId: 'hero' }, { x: -1 }, { y: Infinity }, { x: 641 }]) {
      expect(validate(command('MOVE_MAP_TOKEN', { ...move, ...extra }, player), player)).toBe(false);
    }
    for (const change of [{ locked: true }, { hidden: true }, { actorId: 'other' }, { kind: 'npc' as const }]) {
      state.tacticalMap.tokens = [{ ...token, ...change }];
      expect(validate(command('MOVE_MAP_TOKEN', move, player), player)).toBe(false);
    }
  });
});
