import { describe, expect, it } from 'vitest';
import {
  Coc7eSubsetRuleset, DEMO_COC_CHARACTER, DEMO_COC_INVESTIGATOR, DEMO_COC_LORE,
  MODULE_BLACKWOOD_MANOR, MODULE_MIDNIGHT_DORM_404
} from '@tavern/core';
import { prepareIntent } from '../src/engine/intent.js';

describe('AI-GM clue permissions', () => {
  const state = Coc7eSubsetRuleset.createInitialState({ investigators: { inv: DEMO_COC_INVESTIGATOR } });
  const card = { ...DEMO_COC_CHARACTER, rawExtensions: { clues: MODULE_BLACKWOOD_MANOR.clues } };
  const lore = DEMO_COC_LORE.map((entry, i) => ({ ...entry, id: String(i), campaignId: 'test' }));
  const clueId = 'clue_cult_letter';
  const proposal = {
    actionType: 'ATTEMPT_CHECK' as const, payload: { difficulty: 'hard', skillName: '侦查' }, onSuccess: { clueId }
  };

  it('requires enabled lore, the right target, skill and difficulty, and a still-locked clue', () => {
    const intent = prepareIntent(card, lore, state, 'inv', '调查书桌');
    expect(intent.resolve(proposal).effects).toHaveLength(1);
    for (const payload of [{ difficulty: 'regular', skillName: '侦查' }, { difficulty: 'hard', skillName: '潜行' }]) {
      expect(intent.resolve({ ...proposal, payload }).effects).toEqual([]);
    }
    expect(prepareIntent(card, lore, state, 'inv', '检查天花板').resolve(proposal).effects).toEqual([]);
    const disabled = lore.map(l => ({ ...l, enabled: false }));
    expect(prepareIntent(card, disabled, state, 'inv', '调查书桌').resolve(proposal).effects).toEqual([]);
    for (const visibleSeatId of [null, 'other-seat']) {
      const known = { ...state, discoveredClues: [{ id: clueId, title: '已分发', summary: '内容', visibleSeatId }] };
      expect(prepareIntent(card, lore, known, 'inv', '调查书桌').resolve(proposal).effects).toEqual([]);
    }
  });

  it('requires the right room and a public prerequisite before proposing the finale', () => {
    const mod = MODULE_MIDNIGHT_DORM_404;
    const scenario = { ...card, rawExtensions: { clues: mod.clues, locations: mod.locations } };
    const entries = mod.loreEntries.map((l, i) => ({ ...l, campaignId: 'test', id: String(i) }));
    const scene = { ...state.scene, location: mod.locations[2].name };
    const prerequisite = { id: 'clue_inverse_freq', title: '公式', summary: '参数' };
    const attempt = (s: typeof state) => prepareIntent(scenario, entries, s, 'inv', '把示波器调到317Hz')
      .resolve({ actionType: 'SAN_CHECK', payload: {}, onSuccess: { clueId: 'clue_rescue' } }).effects;
    expect(attempt({ ...state, scene })).toEqual([]);
    expect(attempt({ ...state, discoveredClues: [prerequisite] })).toEqual([]);
    expect(attempt({ ...state, scene, discoveredClues: [{ ...prerequisite, visibleSeatId: 'another' }] })).toEqual([]);
    expect(attempt({ ...state, scene, discoveredClues: [prerequisite] })).toHaveLength(1);
  });
});
