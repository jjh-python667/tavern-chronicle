import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  TUTORIAL_MODULE_PACK,
  auditModuleReachability,
  buildSessionRecap,
  projectWorldStateForAudience,
  validateModulePack,
  type Command,
  type GameEvent,
  type Seat,
  type WorldState
} from '../src/index.js';

const player: Seat = { id: 'seat_p', campaignId: 'c1', name: '玩家', role: 'player', controllerType: 'human', actorId: 'inv_a' };

function person(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id, name, occupation: '调查员', hp: 8, maxHp: 12, san: 40, maxSan: 60, mp: 10, maxMp: 12, luck: 50,
    skills: { 侦查: 70, 心理学: 60, 话术: 55 }, inventory: [] as string[], conditions: [] as string[], ...extra
  };
}

function command(actionType: Command['actionType'], payload: Record<string, unknown>, seat = player): Command {
  return { commandId: 'c', campaignId: 'c1', branchId: 'b', expectedRevisionId: 'r', seatId: seat.id, actionType, payload };
}

function play(state: WorldState, actionType: Command['actionType'], payload: Record<string, unknown>, rng = new FixedDiceSource({ notationTotals: [2], d100Results: [1] }), seat = player) {
  const cmd = command(actionType, payload, seat);
  const verdict = Coc7eSubsetRuleset.validate(state, cmd, seat);
  expect(verdict.ok, verdict.ok ? '' : verdict.error).toBe(true);
  return Coc7eSubsetRuleset.adjudicate(state, cmd, rng).reduce((next, draft) => Coc7eSubsetRuleset.reduce(next, draft), state);
}

describe('v1.5 polish', () => {
  it('issues one medal per title and ignores gm-only lines', () => {
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: person('inv_a', '沈岚'), inv_b: person('inv_b', '周衡') }
    });
    const events: GameEvent[] = [
      ev('c1', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', skillName: '侦查', tier: 'critical', success: true }),
      ev('c2', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_b', actorName: '周衡', skillName: '聆听', tier: 'fumble', success: false }),
      ev('c3', 'LUCK_BURNED', { actorId: 'inv_a', actorName: '沈岚', amount: 4, skillName: '潜行' }),
      ev('c4', 'DEDUCTION_SOLVED', { actorId: 'inv_a', actorName: '沈岚', title: '对上了' }),
      ev('c5', 'COC_COMBAT_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', winner: 'attacker', damage: 6 }),
      ev('c6', 'ITEM_USED', { actorId: 'inv_b', actorName: '周衡', allyAid: true, effect: 'heal_hp', amount: 2 }),
      ev('c7', 'SAN_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', sanLoss: 3 }),
      ev('secret', 'GM_SECRET_RECORDED', { title: 'SECRET_LEAK', content: 'DO_NOT_PRINT' }, 'gm_only')
    ];
    const recap = buildSessionRecap(events, state);
    const titles = recap.awards.map((award) => award.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles).toEqual(expect.arrayContaining(['天选之子', '厄运磁铁', '逆天改命', '名侦探', '战场先锋', '最佳搭档', '直面深渊']));
    expect(titles).not.toContain('全场骰神');
    expect(JSON.stringify(recap)).not.toContain('SECRET_LEAK');
  });

  it('refuses wasted or hostile healing, and clears darkness with a light', () => {
    const enemy = person('enemy', '教徒', { isEnemy: true, hp: 4 });
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_a: person('inv_a', '沈岚', { gear: [{ id: 'bandage', name: '急救绷带', kind: 'consumable', uses: 2, maxUses: 2, effect: { type: 'heal_hp', notation: '1d3' } }, { id: 'lamp', name: '强光手电', kind: 'tool', uses: 2, maxUses: 2, effect: { type: 'clear_darkness' } }] }),
        enemy
      },
      sceneDarkness: true
    });
    expect(Coc7eSubsetRuleset.validate(base, command('USE_ITEM', { actorId: 'inv_a', itemId: 'bandage', targetActorId: 'enemy' }), player).ok).toBe(false);
    const full = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: person('inv_a', '沈岚', { hp: 12, gear: [{ id: 'bandage', name: '急救绷带', kind: 'consumable', uses: 1, maxUses: 1, effect: { type: 'heal_hp', amount: 2 } }] }) }
    });
    const wasted = Coc7eSubsetRuleset.validate(full, command('USE_ITEM', { actorId: 'inv_a', itemId: 'bandage' }), player);
    expect(wasted.ok).toBe(false);
    const lit = play(base, 'USE_ITEM', { actorId: 'inv_a', itemId: 'lamp' });
    expect(lit.sceneDarkness).toBe(false);
    expect(lit.illuminated).toBe(true);
    const darkCheck = Coc7eSubsetRuleset.adjudicate(base, command('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }), new FixedDiceSource({ d100Results: [40] }));
    expect(darkCheck[0].payload.darknessPenalty).toBe(true);
    expect(Number(darkCheck[0].payload.penaltyDice)).toBeGreaterThan(0);
    const primed = play(base, 'USE_ITEM', { actorId: 'inv_a', itemId: 'bandage', targetActorId: 'inv_a' });
    expect(primed.investigators.inv_a.hp).toBeGreaterThan(8);
    const smoked = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: person('inv_a', '沈岚', { gear: [{ id: 'smoke', name: '烟雾弹', kind: 'consumable', uses: 1, maxUses: 1, effect: { type: 'grant_bonus_die' } }] }) }
    });
    const ready = play(smoked, 'USE_ITEM', { actorId: 'inv_a', itemId: 'smoke' });
    expect(ready.investigators.inv_a.pendingBonusDie).toBe(true);
    const spent = play(ready, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }, new FixedDiceSource({ d100Results: [40] }));
    expect(spent.investigators.inv_a.pendingBonusDie).toBe(false);
  });

  it('rewards a favored approach, moves attitude, and only then shares the secret', () => {
    const npc = { id: 'npc_su', name: '苏晴', attitude: 'wary' as const, publicSummary: '话少', favoredSkills: ['心理学'], secretHint: 'HINT_LOCKED', memories: [] as string[] };
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: person('inv_a', '沈岚') },
      npcTracks: [npc]
    });
    expect(JSON.stringify(projectWorldStateForAudience(state, 'player', player.id))).not.toContain('HINT_LOCKED');
    const first = play(state, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su' }, new FixedDiceSource({ d100Results: [30] }));
    expect(first.npcTracks?.[0].attitude).toBe('wary');
    expect(first.npcTracks?.[0].successStreak).toBe(1);
    expect(JSON.stringify(projectWorldStateForAudience(first, 'player', player.id))).not.toContain('HINT_LOCKED');
    const second = play(first, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su' }, new FixedDiceSource({ d100Results: [20] }));
    expect(second.npcTracks?.[0].attitude).toBe('neutral');
    const third = play(second, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su' }, new FixedDiceSource({ d100Results: [15] }));
    const fourth = play(third, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su' }, new FixedDiceSource({ d100Results: [10] }));
    expect(fourth.npcTracks?.[0].attitude).toBe('friendly');
    expect(JSON.stringify(projectWorldStateForAudience(fourth, 'player', player.id))).toContain('HINT_LOCKED');
    expect(fourth.npcTracks?.[0].memories?.some((line) => line.includes('心理学'))).toBe(true);
    const favored = Coc7eSubsetRuleset.adjudicate(state, command('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su' }), new FixedDiceSource({ d100Results: [40] }));
    expect(favored[0].payload.favoredBonus).toBe(true);
    expect(Number(favored[0].payload.bonusDice)).toBeGreaterThan(0);
    const spoken = Coc7eSubsetRuleset.adjudicate(state, command('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', reason: '向苏晴问一句' }), new FixedDiceSource({ d100Results: [40] }));
    expect(spoken[0].payload.npcId).toBe('npc_su');
    expect(spoken[0].payload.favoredBonus).toBe(true);
    const fumble = play(fourth, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '话术', npcId: 'npc_su' }, new FixedDiceSource({ d100Results: [100] }));
    expect(fumble.npcTracks?.[0].attitude).toBe('neutral');
  });

  it('keeps deduction hints public and the answer hidden, and bonds once at the resonance line', () => {
    const secret = '答案只在成立之后出现';
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: person('inv_a', '沈岚'), inv_b: person('inv_b', '周衡') },
      discoveredClues: [
        { id: 'a', title: '甲', summary: '甲的公开面' },
        { id: 'b', title: '乙', summary: '乙的公开面' },
        { id: 'c', title: '丙', summary: '丙的公开面' }
      ],
      deductions: [{ id: 'ded', title: '甲和乙是不是一件事', hint: '先看时间和门锁', requiredClueIds: ['a', 'b'], summary: secret, momentumReward: 1, bondReward: 1 }],
      partyBond: 2,
      momentum: 0
    });
    const projected = projectWorldStateForAudience(state, 'player', player.id);
    expect(JSON.stringify(projected)).toContain('先看时间和门锁');
    expect(JSON.stringify(projected)).not.toContain(secret);
    const missedCmd = command('SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['a', 'c'] });
    const missed = Coc7eSubsetRuleset.adjudicate(state, missedCmd, new FixedDiceSource({ d100Results: [50] }));
    expect(String(missed[0].payload.note)).toContain('其中一条线索似乎很关键');
    const solved = play(state, 'SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['b', 'a'] });
    expect(solved.partyBond).toBe(0);
    expect(solved.momentum).toBe(2);
    const packs = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];
    for (const pack of packs) {
      expect(validateModulePack(pack).issues, pack.id).toEqual([]);
      expect(auditModuleReachability(pack).deadlockFree, pack.id).toBe(true);
      expect((pack.deductions ?? []).length).toBeGreaterThanOrEqual(2);
      expect((pack.deductions ?? []).every((row) => row.hint && !row.hint.includes(row.summary.slice(0, 8)))).toBe(true);
    }
  });

  it('raises omen pressure until a destiny card fires', () => {
    let state = Coc7eSubsetRuleset.createInitialState({ investigators: { inv_a: person('inv_a', '沈岚') } });
    state = play(state, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }, new FixedDiceSource({ d100Results: [96] }));
    expect(state.omenTension ?? 0).toBe(0);
    state = play(state, 'ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }, new FixedDiceSource({ d100Results: [96] }));
    expect(state.omenTension).toBe(1);
    state = play(state, 'SAN_CHECK', { actorId: 'inv_a', successLoss: '0', failureLoss: '1', reason: '走廊尽头的影子' }, new FixedDiceSource({ d100Results: [99] }));
    expect(state.omenTension).toBe(2);
    const gm: Seat = { id: 'seat_gm', campaignId: 'c1', name: '主持人', role: 'gm', controllerType: 'human' };
    state = play(state, 'CHANGE_SCENE', { location: '更深的走廊', time: state.scene.time, tension: '紧' }, new FixedDiceSource({ notationTotals: [1] }), gm);
    state = play(state, 'CHANGE_SCENE', { location: '再深一层', time: state.scene.time, tension: '紧' }, new FixedDiceSource({ notationTotals: [1] }), gm);
    state = play(state, 'CHANGE_SCENE', { location: '尽头', time: state.scene.time, tension: '紧' }, new FixedDiceSource({ notationTotals: [1] }), gm);
    state = play(state, 'CHANGE_SCENE', { location: '更尽头', time: state.scene.time, tension: '紧' }, new FixedDiceSource({ notationTotals: [1, 1] }), gm);
    expect((state.recentDestinyIds ?? []).length > 0 || state.openDestiny).toBeTruthy();
    expect(state.omenTension).toBe(0);
    const dnd = Dnd5eSubsetRuleset.createInitialState({
      investigators: { hero: { ...person('hero', '艾拉'), ac: 14, level: 1, skills: { 察觉: 3 } } },
      sceneDarkness: true
    });
    const seat: Seat = { ...player, actorId: 'hero' };
    const check = Dnd5eSubsetRuleset.adjudicate(dnd, command('ATTEMPT_CHECK', { actorId: 'hero', skillName: '察觉' }, seat), new FixedDiceSource({ notationTotals: [8, 3] }));
    expect(check[0].payload.darknessPenalty).toBe(true);
    expect((check[0].payload.rolls as number[]).length).toBe(2);
  });
});

function ev(id: string, eventType: string, payload: Record<string, unknown>, visibility: GameEvent['visibility'] = 'public'): GameEvent {
  return { id, campaignId: 'c1', revisionId: 'r', seqInRev: 0, eventType, visibility, payload, createdAt: '2026-01-01T00:00:00Z' };
}
