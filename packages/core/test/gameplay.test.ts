import { describe, expect, it } from 'vitest';
import {
  COC_BESTIARY,
  Coc7eSubsetRuleset,
  DND_BESTIARY,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  InvestigatorStateSchema,
  buildSessionRecap,
  createEnemyFromTemplate,
  replayState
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
    expect(recap.awards.some((a) => a.title === '全场骰神' && a.actorName === '沈岚')).toBe(true);
    expect(recap.awards.some((a) => a.title === '非酋喜剧人' && a.actorName === '周衡')).toBe(true);
    expect(recap.awards.some((a) => a.title === '战地天使' && a.actorName === '周衡')).toBe(true);
    expect(JSON.stringify(recap)).not.toContain('SECRET_LEAK');
    expect(JSON.stringify(recap)).not.toContain('DO_NOT_SHOW');
  });
});
