import { describe, expect, it } from 'vitest';
import {
  Coc7eSubsetRuleset,
  DEMO_COC_INVESTIGATOR,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  MODULE_GREYSTONE_RUINS,
  doubleDiceNotationForCrit,
  parseSlashCommand,
  replayState
} from '../src/index.js';
import type { Command, GameEvent, Seat } from '../src/index.js';

const gmSeat: Seat = {
  id: 'seat_gm',
  campaignId: 'camp_1',
  name: 'KP',
  role: 'gm',
  controllerType: 'human'
};

function playerSeat(actorId: string): Seat {
  return {
    id: `seat_${actorId}`,
    campaignId: 'camp_1',
    name: actorId,
    role: 'player',
    controllerType: 'human',
    actorId
  };
}

function makeCmd(actionType: Command['actionType'], payload: Record<string, unknown>, seat: Seat): Command {
  return {
    commandId: 'cmd_test',
    campaignId: 'camp_1',
    branchId: 'br_1',
    expectedRevisionId: 'rev_0',
    seatId: seat.id,
    actionType,
    payload
  };
}

describe('v0.7 CoC 7e deep combat, wounds, insanity & skill growth', () => {
  it('resolves dodge ties for defender, fight_back ties for attacker, major wounds and first aid', () => {
    const invA = structuredClone(DEMO_COC_INVESTIGATOR);
    const invB = { ...structuredClone(DEMO_COC_INVESTIGATOR), id: 'inv_b', name: '张医生', hp: 10, maxHp: 10 };
    let state = Coc7eSubsetRuleset.createInitialState({ investigators: { [invA.id]: invA, [invB.id]: invB } });

    // Dodge tie: both regular success (attacker rolls 40 <= 45, defender rolls 30 <= 45 -> defender wins tie)
    const dodgeCmd = makeCmd(
      'RESOLVE_COC_COMBAT',
      { actorId: invA.id, targetActorId: invB.id, attackSkill: '格斗', defenseMode: 'dodge', damageNotation: '1d6' },
      playerSeat(invA.id)
    );
    expect(Coc7eSubsetRuleset.validate(state, dodgeCmd, playerSeat(invA.id)).ok).toBe(true);
    const dodgeDrafts = Coc7eSubsetRuleset.adjudicate(state, dodgeCmd, new FixedDiceSource({ d100Results: [40, 30] }));
    expect(dodgeDrafts[0].payload.winner).toBe('defender');
    expect(dodgeDrafts[0].payload.damage).toBe(0);

    // Fight back tie: both regular success -> attacker wins tie and inflicts major wound (damage 5 >= floor(10/2))
    const counterCmd = makeCmd(
      'RESOLVE_COC_COMBAT',
      { actorId: invA.id, targetActorId: invB.id, attackSkill: '格斗', defenseMode: 'fight_back', defenseSkill: '格斗', damageNotation: '1d6' },
      playerSeat(invA.id)
    );
    const counterDrafts = Coc7eSubsetRuleset.adjudicate(
      state,
      counterCmd,
      new FixedDiceSource({ d100Results: [40, 35], notationTotals: [5] })
    );
    expect(counterDrafts[0].payload.winner).toBe('attacker');
    expect(counterDrafts[0].payload.majorWoundTriggered).toBe(true);
    state = Coc7eSubsetRuleset.reduce(state, counterDrafts[0]);
    expect(state.investigators[invB.id].hp).toBe(5);
    expect(state.investigators[invB.id].conditions).toContain('重伤');
    expect(state.investigators[invA.id].checkedSkills).toContain('格斗');

    // First aid restores 1 HP
    const healCmd = makeCmd(
      'APPLY_HEALING',
      { actorId: invA.id, targetActorId: invB.id, mode: 'first_aid' },
      playerSeat(invA.id)
    );
    const healDrafts = Coc7eSubsetRuleset.adjudicate(state, healCmd, new FixedDiceSource());
    state = Coc7eSubsetRuleset.reduce(state, healDrafts[0]);
    expect(state.investigators[invB.id].hp).toBe(6);
  });

  it('tracks indefinite insanity across session SAN losses and runs deterministic skill growth', () => {
    const inv = { ...structuredClone(DEMO_COC_INVESTIGATOR), san: 60, maxSan: 60 };
    let state = Coc7eSubsetRuleset.createInitialState({ investigators: { [inv.id]: inv } });

    // 20% of 60 = 12; two losses of 6 trigger indefinite insanity on the second
    const sanCmd = makeCmd('SAN_CHECK', { actorId: inv.id, successLoss: '0', failureLoss: '1d6', reason: '深渊注视' }, playerSeat(inv.id));
    const d1 = Coc7eSubsetRuleset.adjudicate(state, sanCmd, new FixedDiceSource({ d100Results: [90], notationTotals: [6, 2] }));
    expect(d1[0].payload.temporaryInsanityTriggered).toBe(true);
    expect(d1[0].payload.indefiniteInsanityTriggered).toBe(false);
    state = Coc7eSubsetRuleset.reduce(state, d1[0]);

    const d2 = Coc7eSubsetRuleset.adjudicate(state, sanCmd, new FixedDiceSource({ d100Results: [90], notationTotals: [6, 3] }));
    expect(d2[0].payload.indefiniteInsanityTriggered).toBe(true);
    state = Coc7eSubsetRuleset.reduce(state, d2[0]);
    expect(state.investigators[inv.id].conditions).toContain('不定性疯狂');
    const d3 = Coc7eSubsetRuleset.adjudicate(state, sanCmd, new FixedDiceSource({ d100Results: [90], notationTotals: [6, 3] }));
    expect(d3[0].payload.indefiniteInsanityTriggered).toBe(false);

    // Skill check success records checkedSkills, then GROW_SKILLS raises it when d100 > current
    const chkCmd = makeCmd('ATTEMPT_CHECK', { actorId: inv.id, skillName: '侦查', difficulty: 'regular' }, playerSeat(inv.id));
    const chk = Coc7eSubsetRuleset.adjudicate(state, chkCmd, new FixedDiceSource({ d100Results: [20] }));
    state = Coc7eSubsetRuleset.reduce(state, chk[0]);
    expect(state.investigators[inv.id].checkedSkills).toContain('侦查');

    // Player seat cannot grow another investigator's skills
    expect(
      Coc7eSubsetRuleset.validate(state, makeCmd('GROW_SKILLS', { actorId: inv.id }, playerSeat('other')), playerSeat('other')).ok
    ).toBe(false);

    const beforeSpot = state.investigators[inv.id].skills['侦查'];
    const unchecked = makeCmd('GROW_SKILLS', { actorId: inv.id, skills: ['格斗'] }, playerSeat(inv.id));
    expect(Coc7eSubsetRuleset.validate(state, unchecked, playerSeat(inv.id)).ok).toBe(false);
    const growCmd = makeCmd('GROW_SKILLS', { actorId: inv.id, skills: ['侦查', '侦查'] }, playerSeat(inv.id));
    const grown = Coc7eSubsetRuleset.adjudicate(state, growCmd, new FixedDiceSource({ d100Results: [88], notationTotals: [7] }));
    expect(grown[0].payload.results).toHaveLength(1);
    state = Coc7eSubsetRuleset.reduce(state, grown[0]);
    expect(state.investigators[inv.id].skills['侦查']).toBe(beforeSpot + 7);
    expect(state.investigators[inv.id].checkedSkills).toEqual([]);
  });

  it('uses defender damage and distinguishes odd-HP wounds, unconsciousness and stabilization', () => {
    const patient = { ...structuredClone(DEMO_COC_INVESTIGATOR), hp: 4, maxHp: 9 };
    const opponent = { ...structuredClone(DEMO_COC_INVESTIGATOR), id: 'opponent' };
    const state = Coc7eSubsetRuleset.createInitialState({ investigators: { [patient.id]: patient, [opponent.id]: opponent } });
    const combat = makeCmd('RESOLVE_COC_COMBAT', {
      actorId: patient.id, targetActorId: opponent.id, defenseMode: 'fight_back',
      damageNotation: '8', counterDamageNotation: '4'
    }, gmSeat);
    const resolve = () => Coc7eSubsetRuleset.adjudicate(state, combat, new FixedDiceSource({ d100Results: [90, 1] }))[0];

    const counter = resolve();
    expect(counter.payload).toMatchObject({
      winner: 'defender', defenseSkill: '格斗', damage: 4, damagedActorId: patient.id,
      majorWoundTriggered: false, woundOutcome: 'unconscious'
    });
    const unconscious = Coc7eSubsetRuleset.reduce(state, counter);
    expect(unconscious.investigators[patient.id]).toMatchObject({ hp: 0, conditions: ['昏迷'] });
    expect(unconscious.investigators[opponent.id].hp).toBe(opponent.hp);

    combat.payload.counterDamageNotation = '5';
    const dying = Coc7eSubsetRuleset.reduce(state, resolve());
    expect(dying.investigators[patient.id]).toMatchObject({ hp: 0, conditions: ['重伤', '昏迷', '濒死'] });
    const treat = (mode: string) => makeCmd('APPLY_HEALING', { actorId: opponent.id, targetActorId: patient.id, mode }, gmSeat);
    expect(Coc7eSubsetRuleset.validate(dying, treat('medicine'), gmSeat).ok).toBe(false);
    const aid = Coc7eSubsetRuleset.adjudicate(dying, treat('first_aid'), new FixedDiceSource())[0];
    expect(aid.payload).toMatchObject({ amount: 0, stabilized: true });
    const stabilized = Coc7eSubsetRuleset.reduce(dying, aid);
    expect(stabilized.investigators[patient.id]).toMatchObject({ hp: 0, conditions: ['重伤', '昏迷', '已稳定'] });
    expect(Coc7eSubsetRuleset.validate(stabilized, treat('first_aid'), gmSeat).ok).toBe(false);
    expect(Coc7eSubsetRuleset.validate(stabilized, treat('medicine'), gmSeat).ok).toBe(true);
    const medicine = Coc7eSubsetRuleset.adjudicate(stabilized, treat('medicine'), new FixedDiceSource({ notationTotals: [2] }))[0];
    expect(Coc7eSubsetRuleset.reduce(stabilized, medicine).investigators[patient.id]).toMatchObject({ hp: 2, conditions: ['重伤'] });

    combat.payload.counterDamageNotation = '9';
    const dead = Coc7eSubsetRuleset.reduce(state, resolve());
    expect(dead.investigators[patient.id]).toMatchObject({ hp: 0, conditions: ['重伤', '阵亡'] });
    expect(Coc7eSubsetRuleset.validate(dead, treat('first_aid'), gmSeat).ok).toBe(false);
  });
});

describe('v0.7 D&D 5e crits, tempHp, concentration, spells, death saves & rests', () => {
  it('doubles crit dice, absorbs tempHp first, flags concentration DC and resolves spells/rests/death saves', () => {
    expect(doubleDiceNotationForCrit('1d8+3')).toBe('2d8+3');
    expect(doubleDiceNotationForCrit('d8+3')).toBe('2d8+3');
    expect(doubleDiceNotationForCrit('1d8+2d6+4')).toBe('2d8+4d6+4');
    expect(doubleDiceNotationForCrit('2d6+1d4+2')).toBe('4d6+2d4+2');
    expect(doubleDiceNotationForCrit('5')).toBe('5');

    const paladin = structuredClone(MODULE_GREYSTONE_RUINS.presetInvestigators[0]);
    const wizard = {
      ...structuredClone(MODULE_GREYSTONE_RUINS.presetInvestigators[2]),
      tempHp: 4,
      conditions: ['专注']
    };
    const seed = { investigators: { [paladin.id]: paladin, [wizard.id]: wizard } };
    let state = Dnd5eSubsetRuleset.createInitialState(seed);
    const events: GameEvent[] = [];
    const apply = (drafts: ReturnType<typeof Dnd5eSubsetRuleset.adjudicate>) => {
      for (const d of drafts) {
        const ev = { ...d, id: `ev_${events.length}`, campaignId: 'camp_1', revisionId: 'rev_1', seqInRev: events.length, createdAt: '' };
        events.push(ev);
        state = Dnd5eSubsetRuleset.reduce(state, ev);
      }
    };

    // Nat 20 crit deals 10 damage: absorbs 4 tempHp, then 6 hp (8 -> 2), concentration DC = max(10, floor(10/2)) = 10
    const atkCmd = makeCmd(
      'RESOLVE_DND_ATTACK',
      { actorId: paladin.id, targetActorId: wizard.id, attackName: '长剑', attackBonus: 5, damageNotation: '1d8+3' },
      playerSeat(paladin.id)
    );
    const atkDrafts = Dnd5eSubsetRuleset.adjudicate(state, atkCmd, new FixedDiceSource({ notationTotals: [20, 10] }));
    expect(atkDrafts[0].payload).toMatchObject({ critical: true, hit: true, damage: 10, damageNotation: '2d8+3', concentrationCheckDc: 10 });
    apply(atkDrafts);
    expect(state.investigators[wizard.id].tempHp).toBe(0);
    expect(state.investigators[wizard.id].hp).toBe(2);

    // Wizard casts 2 1st-level spells, 3rd fails validation
    const castCmd = makeCmd('CAST_SPELL', { actorId: wizard.id, spellName: '魔法飞弹', slotLevel: 1, concentration: true }, playerSeat(wizard.id));
    apply(Dnd5eSubsetRuleset.adjudicate(state, castCmd, new FixedDiceSource()));
    apply(Dnd5eSubsetRuleset.adjudicate(state, castCmd, new FixedDiceSource()));
    expect(state.investigators[wizard.id].spellSlots?.['1'].current).toBe(0);
    expect(Dnd5eSubsetRuleset.validate(state, castCmd, playerSeat(wizard.id)).ok).toBe(false);

    // Drop wizard to 0 HP then roll death save nat 1 (+2 failures) and nat 20 (revive 1 HP)
    apply(Dnd5eSubsetRuleset.adjudicate(state, makeCmd('ADJUST_STAT', { actorId: wizard.id, stat: 'hp', delta: -5 }, gmSeat), new FixedDiceSource()));
    expect(state.investigators[wizard.id].hp).toBe(0);
    const dsCmd = makeCmd('DEATH_SAVE', { actorId: wizard.id }, playerSeat(wizard.id));
    apply(Dnd5eSubsetRuleset.adjudicate(state, dsCmd, new FixedDiceSource({ notationTotals: [1] })));
    expect(state.investigators[wizard.id].deathSaves?.failures).toBe(2);
    apply(Dnd5eSubsetRuleset.adjudicate(state, dsCmd, new FixedDiceSource({ notationTotals: [20] })));
    expect(state.investigators[wizard.id].hp).toBe(1);
    expect(state.investigators[wizard.id].deathSaves).toEqual({ successes: 0, failures: 0 });

    // Short rest spends hit die, long rest refills HP and spell slots
    apply(Dnd5eSubsetRuleset.adjudicate(state, makeCmd('TAKE_REST', { actorId: wizard.id, kind: 'short', hitDiceToSpend: 1 }, playerSeat(wizard.id)), new FixedDiceSource({ notationTotals: [4] })));
    expect(state.investigators[wizard.id].hp).toBe(6);
    expect(state.investigators[wizard.id].hitDice?.current).toBe(0);

    apply(Dnd5eSubsetRuleset.adjudicate(state, makeCmd('TAKE_REST', { actorId: wizard.id, kind: 'long' }, playerSeat(wizard.id)), new FixedDiceSource()));
    expect(state.investigators[wizard.id].hp).toBe(wizard.maxHp);
    expect(state.investigators[wizard.id].spellSlots?.['1'].current).toBe(2);
    expect(state.investigators[wizard.id].hitDice?.current).toBe(1);

    // Deterministic replay check (Invariant I-1)
    const replayed = replayState(Dnd5eSubsetRuleset, Dnd5eSubsetRuleset.createInitialState(seed), events);
    expect(replayed).toEqual(state);
  });

  it('consumes temporary HP, ends concentration at zero and rejects terminal death saves', () => {
    const attacker = structuredClone(MODULE_GREYSTONE_RUINS.presetInvestigators[0]);
    const target = { ...structuredClone(MODULE_GREYSTONE_RUINS.presetInvestigators[2]), hp: 3, tempHp: 2, conditions: ['专注'] };
    const pack = Dnd5eSubsetRuleset;
    const state = pack.createInitialState({ investigators: { [attacker.id]: attacker, [target.id]: target } });
    const attack = makeCmd('RESOLVE_DND_ATTACK', { actorId: attacker.id, targetActorId: target.id, damageNotation: '5' }, gmSeat);
    const hit = pack.adjudicate(state, attack, new FixedDiceSource({ notationTotals: [20] }))[0];
    expect(hit.payload).toMatchObject({ critical: true, damage: 5, concentrationCheckDc: null });
    const downed = pack.reduce(state, hit);
    expect(downed.investigators[target.id]).toMatchObject({ hp: 0, tempHp: 0, conditions: ['倒地', '昏迷'] });
    const adjust = makeCmd('ADJUST_STAT', { actorId: target.id, stat: 'hp', delta: -3 }, gmSeat);
    expect(pack.reduce(state, pack.adjudicate(state, adjust, new FixedDiceSource())[0]).investigators[target.id].conditions)
      .not.toContain('专注');

    const save = makeCmd('DEATH_SAVE', { actorId: target.id }, playerSeat(target.id));
    expect(pack.validate(downed, save, playerSeat(target.id)).ok).toBe(true);
    for (const deathSaves of [{ successes: 3, failures: 0 }, { successes: 0, failures: 3 }]) {
      const terminal = structuredClone(downed);
      terminal.investigators[target.id].deathSaves = deathSaves;
      expect(pack.validate(terminal, save, playerSeat(target.id)).ok).toBe(false);
    }
  });

  it('spends legacy hit dice once, allows a zero-die rest and records server-rolled initiative', () => {
    const { hitDice: _hitDice, tempHp: _tempHp, spellSlots: _spellSlots, ...legacy } =
      structuredClone(MODULE_GREYSTONE_RUINS.presetInvestigators[2]);
    legacy.hp = 1;
    legacy.attributes = { DEX: 16, CON: 10 };
    const pack = Dnd5eSubsetRuleset;
    const initial = pack.createInitialState({ investigators: { [legacy.id]: legacy } });
    const rest = (hitDiceToSpend: number) => makeCmd('TAKE_REST', { actorId: legacy.id, kind: 'short', hitDiceToSpend }, gmSeat);
    const noDice = pack.adjudicate(initial, rest(0), new FixedDiceSource())[0];
    expect(noDice.payload).toMatchObject({ hitDiceSpent: 0, hpRestored: 0, rolls: [] });
    expect(pack.reduce(initial, noDice)).toEqual(initial);
    const spend = pack.adjudicate(initial, rest(1), new FixedDiceSource({ notationTotals: [4] }))[0];
    const rested = pack.reduce(initial, spend);
    expect(rested.investigators[legacy.id]).toMatchObject({ hp: 5, hitDice: { current: 0, max: 1, die: '1d8' } });
    expect(pack.validate(rested, rest(1), gmSeat).ok).toBe(false);
    expect(pack.validate(rested, rest(0), gmSeat).ok).toBe(true);
    const legacyEvent = { ...spend, payload: { ...spend.payload } };
    delete legacyEvent.payload.initializeHitDice;
    expect(pack.reduce(initial, legacyEvent).investigators[legacy.id].hitDice).toBeUndefined();
    expect(initial).not.toHaveProperty('tacticalMap');
    expect(initial).not.toHaveProperty('clocks');
    expect(initial).not.toHaveProperty('npcTracks');

    const initiative = makeCmd('SET_INITIATIVE', { rollForInvestigatorIds: [legacy.id] }, gmSeat);
    expect(pack.validate(initial, initiative, gmSeat).ok).toBe(true);
    const event = pack.adjudicate(initial, initiative, new FixedDiceSource({ notationTotals: [15] }))[0];
    expect(event.payload.rolls).toEqual([{ actorId: legacy.id, name: legacy.name, roll: 15, modifier: 3 }]);
    expect(pack.reduce(initial, event).initiative?.entries[0].score).toBe(18);
  });

  it('parses v0.7 slash commands cleanly across CoC and D&D', () => {
    expect(parseSlashCommand('/atk 长剑 +5 1d8+3 ac=15 adv', 'h1', 'dnd5e-subset')).toMatchObject({
      kind: 'direct',
      actionType: 'RESOLVE_DND_ATTACK',
      payload: { actorId: 'h1', attackName: '长剑', attackBonus: 5, damageNotation: '1d8+3', targetAc: 15, advantage: true }
    });
    expect(parseSlashCommand('/atk 长剑 +5 1d8+2d6+4', 'h1', 'dnd5e-subset')).toMatchObject({
      payload: { damageNotation: '1d8+2d6+4' }
    });
    expect(parseSlashCommand('/atk 格斗 1d3 counter 邪教徒', 'c1', 'coc7e-subset')).toMatchObject({
      kind: 'direct',
      actionType: 'RESOLVE_COC_COMBAT',
      payload: { actorId: 'c1', attackSkill: '格斗', damageNotation: '1d3', defenseMode: 'fight_back', targetName: '邪教徒' }
    });
    expect(parseSlashCommand('/save 敏捷 14 adv', 'h1', 'dnd5e-subset')).toMatchObject({
      kind: 'direct',
      actionType: 'SAVING_THROW',
      payload: { actorId: 'h1', ability: '敏捷', dc: 14, advantage: true }
    });
    expect(parseSlashCommand('/cast 1 护盾术 专注', 'h1', 'dnd5e-subset')).toMatchObject({
      kind: 'direct',
      actionType: 'CAST_SPELL',
      payload: { actorId: 'h1', slotLevel: 1, spellName: '护盾术', concentration: true }
    });
    expect(parseSlashCommand('/rest long', 'h1', 'dnd5e-subset')).toMatchObject({
      kind: 'direct',
      actionType: 'TAKE_REST',
      payload: { actorId: 'h1', kind: 'long' }
    });
    expect(parseSlashCommand('/grow 侦查', 'c1', 'coc7e-subset')).toMatchObject({
      kind: 'direct',
      actionType: 'GROW_SKILLS',
      payload: { actorId: 'c1', skills: ['侦查'] }
    });
  });
});
