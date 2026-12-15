import { describe, expect, it } from 'vitest';
import {
  COC_BESTIARY,
  Coc7eSubsetRuleset,
  DND_BESTIARY,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  InvestigatorStateSchema,
  ModulePackSchema,
  PLAY_STYLE_LIST,
  TEMPLATE_BESTIARY_PACK_JSON,
  TEMPLATE_CHARACTER_JSON,
  TEMPLATE_MODULE_COC_JSON,
  TUTORIAL_MODULE_PACK,
  buildSessionRecap,
  createEnemyFromTemplate,
  parseImportedBestiaryPack,
  parseImportedCharacterTemplate,
  replayState,
  validateModulePack,
  verifyRulesetContract
} from '../src/index.js';
import type { GameEvent, Seat } from '../src/index.js';

describe('Package C gameplay core: bestiary enemies & deterministic session recap', () => {
  it('spawns valid CoC & D&D enemies and deducts enemy HP deterministically in combat', () => {
    expect(COC_BESTIARY.length).toBeGreaterThanOrEqual(4);
    expect(DND_BESTIARY.length).toBeGreaterThanOrEqual(4);

    const goblin = createEnemyFromTemplate('dnd_goblin_scout', '1')!;
    expect(InvestigatorStateSchema.parse(goblin).isEnemy).toBe(true);
    expect(goblin.ac).toBe(13);

    const hero = InvestigatorStateSchema.parse({
      id: 'hero_1',
      name: '罗兰',
      occupation: '圣武士',
      hp: 12,
      maxHp: 12,
      san: 0,
      maxSan: 0,
      mp: 0,
      maxMp: 0,
      luck: 1,
      ac: 16,
      level: 1,
      skills: { 近战攻击: 5 }
    });

    const base = Dnd5eSubsetRuleset.createInitialState({
      investigators: { [hero.id]: hero, [goblin.id]: goblin }
    });
    const seat: Seat = {
      id: 'seat_p1',
      campaignId: 'c1',
      name: '罗兰',
      role: 'player',
      controllerType: 'human',
      actorId: hero.id
    };

    const cmd = {
      commandId: 'cmd_hit_goblin',
      campaignId: 'c1',
      branchId: 'b1',
      expectedRevisionId: 'r0',
      seatId: seat.id,
      actionType: 'RESOLVE_DND_ATTACK' as const,
      payload: {
        actorId: hero.id,
        targetActorId: goblin.id,
        attackName: '长剑',
        attackBonus: 5,
        damageNotation: '1d8+3'
      }
    };
    expect(Dnd5eSubsetRuleset.validate(base, cmd, seat).ok).toBe(true);
    const drafts = Dnd5eSubsetRuleset.adjudicate(
      base,
      cmd,
      new FixedDiceSource({ notationTotals: [15, 7] })
    );
    const next = replayState(
      Dnd5eSubsetRuleset,
      base,
      drafts.map((d) => ({ eventType: d.eventType, payload: d.payload }))
    );
    expect(next.investigators[goblin.id].hp).toBe(0);

    // CoC enemy spawn & combat check
    const cultist = createEnemyFromTemplate('coc_cultist', '1')!;
    const inv = InvestigatorStateSchema.parse({
      id: 'inv_1',
      name: '沈岚',
      occupation: '记者',
      hp: 10,
      maxHp: 10,
      san: 60,
      maxSan: 60,
      mp: 12,
      maxMp: 12,
      luck: 55,
      skills: { 格斗: 60, 闪避: 40 }
    });
    const cocBase = Coc7eSubsetRuleset.createInitialState({
      investigators: { [inv.id]: inv, [cultist.id]: cultist }
    });
    const cocSeat: Seat = { ...seat, actorId: inv.id };
    const cocCmd = {
      commandId: 'cmd_coc_hit',
      campaignId: 'c1',
      branchId: 'b1',
      expectedRevisionId: 'r0',
      seatId: cocSeat.id,
      actionType: 'RESOLVE_COC_COMBAT' as const,
      payload: {
        actorId: inv.id,
        targetActorId: cultist.id,
        attackSkill: '格斗',
        defenseMode: 'dodge',
        damageNotation: '1d6'
      }
    };
    const cocDrafts = Coc7eSubsetRuleset.adjudicate(
      cocBase,
      cocCmd,
      new FixedDiceSource({ d100Results: [10, 85], notationTotals: [5] })
    );
    const cocNext = replayState(
      Coc7eSubsetRuleset,
      cocBase,
      cocDrafts.map((d) => ({ eventType: d.eventType, payload: d.payload }))
    );
    expect(cocNext.investigators[cultist.id].hp).toBe(cultist.maxHp - 5);
  });

  it('computes deterministic session awards and highlights while ignoring gm_only events', () => {
    const invA = InvestigatorStateSchema.parse({
      id: 'inv_a',
      name: '沈岚',
      occupation: '记者',
      hp: 10,
      maxHp: 10,
      san: 55,
      maxSan: 60,
      mp: 12,
      maxMp: 12,
      luck: 50,
      skills: { 侦查: 70 }
    });
    const invB = InvestigatorStateSchema.parse({
      id: 'inv_b',
      name: '周衡',
      occupation: '医生',
      hp: 11,
      maxHp: 11,
      san: 65,
      maxSan: 65,
      mp: 12,
      maxMp: 12,
      luck: 55,
      skills: { 急救: 75 }
    });
    const state = Coc7eSubsetRuleset.createInitialState({
      round: 5,
      investigators: { inv_a: invA, inv_b: invB },
      discoveredClues: [{ id: 'c1', title: '站台时刻表', summary: '指向第七节车厢' }]
    });
    const makeEv = (
      id: string,
      eventType: string,
      payload: Record<string, unknown>,
      visibility: 'public' | 'gm_only' = 'public'
    ): GameEvent => ({
      id,
      campaignId: 'camp_1',
      revisionId: 'rev_1',
      seqInRev: 0,
      visibility,
      eventType,
      payload,
      createdAt: '2026-01-01T00:00:00Z'
    });

    const events: GameEvent[] = [
      makeEv('e1', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', skillName: '侦查', roll: 1, requiredThreshold: 70, tier: 'critical', success: true }),
      makeEv('e2', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_b', actorName: '周衡', skillName: '聆听', roll: 99, requiredThreshold: 40, tier: 'fumble', success: false }),
      makeEv('e3', 'HEALING_APPLIED', { actorId: 'inv_b', actorName: '周衡', targetName: '沈岚', amount: 3, stabilized: true }),
      makeEv('e4', 'SAN_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', reason: '车厢黑影', sanLoss: 5, temporaryInsanityTriggered: true, madnessSymptom: '短暂失声' }),
      makeEv('e5', 'LUCK_BURNED', { actorId: 'inv_a', actorName: '沈岚', skillName: '潜行', amount: 6 }),
      makeEv('e6', 'CLUE_REVEALED', { clueId: 'c1', title: '站台时刻表', summary: '指向第七节车厢' }),
      makeEv('e_secret', 'GM_SECRET_RECORDED', { title: 'SECRET_LEAK', content: 'DO_NOT_SHOW' }, 'gm_only')
    ];

    const recap = buildSessionRecap(events, state);
    expect(recap.totals.checks).toBe(2);
    expect(recap.totals.criticals).toBe(1);
    expect(recap.totals.fumbles).toBe(1);
    expect(recap.totals.healingDone).toBe(3);
    expect(recap.totals.sanLost).toBe(5);
    expect(recap.totals.luckBurned).toBe(6);
    expect(recap.awards.some((a) => a.title === '天选之子' && a.actorName === '沈岚')).toBe(true);
    expect(recap.awards.some((a) => a.title === '厄运磁铁' && a.actorName === '周衡')).toBe(true);
    expect(recap.awards.some((a) => a.title === '最佳搭档' && a.actorName === '周衡')).toBe(true);
    expect(new Set(recap.awards.map((a) => a.title)).size).toBe(recap.awards.length);
    expect(JSON.stringify(recap)).not.toContain('SECRET_LEAK');
    expect(JSON.stringify(recap)).not.toContain('DO_NOT_SHOW');
  });

  it('validates tutorial quest module, deterministic destiny deck, party momentum, and template importers', () => {
    // 1. Tutorial quest module & starter JSON module pass strict schema + DAG validation
    expect(ModulePackSchema.parse(TUTORIAL_MODULE_PACK).id).toBe('mod_tutorial_watch');
    expect(validateModulePack(TUTORIAL_MODULE_PACK).valid).toBe(true);
    expect(ModulePackSchema.parse(TEMPLATE_MODULE_COC_JSON).rulesetPackId).toBe('coc7e-subset');
    expect(validateModulePack(TEMPLATE_MODULE_COC_JSON).valid).toBe(true);
    expect(PLAY_STYLE_LIST.map((m) => m.id)).toEqual(['story', 'classic', 'roguelike', 'oneshot']);

    // 2. Deterministic critical momentum gain -> SPEND_MOMENTUM -> DRAW_DESTINY (CoC & D&D)
    const inv = InvestigatorStateSchema.parse({
      id: 'inv_mom',
      name: '林晓',
      occupation: '实习侦探',
      hp: 10,
      maxHp: 12,
      san: 65,
      maxSan: 65,
      mp: 12,
      maxMp: 12,
      luck: 60,
      skills: { 侦查: 80, 格斗: 75 }
    });
    const base = Coc7eSubsetRuleset.createInitialState({ investigators: { [inv.id]: inv } });
    const playerSeat: Seat = {
      id: 'seat_p',
      campaignId: 'c1',
      name: '林晓',
      role: 'player',
      controllerType: 'human',
      actorId: inv.id
    };
    const gmSeat: Seat = {
      id: 'seat_gm',
      campaignId: 'c1',
      name: 'KP',
      role: 'gm',
      controllerType: 'human'
    };

    // Critical skill check increments momentum from 0 -> 1
    const critDrafts = Coc7eSubsetRuleset.adjudicate(
      base,
      {
        commandId: 'cmd_crit',
        campaignId: 'c1',
        branchId: 'b1',
        expectedRevisionId: 'r0',
        seatId: playerSeat.id,
        actionType: 'ATTEMPT_CHECK',
        payload: { actorId: inv.id, skillName: '侦查', difficulty: 'regular' }
      },
      new FixedDiceSource({ d100Results: [1] })
    );
    const afterCrit = replayState(Coc7eSubsetRuleset, base, critDrafts);
    expect(afterCrit.momentum).toBe(1);

    // Player seat can spend momentum (1 -> 0), cannot draw destiny (GM-only)
    expect(
      Coc7eSubsetRuleset.validate(
        afterCrit,
        {
          commandId: 'cmd_destiny_denied',
          campaignId: 'c1',
          branchId: 'b1',
          expectedRevisionId: 'r1',
          seatId: playerSeat.id,
          actionType: 'DRAW_DESTINY',
          payload: {}
        },
        playerSeat
      ).ok
    ).toBe(false);

    const spendDrafts = Coc7eSubsetRuleset.adjudicate(
      afterCrit,
      {
        commandId: 'cmd_spend',
        campaignId: 'c1',
        branchId: 'b1',
        expectedRevisionId: 'r1',
        seatId: playerSeat.id,
        actionType: 'SPEND_MOMENTUM',
        payload: { actorId: inv.id, purpose: '强化关键侦查' }
      },
      new FixedDiceSource({})
    );
    const afterSpend = replayState(Coc7eSubsetRuleset, afterCrit, spendDrafts);
    expect(afterSpend.momentum).toBe(0);

    // Deterministic destiny draw by GM seat produces identical card for same DiceSource
    const drawCmd = {
      commandId: 'cmd_draw',
      campaignId: 'c1',
      branchId: 'b1',
      expectedRevisionId: 'r2',
      seatId: gmSeat.id,
      actionType: 'DRAW_DESTINY' as const,
      payload: { actorId: inv.id }
    };
    expect(Coc7eSubsetRuleset.validate(afterSpend, drawCmd, gmSeat).ok).toBe(true);
    const drawA = Coc7eSubsetRuleset.adjudicate(afterSpend, drawCmd, new FixedDiceSource({ notationTotals: [1] }));
    const drawB = Coc7eSubsetRuleset.adjudicate(afterSpend, drawCmd, new FixedDiceSource({ notationTotals: [1] }));
    expect(drawA).toEqual(drawB);
    expect(drawA[0].eventType).toBe('DESTINY_CARD_DRAWN');

    // Ruleset SDK contracts remain 100% green
    expect(verifyRulesetContract(Coc7eSubsetRuleset).valid).toBe(true);
    expect(verifyRulesetContract(Dnd5eSubsetRuleset).valid).toBe(true);

    // 3. Template parsers: native bestiary, GitHub 5e/DiceCombats stat block, and character JSON
    const nativeParsed = parseImportedBestiaryPack(TEMPLATE_BESTIARY_PACK_JSON, 'coc7e-subset');
    expect(nativeParsed.errors).toEqual([]);
    expect(nativeParsed.templates).toHaveLength(2);

    const github5eParsed = parseImportedBestiaryPack(
      {
        name: 'Shadow Wolf',
        armorClass: 14,
        hitPoints: { average: 18 },
        actions: [{ name: 'Bite', description: '+5 to hit, 2d4+3 piercing damage' }]
      },
      'dnd5e-subset'
    );
    expect(github5eParsed.templates).toHaveLength(1);
    expect(github5eParsed.templates[0].rulesetPackId).toBe('dnd5e-subset');
    expect(github5eParsed.templates[0].hp).toBe(18);
    expect(github5eParsed.templates[0].ac).toBe(14);
    expect(github5eParsed.templates[0].defaultAttack.damage).toBe('2d4+3');

    const charParsed = parseImportedCharacterTemplate(TEMPLATE_CHARACTER_JSON, 'coc7e-subset');
    expect(charParsed.character?.name).toBe(TEMPLATE_CHARACTER_JSON.name);
    expect(charParsed.character?.skills['侦查']).toBeGreaterThan(0);
  });
});
