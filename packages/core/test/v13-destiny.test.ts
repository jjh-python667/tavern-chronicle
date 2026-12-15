import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  COC_DESTINY_DECK,
  Coc7eSubsetRuleset,
  DND_DESTINY_DECK,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  TUTORIAL_MODULE_PACK,
  auditModuleReachability,
  formatAuthoritativeStateLedger,
  replayState,
  validateModulePack,
  type Command,
  type Seat,
  type WorldState
} from '../src/index.js';
import { classifyRollBand, pickFlavorLine } from '../src/roll-feel.js';

const gm: Seat = {
  id: 'seat_gm',
  campaignId: 'c1',
  name: 'KP',
  role: 'gm',
  controllerType: 'human'
};

function player(actorId: string): Seat {
  return {
    id: `seat_${actorId}`,
    campaignId: 'c1',
    name: actorId,
    role: 'player',
    controllerType: 'human',
    actorId
  };
}

function actor(id: string, luck = 40) {
  return {
    id,
    name: id,
    occupation: '调查员',
    hp: 11,
    maxHp: 14,
    san: 60,
    maxSan: 60,
    mp: 10,
    maxMp: 10,
    luck,
    skills: { 侦查: 60, 聆听: 50, 潜行: 40, 话术: 45 },
    inventory: [] as string[],
    conditions: [] as string[]
  };
}

function world(extra: Partial<WorldState> = {}): WorldState {
  const a = actor('inv_a');
  const b = actor('inv_b', 9);
  return Coc7eSubsetRuleset.createInitialState({
    investigators: { [a.id]: a, [b.id]: b },
    ...extra
  });
}

function play(
  state: WorldState,
  actionType: Command['actionType'],
  payload: Record<string, unknown>,
  seat: Seat,
  rng = new FixedDiceSource({ notationTotals: [1], d100Results: [42] })
) {
  const command: Command = {
    commandId: `cmd_${actionType}_${state.round}_${Math.floor(Math.random() * 1e6)}`,
    campaignId: 'c1',
    branchId: 'b1',
    expectedRevisionId: 'r1',
    seatId: seat.id,
    actionType,
    payload
  };
  const verdict = Coc7eSubsetRuleset.validate(state, command, seat);
  if (!verdict.ok) return { ok: false as const, error: verdict.error, drafts: [], state };
  const drafts = Coc7eSubsetRuleset.adjudicate(state, command, rng);
  return { ok: true as const, drafts, state: replayState(Coc7eSubsetRuleset, state, drafts) };
}

describe('v1.3 destiny tension, choices, intervene, and roll bands', () => {
  it('keeps at least 16 cards per ruleset, including interludes and branching choices', () => {
    expect(COC_DESTINY_DECK.length).toBeGreaterThanOrEqual(16);
    expect(DND_DESTINY_DECK.length).toBeGreaterThanOrEqual(16);
    for (const deck of [COC_DESTINY_DECK, DND_DESTINY_DECK]) {
      expect(deck.some((card) => card.kind === 'interlude')).toBe(true);
      expect(deck.filter((card) => (card.choices?.length ?? 0) >= 2).length).toBeGreaterThanOrEqual(4);
      expect(new Set(deck.map((card) => card.id)).size).toBe(deck.length);
    }
  });

  it('accumulates omen tension and auto-draws once at 6, then refuses the same card twice in a row', () => {
    let state = world();
    state = play(state, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查', pushed: false }, player('inv_a'), new FixedDiceSource({ d100Results: [100] })).state;
    expect(state.omenTension).toBe(2);
    state = play(state, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查', pushed: true }, player('inv_a'), new FixedDiceSource({ d100Results: [80] })).state;
    expect(state.omenTension).toBe(4);
    const samePlace = play(state, 'CHANGE_SCENE', { location: state.scene.location, time: state.scene.time, tension: '紧' }, gm);
    expect(samePlace.state.omenTension).toBe(4);
    state = play(state, 'CHANGE_SCENE', { location: '更深处的回廊', time: state.scene.time, tension: '紧' }, gm).state;
    expect(state.omenTension).toBe(5);
    const fired = play(state, 'ADVANCE_CLOCK', { clockId: 'clk_danger', delta: 1, title: '危机倒计时', max: 6 }, gm, new FixedDiceSource({ notationTotals: [1, 1] }));
    expect(fired.drafts.some((draft) => draft.eventType === 'DESTINY_CARD_DRAWN')).toBe(true);
    expect(fired.state.omenTension).toBe(0);
    const firstId = String(fired.drafts.find((draft) => draft.eventType === 'DESTINY_CARD_DRAWN')?.payload.cardId);
    const quiet = play(fired.state, 'ADVANCE_CLOCK', { clockId: 'clk_notes', delta: 1, title: '笔记', max: 6 }, gm);
    expect(quiet.drafts.some((draft) => draft.eventType === 'DESTINY_CARD_DRAWN')).toBe(false);
    const again = play(fired.state, 'NUDGE_OMEN', { delta: 6 }, gm, new FixedDiceSource({ notationTotals: [1, 1, 1, 1] }));
    const secondId = String(again.drafts.find((draft) => draft.eventType === 'DESTINY_CARD_DRAWN')?.payload.cardId);
    expect(secondId).not.toBe(firstId);
    expect(again.state.recentDestinyIds?.at(-1)).toBe(secondId);
    expect(again.state.recentDestinyIds?.at(-2)).toBe(firstId);
  });

  it('resolves a branching destiny choice with a server roll and keeps the two options distinct', () => {
    const opened = play(world(), 'DRAW_DESTINY', { actorId: 'inv_a', cardId: 'coc_dest_hearth' }, gm);
    expect(opened.state.openDestiny?.choices?.map((choice) => choice.id)).toEqual(['share_wound', 'share_secret']);
    const rng = new FixedDiceSource({ d100Results: [10] });
    const wound = play(opened.state, 'RESOLVE_DESTINY_CHOICE', { choiceId: 'share_wound', actorId: 'inv_a' }, player('inv_a'), rng);
    const secret = play(opened.state, 'RESOLVE_DESTINY_CHOICE', { choiceId: 'share_secret', actorId: 'inv_a' }, player('inv_a'), new FixedDiceSource({ d100Results: [10] }));
    expect(wound.drafts[0].payload.choiceId).toBe('share_wound');
    expect(secret.drafts[0].payload.choiceId).toBe('share_secret');
    expect(wound.drafts[0].payload.roll).toBe(10);
    expect(wound.drafts[0].payload.success).toBe(true);
    expect(wound.state.openDestiny).toBeNull();
    expect(wound.state.investigators.inv_a.hp).toBe(12);
    expect(secret.state.momentum).toBeGreaterThan(0);
    const denied = play(opened.state, 'RESOLVE_DESTINY_CHOICE', { choiceId: 'share_wound', actorId: 'inv_a' }, player('inv_b'));
    expect(denied.ok).toBe(false);
  });

  it('caps INTERVENE_DESTINY to one redraw and checks luck, momentum, and ownership', () => {
    const opened = play(world(), 'DRAW_DESTINY', { actorId: 'inv_a', cardId: 'coc_dest_hearth' }, gm).state;
    expect(play(opened, 'INTERVENE_DESTINY', { payWith: 'momentum', actorId: 'inv_a' }, player('inv_a')).ok).toBe(false);
    expect(play({ ...opened, investigators: { ...opened.investigators, inv_a: { ...opened.investigators.inv_a, luck: 4 } } }, 'INTERVENE_DESTINY', { payWith: 'luck', actorId: 'inv_a' }, player('inv_a')).ok).toBe(false);
    expect(play(opened, 'INTERVENE_DESTINY', { payWith: 'luck', actorId: 'inv_a' }, player('inv_b')).ok).toBe(false);

    const spent = play(opened, 'INTERVENE_DESTINY', { payWith: 'luck', actorId: 'inv_a' }, player('inv_a'), new FixedDiceSource({ notationTotals: [9, 1] }));
    expect(spent.ok).toBe(true);
    expect(spent.state.investigators.inv_a.luck).toBe(35);
    expect(spent.state.openDestiny?.cardId).not.toBe('coc_dest_hearth');
    expect(spent.state.openDestiny?.intervened).toBe(true);
    expect(play(spent.state, 'INTERVENE_DESTINY', { payWith: 'luck', actorId: 'inv_a' }, player('inv_a')).ok).toBe(false);

    const rich = play({ ...opened, momentum: 1 }, 'INTERVENE_DESTINY', { payWith: 'momentum', actorId: 'inv_a' }, player('inv_a'), new FixedDiceSource({ notationTotals: [9, 1] }));
    expect(rich.state.momentum).toBe(0);
    expect(rich.state.openDestiny?.intervened).toBe(true);

    const dndHero = {
      id: 'hero_a',
      name: '凯伦',
      occupation: '圣武士',
      hp: 12,
      maxHp: 12,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 20,
      ac: 16,
      skills: { 察觉: 3 },
      inventory: [] as string[],
      conditions: [] as string[]
    };
    const dnd = Dnd5eSubsetRuleset.createInitialState({ investigators: { hero_a: dndHero }, momentum: 1 });
    const dndGm: Seat = { ...gm, campaignId: 'c1' };
    const drawCmd: Command = {
      commandId: 'cmd_dnd_draw',
      campaignId: 'c1',
      branchId: 'b1',
      expectedRevisionId: 'r1',
      seatId: dndGm.id,
      actionType: 'DRAW_DESTINY',
      payload: { actorId: 'hero_a', cardId: 'dnd_dest_campfire' }
    };
    const drawn = replayState(Dnd5eSubsetRuleset, dnd, Dnd5eSubsetRuleset.adjudicate(dnd, drawCmd, new FixedDiceSource({})));
    const luckCmd: Command = { ...drawCmd, commandId: 'cmd_dnd_luck', actionType: 'INTERVENE_DESTINY', payload: { payWith: 'luck', actorId: 'hero_a' } };
    expect(Dnd5eSubsetRuleset.validate(drawn, luckCmd, { ...player('hero_a') }).ok).toBe(false);
  });

  it('hides gm_only destiny text from the public ledger and still replays an old card without new fields', () => {
    const hidden = play(world(), 'DRAW_DESTINY', { actorId: 'inv_a', cardId: 'coc_dest_mirror', visibility: 'gm_only' }, gm);
    expect(hidden.drafts[0].visibility).toBe('gm_only');
    expect(hidden.drafts[1].eventType).toBe('DESTINY_ATMOSPHERE');
    expect(JSON.stringify(hidden.drafts[1].payload)).not.toContain('镜里多了一张脸');
    const publicLedger = formatAuthoritativeStateLedger(hidden.state, 'public_narrator');
    const playerLedger = formatAuthoritativeStateLedger(hidden.state, 'player', 'seat_inv_a');
    expect(publicLedger).not.toContain('镜里多了一张脸');
    expect(playerLedger).not.toContain('穿衣镜');
    expect(formatAuthoritativeStateLedger(hidden.state, 'gm')).toContain('镜里多了一张脸');

    const legacy = Coc7eSubsetRuleset.reduce(world(), {
      eventType: 'DESTINY_CARD_DRAWN',
      payload: {
        cardId: 'coc_dest_supply',
        title: '意外补给箱',
        actorId: 'inv_a',
        momentumDelta: 1,
        luckDelta: 5,
        hpDelta: 1
      }
    });
    expect(legacy.momentum).toBe(1);
    expect(legacy.investigators.inv_a.luck).toBe(45);
    expect(legacy.investigators.inv_a.hp).toBe(12);
    const bare = world();
    delete bare.omenTension;
    delete bare.partyBond;
    delete bare.openDestiny;
    const replayed = play(bare, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }, player('inv_a'), new FixedDiceSource({ d100Results: [40] }));
    expect(replayed.ok).toBe(true);
    expect(replayed.state.investigators.inv_a.hp).toBe(11);
  });

  it('labels all seven roll bands and does not repeat a flavor line inside five rounds', () => {
    const samples: Array<[number, string]> = [
      [1, 'critical'],
      [12, 'strong'],
      [30, 'strong'],
      [55, 'narrow_win'],
      [40, 'success'],
      [63, 'narrow_loss'],
      [90, 'failure'],
      [100, 'fumble']
    ];
    const seen = new Set<string>();
    let recent: string[] = [];
    for (const [roll, band] of samples) {
      const result = play(world(), 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查', reason: '调查现场' }, player('inv_a'), new FixedDiceSource({ d100Results: [roll] }));
      expect(result.drafts[0].payload.band, `roll ${roll}`).toBe(band);
      expect(result.drafts[0].payload.flavorLine).toEqual(expect.any(String));
      seen.add(String(result.drafts[0].payload.band));
      recent = [...recent, String(result.drafts[0].payload.flavorLineId)].slice(-5);
    }
    expect([...seen].sort()).toEqual(['critical', 'failure', 'fumble', 'narrow_loss', 'narrow_win', 'strong', 'success']);
    const ids: string[] = [];
    let memory: string[] = [];
    for (let i = 0; i < 8; i++) {
      const line = pickFlavorLine({
        rulesetPackId: 'coc7e-subset',
        band: 'failure',
        situation: 'investigate',
        recentIds: memory,
        seed: `round-${i}`
      });
      ids.push(line.id);
      memory = [...memory, line.id].slice(-5);
    }
    for (let i = 0; i + 5 <= ids.length; i++) {
      expect(new Set(ids.slice(i, i + 5)).size).toBe(5);
    }
    expect(classifyRollBand({ tier: 'regular', success: true, roll: 58, threshold: 60 }).band).toBe('narrow_win');
    expect(classifyRollBand({ dieType: 'd20', tier: 'regular', success: false, total: 11, threshold: 12 }).band).toBe('narrow_loss');
  });

  it('keeps all eight official scenarios valid, warning-free, and reachable', () => {
    const packs = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];
    expect(packs).toHaveLength(10);
    for (const pack of packs) {
      const report = validateModulePack(pack);
      expect(report.issues, pack.id).toEqual([]);
      const reach = auditModuleReachability(pack);
      expect(reach.deadlockFree, pack.id).toBe(true);
      expect(reach.unreachableLocationIds, pack.id).toEqual([]);
      expect(reach.unreachableClueIds, pack.id).toEqual([]);
    }
    const midnight = packs.find((pack) => pack.id === 'mod_midnight_dorm_404')!;
    const harbor = packs.find((pack) => pack.id === 'mod_mist_harbor_express')!;
    const greystone = packs.find((pack) => pack.id === 'mod_greystone_ruins')!;
    expect(midnight.destinyEvents?.length).toBeGreaterThanOrEqual(2);
    expect(harbor.destinyEvents?.length).toBeGreaterThanOrEqual(2);
    expect(greystone.destinyEvents?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('v2.1 lighting and hidden card boundaries', () => {
  const moduleDestinyEvents = BUILTIN_MODULE_PACKS.flatMap(m => m.destinyEvents ?? []);
  for (const [cardId, visibility] of [['coc_lh_blackout', 'public'], ['coc_cp_lantern_out', 'gm_only']]) {
    for (const prior of ['sceneDarkness', 'illuminated'] as const) {
      it(cardId + ' restores ' + prior + ' on replay', () => {
        const initial = world({ moduleDestinyEvents, [prior]: true });
        const drawn = play(initial, 'DRAW_DESTINY', { cardId, visibility }, gm);
        const reveal = visibility === 'gm_only' ? play(drawn.state, 'REVEAL_DESTINY_EVENT', {}, gm) : null;
        const active = reveal?.state ?? drawn.state;
        expect(active.sceneDarkness).toBe(true);
        expect(active.illuminated).toBe(false);
        const undo = play(active, 'INTERVENE_DESTINY', { payWith: 'luck', actorId: 'inv_a' }, gm);
        expect(undo.ok).toBe(true);
        expect(undo.state[prior]).toBe(true);
        expect(replayState(Coc7eSubsetRuleset, initial, [
          ...drawn.drafts, ...(reveal?.drafts ?? []), ...undo.drafts
        ])).toEqual(undo.state);
      });
    }
  }
  it('keeps subsequent lighting when a blackout is replaced', () => {
    const drawn = play(world({ moduleDestinyEvents, sceneDarkness: true }), 'DRAW_DESTINY', { cardId: 'coc_lh_blackout' }, gm);
    const undo = play({ ...drawn.state, sceneDarkness: false, illuminated: true }, 'INTERVENE_DESTINY', { payWith: 'luck' }, gm);
    expect(undo.state).toMatchObject({ sceneDarkness: false, illuminated: true });
  });
  it('cannot spend public resources or resolve choices before reveal, even as GM', () => {
    const hidden = play(world({ moduleDestinyEvents }), 'DRAW_DESTINY', { cardId: 'coc_cp_lantern_out', visibility: 'gm_only' }, gm);
    expect(hidden.state.sceneDarkness).toBeFalsy();
    expect(play(hidden.state, 'RESOLVE_DESTINY_CHOICE', { choiceId: 'listen_opera' }, gm).ok).toBe(false);
    expect(play(hidden.state, 'INTERVENE_DESTINY', { payWith: 'luck', actorId: 'inv_a' }, gm).ok).toBe(false);
  });
  it('rejects a catalog name supplied as an unowned item id before settlement', () => {
    expect(play(world(), 'USE_ITEM', { actorId: 'inv_a', itemId: '防风煤油灯' }, gm).ok).toBe(false);
  });
});
