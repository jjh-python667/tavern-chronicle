import { describe, expect, it } from 'vitest';
import { BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK, validateModulePack } from '../src/index.js';

describe('v3.0 AAA deepened modules and world integrity', () => {
  const allModules = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];

  it('validates all 11 official modules cleanly with 46 interconnected rooms and zero graph errors', () => {
    expect(allModules).toHaveLength(11);
    const totalLocations = allModules.reduce((acc, m) => acc + (m.locations?.length ?? 0), 0);
    expect(totalLocations).toBe(46);

    for (const mod of allModules) {
      const result = validateModulePack(mod);
      expect(result.valid, `${mod.id}: ${result.issues.map((i) => i.message).join('; ')}`).toBe(true);
      expect(result.issues.filter((i) => i.severity === 'error')).toEqual([]);
    }
  });

  it('ensures every official campaign has deep clues, chained deductions, destiny events, and living NPCs', () => {
    for (const mod of allModules) {
      expect((mod.clues ?? []).length, `${mod.id} clues`).toBeGreaterThanOrEqual(4);
      expect((mod.deductions ?? []).length, `${mod.id} deductions`).toBeGreaterThanOrEqual(2);
      expect((mod.destinyEvents ?? []).length, `${mod.id} destinyEvents`).toBeGreaterThanOrEqual(1);
      expect((mod.npcTracks ?? []).length, `${mod.id} npcTracks`).toBeGreaterThanOrEqual(1);

      const clueIds = new Set((mod.clues ?? []).map((c) => c.id));
      for (const ded of mod.deductions ?? []) {
        for (const req of ded.requiredClueIds) {
          expect(clueIds.has(req), `${mod.id}.${ded.id} missing clue ${req}`).toBe(true);
        }
      }
    }

    // Previously thin modules are now expanded into multi-room, multi-ending adventures
    const blackwood = BUILTIN_MODULE_PACKS.find((m) => m.id === 'mod_blackwood_manor')!;
    const greystone = BUILTIN_MODULE_PACKS.find((m) => m.id === 'mod_greystone_ruins')!;
    const dorm404 = BUILTIN_MODULE_PACKS.find((m) => m.id === 'mod_midnight_dorm_404')!;
    expect(blackwood.locations?.length).toBeGreaterThanOrEqual(4);
    expect(greystone.locations?.length).toBeGreaterThanOrEqual(3);
    expect(dorm404.locations?.length).toBeGreaterThanOrEqual(5);
  });
});
