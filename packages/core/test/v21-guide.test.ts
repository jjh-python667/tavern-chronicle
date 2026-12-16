import { expect, it } from 'vitest';
import { ALL_BESTIARY_TEMPLATES, BUILTIN_MODULE_PACKS, GEAR_CATALOG, TUTORIAL_MODULE_PACK, createEnemyFromTemplate } from '../src/index.js';
import { buildBeginnerActionOptions, buildMicroBranchOptions } from '../../../apps/web/src/utils/beginnerGuide.js';

it('covers every gated clue with each preset character and validates gear and bestiary counts', () => {
  for (const mod of [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS]) {
    for (const actor of mod.presetInvestigators ?? []) {
      for (const clue of mod.clues ?? []) {
        const skills = clue.check?.skills ?? [];
        if (skills.length) expect(skills.some(s => s === 'SAN' || s in actor.skills), actor.name + clue.id).toBe(true);
      }
    }
  }
  expect(Object.keys(GEAR_CATALOG)).toHaveLength(22);
  expect(ALL_BESTIARY_TEMPLATES).toHaveLength(12);
});

for (const id of ['mod_celadon_pawnshop', 'mod_sky_ark']) {
  it('targets a real enemy with an owned combat action in ' + id, () => {
    const mod = BUILTIN_MODULE_PACKS.find(m => m.id === id)!;
    const actor = mod.presetInvestigators![1];
    const dnd = id === 'mod_sky_ark';
    const enemy = createEnemyFromTemplate(dnd ? 'dnd_cloud_raider' : 'coc_opera_shade', '1')!;
    const state = { campaign: mod, timeline: [], projectedState: {
      scene: { location: '入口' }, discoveredClues: [], investigators: { [actor.id]: actor, [enemy.id]: enemy }
    } } as unknown as Parameters<typeof buildBeginnerActionOptions>[0];
    const attack = buildBeginnerActionOptions(state, actor.id).find(o => o.iconKind === 'combat')!;
    expect(attack.directCommand).toMatchObject({
      actionType: dnd ? 'RESOLVE_DND_ATTACK' : 'RESOLVE_COC_COMBAT',
      payload: { actorId: actor.id, targetActorId: enemy.id }
    });
  });
}

it('does not copy a private clue into a public suggestion or count it as public evidence', () => {
  const mod = BUILTIN_MODULE_PACKS.find(m => m.id === 'mod_celadon_pawnshop')!;
  const actor = mod.presetInvestigators![0];
  const state = { campaign: mod, timeline: [], projectedState: {
    scene: { location: '入口' }, investigators: { [actor.id]: actor }, deductions: mod.deductions,
    discoveredClues: [{ id: 'a', title: '甲' }, { id: 'b', title: '单席密文', visibleSeatId: 'private' }]
  } } as unknown as Parameters<typeof buildBeginnerActionOptions>[0];
  const allLabels = new Set<string>();
  for (const variant of [0, 1, 2, 3]) {
    const options = buildBeginnerActionOptions(state, actor.id, variant);
    expect(options).toHaveLength(4);
    expect(JSON.stringify(options)).not.toContain('单席密文');
    expect(options.some(o => o.uiAction === 'open_clues')).toBe(false);
    for (const opt of options) allLabels.add(opt.label);
  }
  expect(allLabels.size).toBeGreaterThanOrEqual(12);
  const micro = buildMicroBranchOptions(state, actor.id, [
    { id: 'spot_1', title: '雕花柜台', actionDraft: '我细看雕花柜台边缘的划痕。' }
  ]);
  expect(micro.length).toBeGreaterThanOrEqual(2);
  expect(JSON.stringify(micro)).not.toContain('单席密文');
});

it('keeps secret, private and other-track material out of all four stances and micro actions', () => {
  const mod = TUTORIAL_MODULE_PACK;
  const [hero] = mod.presetInvestigators!;
  const state = { campaign: mod, timeline: [], explorationLocations: [{ current: true, id: 'here' }],
    projectedState: {
      scene: { location: '入口' }, investigators: { [hero.id]: hero },
      meta: { loopSlice: { enabled: true, defaultSliceId: 'B', seatSlices: { guest: 'B' }, actorSlices: { [hero.id]: 'A' } } },
      discoveredClues: [{ id: 'a', title: '甲证', loopSliceId: 'A' }, { id: 'b', title: '乙证', loopSliceId: 'B' },
        { id: 'c', title: '私信', visibleSeatId: 'guest' }],
      npcTracks: [{ name: '异地人物', locationId: 'there' }]
    }
  } as unknown as Parameters<typeof buildBeginnerActionOptions>[0];
  const points = [
    { id: 's', title: '禁区', actionDraft: '禁区', secret: true },
    { id: 'p', title: '私信', actionDraft: '私信', unlockClueId: 'c' },
    { id: 'a', title: '甲证', actionDraft: '甲证', unlockClueId: 'a' },
    { id: 'b', title: '乙证', actionDraft: '乙证', unlockClueId: 'b' }
  ];
  for (const seat of [undefined, 'guest']) {
    const chips = buildMicroBranchOptions(state, hero.id, points, [], seat);
    const cards = [0, 1, 2, 3].flatMap(i => buildBeginnerActionOptions(state, hero.id, i, points, seat));
    const plain = [0, 1, 2, 3].flatMap(i => buildBeginnerActionOptions(state, hero.id, i, [], seat));
    const text = JSON.stringify([...chips, ...cards, ...plain]);
    expect(text).not.toMatch(/禁区|私信|异地人物/);
    expect(text).toContain(seat ? '乙证' : '甲证');
    expect(text).not.toContain(seat ? '甲证' : '乙证');
    expect(cards).toHaveLength(16);
  }
});

it('keeps distinct actionable choices with no points or duplicate custom points', () => {
  const mod = TUTORIAL_MODULE_PACK;
  const [hero] = mod.presetInvestigators!;
  const state = { campaign: mod, timeline: [], projectedState: {
    scene: { location: '入口' }, discoveredClues: [], investigators: { [hero.id]: hero }
  } } as unknown as Parameters<typeof buildBeginnerActionOptions>[0];
  const point = { id: 'same', title: '旧钟', actionDraft: '听钟声' };
  for (const points of [[], [point, point]]) {
    const chips = buildMicroBranchOptions(state, hero.id, points);
    expect(chips.length).toBeGreaterThan(0);
    expect(new Set(chips.map(c => c.id)).size).toBe(chips.length);
    for (const i of [0, 1, 2, 3]) {
      const cards = buildBeginnerActionOptions(state, hero.id, i, points);
      expect(new Set(cards.map(c => c.id)).size).toBe(4);
      expect(cards.every(c => c.label && (c.actionText || c.uiAction || c.directCommand))).toBe(true);
    }
  }
});

it('keeps a fourth action for a custom investigator with no specialty', () => {
  const hero = { ...TUTORIAL_MODULE_PACK.presetInvestigators![0], skills: {} };
  const state = { campaign: TUTORIAL_MODULE_PACK, timeline: [], projectedState: {
    scene: { location: '入口' }, discoveredClues: [], investigators: { [hero.id]: hero }
  } } as unknown as Parameters<typeof buildBeginnerActionOptions>[0];
  for (const i of [0, 1, 2, 3]) expect(buildBeginnerActionOptions(state, hero.id, i)).toHaveLength(4);
});
