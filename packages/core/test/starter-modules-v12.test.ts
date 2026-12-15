import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  MODULE_MIDNIGHT_DORM_404,
  ModulePackSchema,
  TUTORIAL_MODULE_PACK,
  auditModuleReachability,
  validateModulePack
} from '../src/index.js';

describe('Phase 3: Starter & Built-in Module Structure, Reachability & Solo-Playability Audit', () => {
  const allOfficialPacks = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];

  it('passes strict schema validation with zero errors and zero warnings across tutorial + all 7 built-in modules', () => {
    expect(allOfficialPacks).toHaveLength(10);
    for (const pack of allOfficialPacks) {
      expect(() => ModulePackSchema.parse(pack)).not.toThrow();
      const report = validateModulePack(pack);
      expect(report.valid, `${pack.id} validation errors: ${JSON.stringify(report.issues)}`).toBe(true);
      expect(report.issues, `${pack.id} unexpected warnings: ${JSON.stringify(report.issues)}`).toEqual([]);
    }
  });

  it('matches server movement with omitted edges and rejects a circular reveal lock', () => {
    const pack = structuredClone(MODULE_MIDNIGHT_DORM_404);
    const [start, target] = pack.locations;
    pack.scene.location = start.name;
    delete start.connectedTo;
    delete target.lockedByClueId;
    expect(auditModuleReachability(pack).reachableLocationIds).toContain(target.id);
    const [first, second] = pack.clues;
    target.lockedByClueId = second.id;
    first.check!.revealsLocationId = target.id;
    second.check!.requires = first.id;
    expect(auditModuleReachability(pack).unreachableClueIds).toContain(first.id);
  });

  it('confirms zero clue or location deadlocks via fixed-point reachability simulation for every built-in module', () => {
    for (const pack of allOfficialPacks) {
      const reach = auditModuleReachability(pack);
      expect(
        reach.deadlockFree,
        `${pack.id} reachability issue: ${JSON.stringify(reach)}`
      ).toBe(true);
      expect(reach.unreachableLocationIds).toEqual([]);
      expect(reach.unreachableClueIds).toEqual([]);
      expect(reach.unbackedSkillClueIds).toEqual([]);
    }
  });

  it('guarantees solo-playability (every preset character can pass every gated clue check) and zero secret leaks in public fields', () => {
    for (const pack of allOfficialPacks) {
      const publicBlob = [
        pack.title,
        pack.subtitle,
        pack.synopsis,
        pack.openingNarration,
        pack.characterCard.firstMes,
        ...(pack.locations ?? []).map((l) => l.publicDescription),
        ...(pack.npcTracks ?? []).map((n) => n.publicSummary)
      ].join('\n');
      expect(publicBlob, `${pack.id} leaked SECRET_ marker into public fields`).not.toContain('SECRET_');

      // Every secret lore entry follows consistent gm_secret + unlockClueId discipline
      for (const lore of pack.loreEntries) {
        if (lore.visibility === 'gm_secret') {
          expect(lore.unlockClueId, `${pack.id} secret lore "${lore.title}" missing unlockClueId`).toBeTruthy();
        }
      }

      // Every preset investigator should be able to clear every gated clue solo without soft-lock
      for (const inv of pack.presetInvestigators) {
        const invSkills = new Set([...Object.keys(inv.skills), ...(pack.rulesetPackId === 'coc7e-subset' ? ['SAN', '幸运'] : [])]);
        for (const clue of pack.clues ?? []) {
          const reqSkills = clue.check?.skills ?? [];
          if (reqSkills.length === 0) continue;
          const canPass = reqSkills.some((sk) => invSkills.has(sk));
          expect(
            canPass,
            `${pack.id}: preset character "${inv.name}" cannot pass clue "${clue.id}" (requires ${reqSkills.join('/')})`
          ).toBe(true);
        }
      }
    }
  });

  it('supports natural beginner Chinese phrasing on starter modules (tutorial watch & midnight dorm 404)', () => {
    const tutorialStorage = TUTORIAL_MODULE_PACK.locations?.find((l) => l.id === 'loc_watch_storage');
    expect(tutorialStorage?.aliases).toContain('储藏室');
    expect(tutorialStorage?.aliases).toContain('后屋');
    const tutorialClue = TUTORIAL_MODULE_PACK.clues?.find((c) => c.id === 'clue_watch_powder');
    expect(tutorialClue?.check?.keywords).toContain('铜粉');
    expect(tutorialClue?.check?.keywords).toContain('现场');

    const dormGuardRoom = MODULE_MIDNIGHT_DORM_404.locations?.find((l) => l.id === 'loc_guard_room');
    expect(dormGuardRoom?.aliases).toContain('门卫室');
    const dorm404 = MODULE_MIDNIGHT_DORM_404.locations?.find((l) => l.id === 'loc_room_404');
    expect(dorm404?.aliases).toContain('404实验室');
  });
});
