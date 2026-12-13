import { describe, expect, it } from 'vitest';
import {
  Coc7eSubsetRuleset,
  Dnd5eSubsetRuleset,
  getRulesetPack,
  listRulesetPacks,
  registerRulesetPack,
  unregisterRulesetPack,
  verifyRulesetContract
} from '../src/index.js';
import type { RulesetPack } from '../src/index.js';

const SampleFateLiteRuleset: RulesetPack = {
  manifest: {
    packId: 'sample-fate-lite',
    version: '0.1.0',
    name: 'Fate Lite 示例规则包',
    description: '演示外置插件规则包契约的最小可运行实现。',
    supportedActions: ['SPEAK', 'ROLL_DICE', 'REVEAL_CLUE']
  },
  createInitialState(seed) {
    return {
      rulesetPackId: 'sample-fate-lite',
      rulesetVersion: '0.1.0',
      round: seed?.round ?? 0,
      scene: seed?.scene ?? { location: '浮空港', time: '黄昏', tension: '平静' },
      investigators: seed?.investigators ?? {},
      discoveredClues: seed?.discoveredClues ?? [],
      secretNotes: seed?.secretNotes ?? [],
      facts: seed?.facts ?? []
    };
  },
  validate(_state, command, seat) {
    if (command.actionType === 'SPEAK') return { ok: true };
    if (command.actionType === 'ROLL_DICE') return { ok: true };
    if (command.actionType === 'REVEAL_CLUE') {
      return seat.role === 'gm' ? { ok: true } : { ok: false, error: '仅 GM 可揭示线索' };
    }
    return { ok: false, error: `不支持的动作: ${command.actionType}` };
  },
  adjudicate(_state, command, rng) {
    if (command.actionType === 'ROLL_DICE') {
      const rec = rng.roll(String(command.payload.notation ?? '4d3-8'));
      return [{ visibility: 'public', eventType: 'DICE_ROLLED', payload: { notation: rec.notation, rolls: rec.rolls, total: rec.total } }];
    }
    if (command.actionType === 'SPEAK') {
      return [{ visibility: 'public', eventType: 'DIALOGUE_SPOKEN', payload: { text: String(command.payload.text ?? '') } }];
    }
    return [];
  },
  reduce(state, event) {
    const next = structuredClone(state);
    if (event.eventType === 'DIALOGUE_SPOKEN' || event.eventType === 'DICE_ROLLED') {
      next.round += 1;
    }
    return next;
  }
};

describe('v1.0 Ruleset Plugin SDK & Contract Verifier', () => {
  it('passes full contract verification on built-in CoC 7e and D&D 5e rulesets', () => {
    const coc = verifyRulesetContract(Coc7eSubsetRuleset);
    expect(coc.valid).toBe(true);
    expect(coc.checks.length).toBeGreaterThanOrEqual(5);

    const dnd = verifyRulesetContract(Dnd5eSubsetRuleset);
    expect(dnd.valid).toBe(true);
    expect(dnd.checks.length).toBeGreaterThanOrEqual(5);
  });

  it('registers, validates, lists, and unregisters third-party ruleset packs safely', () => {
    const report = verifyRulesetContract(SampleFateLiteRuleset);
    expect(report.valid).toBe(true);

    registerRulesetPack(SampleFateLiteRuleset);
    try {
      expect(getRulesetPack('sample-fate-lite').manifest.name).toBe('Fate Lite 示例规则包');
      expect(listRulesetPacks().some((p) => p.manifest.packId === 'sample-fate-lite')).toBe(true);
      expect(() => registerRulesetPack(Coc7eSubsetRuleset)).toThrow();
    } finally {
      expect(unregisterRulesetPack('sample-fate-lite')).toBe(true);
    }
    expect(() => getRulesetPack('sample-fate-lite')).toThrow();
  });

  it('fails contract probes for nondeterminism, input mutation and permissive GM validation', () => {
    let runningTotal = 0;
    const nondeterministic: RulesetPack = {
      ...SampleFateLiteRuleset,
      adjudicate(state, command, rng) {
        return SampleFateLiteRuleset.adjudicate(state, command, rng)
          .map((event) => ({ ...event, payload: { ...event.payload, runningTotal: runningTotal++ } }));
      }
    };
    const clockUsing: RulesetPack = {
      ...SampleFateLiteRuleset,
      createInitialState() {
        return { ...SampleFateLiteRuleset.createInitialState(), round: Date.now() };
      }
    };
    const mutatingAdjudicator: RulesetPack = {
      ...SampleFateLiteRuleset,
      adjudicate(state, command, rng) {
        state.scene.location = 'changed';
        return SampleFateLiteRuleset.adjudicate(state, command, rng);
      }
    };
    const mutatingReducer: RulesetPack = {
      ...SampleFateLiteRuleset,
      adjudicate(state, command, rng) {
        const events = SampleFateLiteRuleset.adjudicate(state, command, rng);
        return [...events, ...events];
      },
      reduce(state, event) {
        if (state.round > 0) state.scene.location = 'changed';
        return SampleFateLiteRuleset.reduce(state, event);
      }
    };
    const permissive: RulesetPack = {
      ...SampleFateLiteRuleset,
      validate(state, command, seat) {
        if (command.actionType === 'ADVANCE_CLOCK') return { ok: true };
        return SampleFateLiteRuleset.validate(state, command, seat);
      }
    };
    const throwing: RulesetPack = {
      ...SampleFateLiteRuleset,
      validate(state, command, seat) {
        if (command.actionType === 'REVEAL_CLUE') throw new Error('invalid player');
        return SampleFateLiteRuleset.validate(state, command, seat);
      }
    };

    const cases = [
      [nondeterministic, 'deterministic_adjudicate'],
      [clockUsing, 'deterministic_initial_state'],
      [mutatingAdjudicator, 'deterministic_adjudicate'],
      [mutatingReducer, 'pure_deterministic_reduce'],
      [permissive, 'gm_privilege_enforcement'],
      [throwing, 'gm_privilege_enforcement']
    ] as const;
    for (const [pack, name] of cases) {
      const report = verifyRulesetContract(pack);
      expect(report.valid).toBe(false);
      expect(report.checks).toContainEqual(expect.objectContaining({ name, passed: false }));
    }
  });
});
