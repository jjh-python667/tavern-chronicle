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
  it('replays legacy lights and every switch/lock/disclosure combination privately', () => {
    const initial = pack.createInitialState({});
    const lamp = { id: 'lamp', label: 'PRIVATE_LAMP', x: 80, y: 70, range: 100 };
    const start = pack.adjudicate(initial, command('SET_TACTICAL_MAP', { ...board, lights: [lamp] }), new FixedDiceSource());
    const legacy = replayState(pack, initial, start);
    expect(legacy.tacticalMap?.lights).toEqual([lamp]);
    const flip = command('TOGGLE_MAP_LIGHT', { id: lamp.id }, player);
    expect(replayState(pack, legacy, pack.adjudicate(legacy, flip, new FixedDiceSource())).tacticalMap?.lights?.[0].enabled).toBe(false);
    for (const enabled of [true, false]) for (const locked of [true, false]) for (const secret of [true, false]) {
      const patch = { id: lamp.id, enabled, locked, secret };
      const set = command('TOGGLE_MAP_LIGHT', patch);
      expect(pack.validate(legacy, set, gm).ok).toBe(true);
      const events = pack.adjudicate(legacy, set, new FixedDiceSource());
      expect(events[0].visibility).toBe('gm_only');
      const state = replayState(pack, initial, [...start, ...events]);
      expect(state.tacticalMap?.lights).toEqual([{ ...lamp, ...patch }]);
      expect(pack.validate(state, flip, player).ok).toBe(!locked && !secret);
      for (const edit of [{ locked }, { secret }, { label: 'spoof' }]) {
        expect(pack.validate(state, command('TOGGLE_MAP_LIGHT', { id: lamp.id, ...edit }, player), player).ok).toBe(false);
      }
      for (const scope of ['player', 'public_narrator'] as const) {
        expect(JSON.stringify(projectWorldStateForAudience(state, scope)).includes(lamp.label)).toBe(!secret);
      }
    }
  });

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

  it('supports atomic batch MOVE_MAP_TOKEN, walls/lights/presetId persistence and fork isolation', () => {
    const sampleHero = pack.createInitialState().investigators;
    const baseHero = Object.values(sampleHero)[0] ?? {
      id: 'hero', name: 'Hero', occupation: 'Explorer', hp: 10, maxHp: 10, san: 60, maxSan: 60, mp: 10, maxMp: 10, luck: 50,
      attributes: {}, skills: {}, inventory: [], conditions: [], notes: ''
    };
    const initial = pack.createInitialState({
      round: 3,
      investigators: {
        hero: { ...structuredClone(baseHero), id: 'hero', name: 'Hero' },
        ally: { ...structuredClone(baseHero), id: 'ally', name: 'Ally' }
      }
    });
    const events: EventDraft[] = [];
    let state = initial;
    const apply = (action: MapAction, payload: Command['payload'], seat = gm) => {
      const cmd = command(action, payload, seat);
      expect(pack.validate(state, cmd, seat)).toEqual({ ok: true });
      const drafts = pack.adjudicate(state, cmd, new FixedDiceSource());
      events.push(...drafts);
      state = replayState(pack, state, drafts);
    };

    const walls = [{ id: 'w1', points: [{ x: 100, y: 100 }, { x: 400, y: 100 }] }];
    const lights = [{ id: 'l1', x: 200, y: 200, range: 260, color: '#ffbb55', intensity: 1.2 }];
    apply('SET_TACTICAL_MAP', {
      assetId: null,
      presetId: 'map_dorm_404',
      width: 1280,
      height: 800,
      grid: { size: 64 },
      walls,
      lights,
      dynamicVision: true
    });
    expect(state.tacticalMap?.presetId).toBe('map_dorm_404');
    expect(state.tacticalMap?.walls).toEqual(walls);
    expect(state.tacticalMap?.lights).toEqual(lights);
    expect(state.tacticalMap?.dynamicVision).toBe(true);

    apply('UPSERT_MAP_TOKEN', {
      tokens: [
        { id: 'pc1', label: 'A', kind: 'pc', actorId: 'hero', x: 100, y: 100, hidden: false, locked: false, size: 1, color: '#177969' },
        { id: 'pc2', label: 'B', kind: 'pc', actorId: 'ally', x: 200, y: 100, hidden: false, locked: false, size: 1, color: '#3568af' },
        { id: 'mon1', label: 'M', kind: 'monster', x: 500, y: 300, hidden: true, locked: false, size: 1, color: '#ad4840' }
      ]
    });

    // Reject out-of-bounds walls/lights
    expect(pack.validate(state, command('SET_TACTICAL_MAP', {
      ...board, width: 500, height: 400, walls: [{ id: 'bad', points: [{ x: 10, y: 10 }, { x: 600, y: 10 }] }]
    }), gm).ok).toBe(false);

    // Non-GM player cannot batch-move a monster or ally token, even when bundled with own pc token
    expect(pack.validate(state, command('MOVE_MAP_TOKEN', {
      moves: [{ id: 'pc1', x: 164, y: 164 }, { id: 'mon1', x: 400, y: 300 }]
    }, player), player).ok).toBe(false);
    expect(pack.validate(state, command('MOVE_MAP_TOKEN', {
      moves: [{ id: 'pc1', x: 164, y: 164 }, { id: 'pc2', x: 264, y: 164 }]
    }, player), player).ok).toBe(false);

    // Fork snapshot isolation & GM atomic batch move
    const branchBase = structuredClone(state);
    apply('MOVE_MAP_TOKEN', {
      moves: [
        { id: 'pc1', x: 164, y: 164 },
        { id: 'pc2', x: 264, y: 164 },
        { id: 'mon1', x: 564, y: 364 }
      ]
    });
    expect(state.tacticalMap?.tokens.map(t => [t.id, t.x, t.y])).toEqual([
      ['pc1', 164, 164],
      ['pc2', 264, 164],
      ['mon1', 564, 364]
    ]);
    expect(branchBase.tacticalMap?.tokens[0].x).toBe(100);

    // Updating only grid preserves tokens, walls, lights and dynamicVision
    apply('SET_TACTICAL_MAP', {
      assetId: null,
      presetId: 'map_dorm_404',
      width: 1280,
      height: 800,
      grid: { size: 48 }
    });
    expect(state.tacticalMap?.walls).toEqual(walls);
    expect(state.tacticalMap?.lights).toEqual(lights);
    expect(state.tacticalMap?.dynamicVision).toBe(true);
    expect(state.tacticalMap?.tokens[0].x).toBe(164);

    // Deterministic replay from initial
    expect(replayState(pack, initial, events)).toEqual(state);
    // Public projection still strips hidden tokens
    expect(projectWorldStateForAudience(state, 'public_narrator').tacticalMap?.tokens.map(t => t.id)).toEqual(['pc1', 'pc2']);
  });

  it('replays all legal door states and GM patch combinations deterministically', () => {
    const values = [undefined, false, true];
    for (const wasOpen of [false, true]) for (const wasLocked of [false, true]) for (const wasSecret of [false, true]) {
      if (wasOpen && wasLocked) continue;
      const door = { id: 'd', x1: 50, y1: 50, x2: 100, y2: 50, open: wasOpen, locked: wasLocked, secret: wasSecret };
      const initial = pack.createInitialState();
      const setup = pack.adjudicate(initial, command('SET_TACTICAL_MAP', { ...board, doors: [door] }), new FixedDiceSource());
      const state = replayState(pack, initial, setup);
      for (const open of values) for (const locked of values) for (const secret of values) {
        const cmd = command('TOGGLE_MAP_DOOR', { id: door.id, open, locked, secret });
        expect(pack.validate(state, cmd, gm).ok).toBe(!(open && locked));
        if (open && locked) continue;
        const events = pack.adjudicate(state, cmd, new FixedDiceSource());
        expect(events).toMatchObject([{ eventType: 'MAP_DOOR_TOGGLED', visibility: 'gm_only' }]);
        const next = replayState(pack, state, events);
        const flip = open === undefined && locked === undefined && secret === undefined;
        const opened = flip ? !wasOpen : !locked && (open ?? wasOpen);
        expect(next.tacticalMap?.doors).toEqual([{
          ...door, open: opened, locked: !opened && (locked ?? wasLocked), secret: secret ?? wasSecret
        }]);
        expect(replayState(pack, initial, [...setup, ...events])).toEqual(next);
      }
    }
  });

  it('validates interactive doors, toggles open/locked/secret state, and projects secret doors as walls', () => {
    const initial = pack.createInitialState({ round: 2 });
    const events: EventDraft[] = [];
    let state = initial;
    const apply = (action: MapAction, payload: Command['payload'], seat = gm) => {
      const cmd = command(action, payload, seat);
      expect(pack.validate(state, cmd, seat)).toEqual({ ok: true });
      const drafts = pack.adjudicate(state, cmd, new FixedDiceSource());
      events.push(...drafts);
      state = replayState(pack, state, drafts);
    };

    const doors = [
      { id: 'd_pub', x1: 200, y1: 100, x2: 200, y2: 180, open: false, label: '公共门' },
      { id: 'd_lock', x1: 400, y1: 100, x2: 400, y2: 180, open: false, locked: true, label: '锁门' },
      { id: 'd_sec', x1: 600, y1: 100, x2: 600, y2: 180, open: false, secret: true, label: 'SECRET_DOOR_LABEL' }
    ];
    const walls = [{ id: 'sec_wall_0', points: [{ x: 10, y: 10 }, { x: 80, y: 10 }] }];

    // Reject malformed doors (out-of-bounds, zero-length, duplicate ID, open+locked conflict)
    for (const badDoors of [
      [{ id: 'bad_oob', x1: 2000, y1: 10, x2: 2000, y2: 80, open: false }],
      [{ id: 'bad_zero', x1: 100, y1: 100, x2: 100, y2: 100, open: false }],
      [doors[0], { ...doors[1], id: doors[0].id }],
      [{ id: 'bad_state', x1: 10, y1: 10, x2: 10, y2: 80, open: true, locked: true }]
    ]) {
      expect(pack.validate(state, command('SET_TACTICAL_MAP', {
        assetId: null, width: 1280, height: 800, grid: { size: 64 }, doors: badDoors
      }), gm).ok).toBe(false);
    }

    apply('SET_TACTICAL_MAP', {
      assetId: null,
      presetId: 'map_orpheus_liner',
      width: 1280,
      height: 800,
      grid: { size: 64 },
      walls,
      doors,
      dynamicVision: true
    });

    // Grid-only update preserves existing doors
    apply('SET_TACTICAL_MAP', {
      assetId: null,
      presetId: 'map_orpheus_liner',
      width: 1280,
      height: 800,
      grid: { size: 48 }
    });
    expect(state.tacticalMap?.doors?.map(d => d.id)).toEqual(['d_pub', 'd_lock', 'd_sec']);

    // Non-GM player opens and closes unlocked public door
    apply('TOGGLE_MAP_DOOR', { id: 'd_pub' }, player);
    expect(state.tacticalMap?.doors?.find(d => d.id === 'd_pub')?.open).toBe(true);
    apply('TOGGLE_MAP_DOOR', { id: 'd_pub', open: false }, player);
    expect(state.tacticalMap?.doors?.find(d => d.id === 'd_pub')?.open).toBe(false);

    // Non-GM player rejected on locked door, secret door, or lock/secret mutation (errors start with '仅 ' -> 403)
    for (const deniedPayload of [
      { id: 'd_lock', open: true },
      { id: 'd_sec', open: true },
      { id: 'd_lock', locked: false },
      { id: 'd_sec', secret: false }
    ]) {
      const res = pack.validate(state, command('TOGGLE_MAP_DOOR', deniedPayload, player), player);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.startsWith('仅 ')).toBe(true);
    }
    const npcSeat: Seat = { ...player, id: 'npc_seat', role: 'ai_npc' };
    expect(pack.validate(state, command('TOGGLE_MAP_DOOR', { id: 'd_pub' }, npcSeat), npcSeat).ok).toBe(false);

    for (const unauthorized of [npcSeat, { ...player, claimedBy: null }, { ...player, actorId: null, claimedBy: null }]) {
      const rejected = pack.validate(state, command('TOGGLE_MAP_DOOR', { id: 'd_pub' }, unauthorized), unauthorized);
      expect.soft(!rejected.ok && rejected.error.startsWith('仅 ')).toBe(true);
    }

    // Projection strips closed secret door and replaces it with non-colliding anonymous sec_wall_* occluder
    for (const audience of ['player', 'public_narrator'] as const) {
      const projected = projectWorldStateForAudience(state, audience).tacticalMap!;
      expect(projected.doors?.map(d => d.id)).toEqual(['d_pub', 'd_lock']);
      expect(JSON.stringify(projected)).not.toContain('SECRET_DOOR_LABEL');
      expect(JSON.stringify(projected)).not.toContain('d_sec');
      const secWall = projected.walls?.find(w => w.id === 'sec_wall_1');
      expect(secWall?.points).toEqual([{ x: 600, y: 100 }, { x: 600, y: 180 }]);
    }

    // GM simultaneous open+locked rejected, while lock auto-closes open door and unlock+reveal keeps open intact
    expect(pack.validate(state, command('TOGGLE_MAP_DOOR', { id: 'd_pub', open: true, locked: true }), gm).ok).toBe(false);
    apply('TOGGLE_MAP_DOOR', { id: 'd_pub', open: true });
    apply('TOGGLE_MAP_DOOR', { id: 'd_pub', locked: true });
    expect(state.tacticalMap?.doors?.find(d => d.id === 'd_pub')?.open).toBe(false);
    expect(state.tacticalMap?.doors?.find(d => d.id === 'd_pub')?.locked).toBe(true);

    apply('TOGGLE_MAP_DOOR', { id: 'd_sec', locked: false, secret: false });
    expect(state.tacticalMap?.doors?.find(d => d.id === 'd_sec')?.open).toBe(false);
    expect(state.tacticalMap?.doors?.find(d => d.id === 'd_sec')?.secret).toBe(false);
    const revealedProj = projectWorldStateForAudience(state, 'player').tacticalMap!;
    expect(revealedProj.doors?.some(d => d.id === 'd_sec')).toBe(true);
    expect(revealedProj.walls?.some(w => w.id === 'sec_wall_1')).toBe(false);

    // Full deterministic replay parity
    expect(replayState(pack, initial, events)).toEqual(state);
  });
});
