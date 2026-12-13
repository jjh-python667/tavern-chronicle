import { describe, expect, it } from 'vitest';
import {
  Coc7eSubsetRuleset,
  MODULE_BLACKWOOD_MANOR,
  MODULE_MIDNIGHT_DORM_404,
  parseMarkdownScenario,
  projectWorldStateForAudience,
  serializeModuleToMarkdown,
  validateModulePack
} from '../src/index.js';
import type { ModulePack, Seat } from '../src/index.js';

const gmSeat: Seat = { id: 'seat_gm', campaignId: 'c1', name: 'KP', role: 'gm', controllerType: 'human' };
const playerSeat: Seat = { id: 'seat_p1', campaignId: 'c1', name: 'P1', role: 'player', controllerType: 'human', actorId: 'inv1' };

describe('v0.8 scenario validator, bidirectional Markdown & clocks/NPC projection', () => {
  it('validates builtin presets cleanly and catches DAG cycles and dangling references', () => {
    expect(validateModulePack(MODULE_MIDNIGHT_DORM_404).valid).toBe(true);
    expect(validateModulePack(MODULE_BLACKWOOD_MANOR).valid).toBe(true);

    const broken: ModulePack = {
      ...structuredClone(MODULE_BLACKWOOD_MANOR),
      locations: [
        { id: 'loc_a', name: 'A', publicDescription: 'A', connectedTo: ['loc_missing'], lockedByClueId: 'clue_missing', gmNotes: '' }
      ],
      clues: [
        { id: 'c1', title: 'C1', summary: 'S1', triggerCondition: '', check: { keywords: ['k'], skills: ['侦查'], difficulty: 'regular', requiresAll: ['c2'] } },
        { id: 'c2', title: 'C2', summary: 'S2', triggerCondition: '', check: { keywords: ['k'], skills: ['侦查'], difficulty: 'regular', requiresAny: ['c1'] } }
      ]
    };
    const report = validateModulePack(broken);
    expect(report.valid).toBe(false);
    const codes = report.issues.map((i) => i.code);
    expect(codes).toContain('DANGLING_LOCATION_LINK');
    expect(codes).toContain('DANGLING_LOCATION_LOCK');
    expect(codes).toContain('CLUE_DAG_CYCLE');
  });

  it('round-trips structured ModulePack via Markdown without losing locations, DAG or clocks', () => {
    const md = serializeModuleToMarkdown(MODULE_MIDNIGHT_DORM_404);
    expect(md).toContain('# 子夜四〇四');
    expect(md).toContain('19Hz 共振临界倒计时');
    const reparsed = parseMarkdownScenario(md);
    expect(reparsed.id).toBe(MODULE_MIDNIGHT_DORM_404.id);
    expect(reparsed.locations).toEqual(MODULE_MIDNIGHT_DORM_404.locations);
    expect(reparsed.clues).toEqual(MODULE_MIDNIGHT_DORM_404.clues);
    expect(reparsed.clocks).toEqual(MODULE_MIDNIGHT_DORM_404.clocks);
    expect(reparsed.npcTracks).toEqual(MODULE_MIDNIGHT_DORM_404.npcTracks);
  });

  it('enforces GM-only clocks & NPC updates and strips gm_only clocks & gmAgenda for players', () => {
    let state = Coc7eSubsetRuleset.createInitialState({
      clocks: MODULE_MIDNIGHT_DORM_404.clocks,
      npcTracks: MODULE_MIDNIGHT_DORM_404.npcTracks
    });

    const advCmd = {
      commandId: 'c_clk',
      campaignId: 'c1',
      branchId: 'b1',
      expectedRevisionId: 'r0',
      seatId: playerSeat.id,
      actionType: 'ADVANCE_CLOCK' as const,
      payload: { clockId: 'clk_campus_patrol', delta: 1 }
    };
    expect(Coc7eSubsetRuleset.validate(state, advCmd, playerSeat).ok).toBe(false);

    const gmAdv = { ...advCmd, seatId: gmSeat.id };
    expect(Coc7eSubsetRuleset.validate(state, gmAdv, gmSeat).ok).toBe(true);
    const drafts = Coc7eSubsetRuleset.adjudicate(state, gmAdv, {
      roll: () => ({ notation: '1', rolls: [1], total: 1 }),
      rollD100WithModifiers: () => ({ total: 10, unitsDie: 0, tensDice: [1], chosenTens: 1, bonusDice: 0, penaltyDice: 0 })
    });
    expect(drafts[0].visibility).toBe('gm_only');
    state = Coc7eSubsetRuleset.reduce(state, drafts[0]);
    expect(state.round).toBe(0);
    expect(state.clocks?.find((c) => c.id === 'clk_campus_patrol')?.current).toBe(1);

    const playerView = projectWorldStateForAudience(state, 'player', playerSeat.id);
    expect(playerView.clocks?.some((c) => c.id === 'clk_campus_patrol')).toBe(false);
    expect(playerView.clocks?.some((c) => c.id === 'clk_resonance')).toBe(true);
    expect(playerView.npcTracks?.[0]?.gmAgenda).toBeUndefined();

    const narratorView = projectWorldStateForAudience(state, 'public_narrator');
    expect(narratorView.clocks?.some((c) => c.id === 'clk_campus_patrol')).toBe(false);
    expect(narratorView.npcTracks?.[0]?.gmAgenda).toBeUndefined();
  });
});
