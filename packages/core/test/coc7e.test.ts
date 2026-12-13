import { describe, expect, it } from 'vitest';
import { NumberGenerator } from '@dice-roller/rpg-dice-roller';
import {
  Coc7eSubsetRuleset,
  DEMO_COC_INVESTIGATOR,
  FixedDiceSource,
  evaluateCoc7eTier
} from '../src/index.js';
import type { Command, Seat } from '../src/index.js';

const playerSeat: Seat = {
  id: 'seat_player',
  campaignId: 'camp_1',
  name: '林默',
  role: 'player',
  controllerType: 'human'
};

describe('CoC 7e Subset Ruleset', () => {
  it('evaluates critical, extreme, hard, regular, failure, and fumble correctly', () => {
    expect(evaluateCoc7eTier(1, 60, 'extreme')).toEqual({ tier: 'critical', requiredThreshold: 12, success: true });
    expect(evaluateCoc7eTier(12, 60, 'extreme')).toEqual({ tier: 'extreme', requiredThreshold: 12, success: true });
    expect(evaluateCoc7eTier(13, 60, 'extreme')).toEqual({ tier: 'hard', requiredThreshold: 12, success: false });
    expect(evaluateCoc7eTier(30, 60, 'hard')).toEqual({ tier: 'hard', requiredThreshold: 30, success: true });
    expect(evaluateCoc7eTier(55, 60, 'regular')).toEqual({ tier: 'regular', requiredThreshold: 60, success: true });
    expect(evaluateCoc7eTier(61, 60, 'regular')).toEqual({ tier: 'failure', requiredThreshold: 60, success: false });
    expect(evaluateCoc7eTier(96, 40, 'regular')).toEqual({ tier: 'fumble', requiredThreshold: 40, success: false });
    // Hard check on skill 60 has requiredThreshold = 30 (< 50), so 96 is fumble!
    expect(evaluateCoc7eTier(96, 60, 'hard')).toEqual({ tier: 'fumble', requiredThreshold: 30, success: false });
    expect(evaluateCoc7eTier(97, 60, 'regular')).toEqual({ tier: 'failure', requiredThreshold: 60, success: false });
    expect(evaluateCoc7eTier(100, 60, 'regular')).toEqual({ tier: 'fumble', requiredThreshold: 60, success: false });
  });

  it('rejects non-finite dice expressions and restricts REVEAL_CLUE to GM seat', () => {
    const initial = Coc7eSubsetRuleset.createInitialState({
      investigators: { [DEMO_COC_INVESTIGATOR.id]: structuredClone(DEMO_COC_INVESTIGATOR) }
    });
    const invalidSanCmd: Command = {
      commandId: 'cmd_bad_san',
      campaignId: 'camp_1',
      branchId: 'br_1',
      expectedRevisionId: 'rev_0',
      seatId: playerSeat.id,
      actionType: 'SAN_CHECK',
      payload: { actorId: 'inv_linmo', successLoss: '0', failureLoss: '1/0', reason: 'test' }
    };
    expect(Coc7eSubsetRuleset.validate(initial, invalidSanCmd, playerSeat).ok).toBe(false);

    const revealByPlayer: Command = {
      commandId: 'cmd_player_reveal',
      campaignId: 'camp_1',
      branchId: 'br_1',
      expectedRevisionId: 'rev_0',
      seatId: playerSeat.id,
      actionType: 'REVEAL_CLUE',
      payload: { clueId: 'clue_cult_letter', title: '密信', summary: 'test' }
    };
    expect(Coc7eSubsetRuleset.validate(initial, revealByPlayer, playerSeat).ok).toBe(false);
  });

  it('validates dice notation without consuming the live dice engine', () => {
    const initial = Coc7eSubsetRuleset.createInitialState();
    const command: Command = {
      commandId: 'cmd_dice',
      campaignId: 'camp_1',
      branchId: 'br_1',
      expectedRevisionId: 'rev_0',
      seatId: playerSeat.id,
      actionType: 'ROLL_DICE',
      payload: { notation: '1d8+2d6+4' }
    };
    const previousEngine = NumberGenerator.generator.engine;
    const noLiveRoll = { next: () => { throw new Error('validation tried to roll a live die'); } };
    NumberGenerator.generator.engine = noLiveRoll;
    try {
      expect(Coc7eSubsetRuleset.validate(initial, command, playerSeat).ok).toBe(true);
      expect(NumberGenerator.generator.engine).toBe(noLiveRoll);
    } finally {
      NumberGenerator.generator.engine = previousEngine;
    }
  });

  it('adjudicates skill check, SAN loss, temporary insanity, and stat clamping deterministically', () => {
    const initial = Coc7eSubsetRuleset.createInitialState({
      investigators: { [DEMO_COC_INVESTIGATOR.id]: structuredClone(DEMO_COC_INVESTIGATOR) }
    });
    const rng = new FixedDiceSource({ d100Results: [25, 88], notationTotals: [5] });

    const checkCmd: Command = {
      commandId: 'cmd_1',
      campaignId: 'camp_1',
      branchId: 'br_1',
      expectedRevisionId: 'rev_0',
      seatId: playerSeat.id,
      actionType: 'ATTEMPT_CHECK',
      payload: { actorId: 'inv_linmo', skillName: '侦查', difficulty: 'hard' }
    };
    expect(Coc7eSubsetRuleset.validate(initial, checkCmd, playerSeat)).toEqual({ ok: true });
    const checkDrafts = Coc7eSubsetRuleset.adjudicate(initial, checkCmd, rng);
    expect(checkDrafts).toHaveLength(1);
    expect(checkDrafts[0].payload.roll).toBe(25);
    expect(checkDrafts[0].payload.tier).toBe('hard');
    expect(checkDrafts[0].payload.success).toBe(true);

    let next = Coc7eSubsetRuleset.reduce(initial, checkDrafts[0]);
    expect(next.round).toBe(1);

    const sanCmd: Command = {
      commandId: 'cmd_2',
      campaignId: 'camp_1',
      branchId: 'br_1',
      expectedRevisionId: 'rev_1',
      seatId: playerSeat.id,
      actionType: 'SAN_CHECK',
      payload: { actorId: 'inv_linmo', successLoss: '1', failureLoss: '1d6', reason: '目睹禁忌仪式' }
    };
    const sanDrafts = Coc7eSubsetRuleset.adjudicate(next, sanCmd, rng);
    expect(sanDrafts[0].payload.success).toBe(false);
    expect(sanDrafts[0].payload.sanLoss).toBe(5);
    expect(sanDrafts[0].payload.temporaryInsanityTriggered).toBe(true);

    next = Coc7eSubsetRuleset.reduce(next, sanDrafts[0]);
    expect(next.investigators.inv_linmo.san).toBe(55);
    expect(next.investigators.inv_linmo.conditions).toContain('临时性疯狂');

    const dmgCmd: Command = {
      commandId: 'cmd_3',
      campaignId: 'camp_1',
      branchId: 'br_1',
      expectedRevisionId: 'rev_2',
      seatId: playerSeat.id,
      actionType: 'ADJUST_STAT',
      payload: { actorId: 'inv_linmo', stat: 'hp', delta: -99 }
    };
    const dmgDrafts = Coc7eSubsetRuleset.adjudicate(next, dmgCmd, rng);
    next = Coc7eSubsetRuleset.reduce(next, dmgDrafts[0]);
    expect(next.investigators.inv_linmo.hp).toBe(0);
  });
});
