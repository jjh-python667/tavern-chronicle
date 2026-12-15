import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  DELPHI_99_PROMPTS,
  MODULE_ORPHEUS_ZERO_SECOND,
  ModulePackSchema,
  ORPHEUS_DIRECTOR_HINTS,
  ORPHEUS_ENDING_MATRIX,
  auditModuleReachability,
  createInitialDirectorState,
  createInitialMetaState,
  evaluateDirectorStep,
  projectWorldStateForAudience,
  resolveAtmospherePreset,
  validateModulePack
} from '../src/index.js';
import type { Seat } from '../src/index.js';

describe('Flagship Campaign Module: Orpheus Zero-Second (Phase 3B)', () => {
  it('registers in BUILTIN_MODULE_PACKS and passes schema validation & fixed-point reachability with 0 issues', () => {
    expect(BUILTIN_MODULE_PACKS.some((m) => m.id === MODULE_ORPHEUS_ZERO_SECOND.id)).toBe(true);
    expect(() => ModulePackSchema.parse(MODULE_ORPHEUS_ZERO_SECOND)).not.toThrow();

    const validation = validateModulePack(MODULE_ORPHEUS_ZERO_SECOND);
    expect(validation.valid, JSON.stringify(validation.issues)).toBe(true);
    expect(validation.issues).toEqual([]);

    const reach = auditModuleReachability(MODULE_ORPHEUS_ZERO_SECOND);
    expect(reach.deadlockFree, JSON.stringify(reach)).toBe(true);
    expect(reach.unreachableLocationIds).toEqual([]);
    expect(reach.unreachableClueIds).toEqual([]);
    expect(reach.unbackedSkillClueIds).toEqual([]);

    expect(
      resolveAtmospherePreset({
        modulePreset: MODULE_ORPHEUS_ZERO_SECOND.atmospherePreset,
        campaignName: MODULE_ORPHEUS_ZERO_SECOND.title
      })
    ).toBe('orpheus_abyss');
  });

  it('includes 4 preset investigators with Loop-0 sins, usable gear >= 3, and 100% solo skill coverage', () => {
    const invs = MODULE_ORPHEUS_ZERO_SECOND.presetInvestigators;
    expect(invs).toHaveLength(4);
    for (const inv of invs) {
      expect(inv.notes && inv.notes.length > 20, `${inv.name} missing Loop-0 sin/anomaly notes`).toBe(true);
      expect((inv.gear ?? []).length).toBeGreaterThanOrEqual(3);
      for (const clue of MODULE_ORPHEUS_ZERO_SECOND.clues) {
        const skills = clue.check?.skills ?? [];
        if (skills.length === 0) continue;
        expect(
          skills.some((sk) => sk === 'SAN' || sk in inv.skills),
          `${inv.name} lacks required skill for clue ${clue.id}`
        ).toBe(true);
      }
    }
    expect(invs.find((i) => i.id === 'inv_orp_crypto')?.inventory).toContain('机械打孔备忘卡');
  });

  it('covers all critical clues with failForwardCost, valid L1-L3 hints across 6 tricks, >=5 log mutations & 4 endings', () => {
    const criticalClues = MODULE_ORPHEUS_ZERO_SECOND.clues.filter((c) => c.critical);
    expect(criticalClues.length).toBeGreaterThanOrEqual(6);
    for (const c of criticalClues) {
      expect(c.failForwardCost, `${c.id} missing failForwardCost`).toBeTruthy();
    }

    expect(ORPHEUS_DIRECTOR_HINTS).toHaveLength(18);
    const trickGroups = new Map<string, Set<'L1' | 'L2' | 'L3'>>();
    for (const h of ORPHEUS_DIRECTOR_HINTS) {
      expect(h.trickId).toBeTruthy();
      const set = trickGroups.get(h.trickId!) ?? new Set();
      set.add(h.tier);
      trickGroups.set(h.trickId!, set);
    }
    expect(trickGroups.size).toBe(6);
    for (const [trickId, tiers] of trickGroups.entries()) {
      expect(Array.from(tiers).sort(), trickId).toEqual(['L1', 'L2', 'L3']);
    }

    const clueIds = new Set(MODULE_ORPHEUS_ZERO_SECOND.clues.map((c) => c.id));
    const versions = MODULE_ORPHEUS_ZERO_SECOND.metaNarrative?.logMutation?.clueVersions ?? {};
    expect(Object.keys(versions).length).toBeGreaterThanOrEqual(5);
    for (const [clueId, def] of Object.entries(versions)) {
      expect(clueIds.has(clueId), `Missing mutated clue ${clueId}`).toBe(true);
      expect(def.alphaSummary).not.toBe(def.betaSummary);
      if (def.triggerCondition?.onClueId) {
        expect(clueIds.has(def.triggerCondition.onClueId)).toBe(true);
      }
    }

    expect(DELPHI_99_PROMPTS.disguised.length).toBeGreaterThan(40);
    expect(DELPHI_99_PROMPTS.glitching.length).toBeGreaterThan(40);
    expect(DELPHI_99_PROMPTS.exposed.length).toBeGreaterThan(40);
    expect(new Set([DELPHI_99_PROMPTS.disguised, DELPHI_99_PROMPTS.glitching, DELPHI_99_PROMPTS.exposed]).size).toBe(3);

    const pairs = MODULE_ORPHEUS_ZERO_SECOND.metaNarrative?.contradictionBoard?.pairs ?? [];
    expect(pairs.length).toBeGreaterThanOrEqual(3);
    for (const p of pairs) {
      expect(clueIds.has(p.clueAId)).toBe(true);
      expect(clueIds.has(p.clueBId)).toBe(true);
    }

    expect(ORPHEUS_ENDING_MATRIX).toHaveLength(4);
    expect(new Set(ORPHEUS_ENDING_MATRIX.map((e) => e.id)).size).toBe(4);
    expect(MODULE_ORPHEUS_ZERO_SECOND.metaNarrative?.blindZone?.sensorOfflineByLocation).toMatchObject({
      loc_orp_breaker_3f: true,
      loc_orp_anchor_core: true
    });
  });

  it('links 3 deduction difficulties cleanly with AI Director & contradiction board visibility', () => {
    const baseState = Coc7eSubsetRuleset.createInitialState({
      investigators: Object.fromEntries(MODULE_ORPHEUS_ZERO_SECOND.presetInvestigators.map((i) => [i.id, i])),
      clues: MODULE_ORPHEUS_ZERO_SECOND.clues.slice(0, 2).map((c) => ({ id: c.id, title: c.title, summary: c.summary })),
      meta: createInitialMetaState(MODULE_ORPHEUS_ZERO_SECOND.metaNarrative)
    });
    const seats: Seat[] = [
      { id: 's1', campaignId: 'c1', name: '陆沉', role: 'player', controllerType: 'human', actorId: 'inv_orp_navigator' }
    ];

    // 1) story_immersion allows balanced L1 progressive hint when turnsSinceKeyClue accumulates
    const immersionInit = createInitialDirectorState({ enabled: true, deductionDifficulty: 'story_immersion' });
    let immersionState = { ...baseState, director: immersionInit };
    let stepped = evaluateDirectorStep(immersionState.director, {
      round: 1,
      state: immersionState,
      eventsInTurn: [],
      seats,
      actingSeatId: 's1',
      moduleHints: ORPHEUS_DIRECTOR_HINTS
    });
    stepped = evaluateDirectorStep(stepped.next, {
      round: 2,
      state: immersionState,
      eventsInTurn: [],
      seats,
      actingSeatId: 's1',
      moduleHints: ORPHEUS_DIRECTOR_HINTS
    });
    expect(stepped.next.tier).toBe('ASSIST_LIGHT');
    expect(stepped.next.activeDirective?.activeHint?.tier).toBe('L1');

    // 2) abyss_hardcore locks Director at BALANCED and hides player contradictionBoard in projection
    const hardcoreInit = createInitialDirectorState({ enabled: true, deductionDifficulty: 'abyss_hardcore' });
    const hardcoreState = {
      ...baseState,
      discoveredClues: [
        { id: 'clue_orp_window_ballistics', title: '防弹窗', summary: 'x' },
        { id: 'clue_orp_hot_casing', title: '弹壳', summary: 'y' }
      ],
      director: hardcoreInit
    };
    const hardcoreStep = evaluateDirectorStep(hardcoreState.director, {
      round: 5,
      state: hardcoreState,
      eventsInTurn: [],
      seats,
      actingSeatId: 's1',
      moduleHints: ORPHEUS_DIRECTOR_HINTS
    });
    expect(hardcoreStep.next.tier).toBe('BALANCED');
    expect(hardcoreStep.next.enabled).toBe(false);
    expect(hardcoreStep.next.lockedReason).toBe('abyss_hardcore');

    const projected = projectWorldStateForAudience(hardcoreState, 'player', 's1');
    expect(projected.meta?.contradictionBoard?.enabled).toBe(false);
    expect(projected.meta?.contradictionBoard?.pairs).toEqual([]);
  });
});
