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
