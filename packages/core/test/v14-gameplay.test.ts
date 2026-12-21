import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  TUTORIAL_MODULE_PACK,
  auditModuleReachability,
  formatAuthoritativeStateLedger,
  projectWorldStateForAudience,
  validateModulePack,
  buildSessionRecap,
  type Command,
  type GameEvent,
  type Seat,
  type WorldState
} from '../src/index.js';

const gm: Seat = { id: 'seat_gm', campaignId: 'c1', name: '主持人', role: 'gm', controllerType: 'human' };
const player: Seat = { id: 'seat_p', campaignId: 'c1', name: '玩家', role: 'player', controllerType: 'human', actorId: 'inv_a' };

function inv(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    name,
    occupation: '调查员',
    hp: 8,
    maxHp: 12,
    san: 40,
    maxSan: 60,
    mp: 10,
    maxMp: 12,
    luck: 50,
    skills: { 侦查: 70, 心理学: 60, 急救: 50 },
    inventory: ['急救包', '旧笔记'],
    conditions: [],
    ...extra
  };
}

function run(state: WorldState, actionType: Command['actionType'], payload: Record<string, unknown>, seat = player, rng = new FixedDiceSource({ notationTotals: [2], d100Results: [20] })) {
  const command: Command = {
    commandId: 'cmd',
    campaignId: 'c1',
    branchId: 'b1',
    expectedRevisionId: 'r0',
    seatId: seat.id,
    actionType,
    payload
  };
  const verdict = Coc7eSubsetRuleset.validate(state, command, seat);
  return { verdict, command, rng };
}

function apply(state: WorldState, actionType: Command['actionType'], payload: Record<string, unknown>, seat = player, rng = new FixedDiceSource({ notationTotals: [2], d100Results: [20] })) {
  const { verdict, command } = run(state, actionType, payload, seat, rng);
  expect(verdict.ok, verdict.ok ? '' : verdict.error).toBe(true);
  const drafts = Coc7eSubsetRuleset.adjudicate(state, command, rng);
  return drafts.reduce((next, draft) => Coc7eSubsetRuleset.reduce(next, draft), state);
}

describe('v1.4 usable items, deductions, npc fog and recap medals', () => {
  it('spends an item once, refuses an empty one, heals an ally, and keeps string inventories usable', () => {
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_a: inv('inv_a', '沈岚', {
          gear: [{ id: 'bandage', name: '急救绷带', kind: 'consumable', uses: 1, maxUses: 1, effect: { type: 'heal_hp', notation: '1d3' } }]
        }),
        inv_b: inv('inv_b', '周衡', { hp: 6 })
      },
      partyBond: 0,
      momentum: 0
    });
    const healed = apply(base, 'USE_ITEM', { actorId: 'inv_a', itemId: 'bandage', targetActorId: 'inv_b' });
    expect(healed.investigators.inv_b.hp).toBe(8);
    expect(healed.investigators.inv_a.gear?.[0].uses).toBe(0);
    expect(healed.investigators.inv_a.gear?.[0].exhausted).toBe(true);
    expect(healed.partyBond).toBe(1);
    const empty = run(healed, 'USE_ITEM', { actorId: 'inv_a', itemId: 'bandage' });
    expect(empty.verdict.ok).toBe(false);

    const stolen = run(base, 'USE_ITEM', { actorId: 'inv_b', itemId: 'bandage' });
    expect(stolen.verdict.ok).toBe(false);

    const legacy = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: inv('inv_a', '沈岚') }
    });
    const used = apply(legacy, 'USE_ITEM', { actorId: 'inv_a', itemName: '急救包' });
    expect(used.investigators.inv_a.hp).toBe(10);
    expect(used.investigators.inv_a.gear?.[0].uses).toBe(1);
    expect(used.investigators.inv_a.inventory).toContain('旧笔记');
  });

  it('applies a bonus die from a tool on the next check and then clears it', () => {
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_a: inv('inv_a', '沈岚', {
          gear: [{ id: 'smoke', name: '烟雾弹', kind: 'consumable', uses: 1, maxUses: 1, effect: { type: 'grant_bonus_die' } }]
        })
      }
    });
    const primed = apply(base, 'USE_ITEM', { actorId: 'inv_a', itemId: 'smoke' });
    expect(primed.investigators.inv_a.pendingBonusDie).toBe(true);
    const command: Command = {
      commandId: 'cmd2',
      campaignId: 'c1',
      branchId: 'b1',
      expectedRevisionId: 'r1',
      seatId: player.id,
      actionType: 'ATTEMPT_CHECK',
      payload: { actorId: 'inv_a', skillName: '侦查', reason: '借着烟雾看清锁孔' }
    };
    const drafts = Coc7eSubsetRuleset.adjudicate(primed, command, new FixedDiceSource({ d100Results: [20] }));
    expect(drafts[0].payload.consumedBonusDie).toBe(true);
    expect(Number(drafts[0].payload.bonusDice)).toBeGreaterThan(0);
    const after = Coc7eSubsetRuleset.reduce(primed, drafts[0]);
    expect(after.investigators.inv_a.pendingBonusDie).toBe(false);

    const dnd = Dnd5eSubsetRuleset.createInitialState({
      investigators: {
        hero: {
          ...inv('hero', '艾拉'),
          ac: 14,
          level: 1,
          skills: { 察觉: 4 },
          gear: [{ id: 'smoke', name: '烟雾弹', kind: 'consumable', uses: 1, maxUses: 1, effect: { type: 'grant_bonus_die' } }]
        }
      }
    });
    const dndSeat: Seat = { ...player, actorId: 'hero' };
    const primedDnd = Dnd5eSubsetRuleset.reduce(
      dnd,
      Dnd5eSubsetRuleset.adjudicate(dnd, {
        commandId: 'd1', campaignId: 'c1', branchId: 'b1', expectedRevisionId: 'r0', seatId: dndSeat.id,
        actionType: 'USE_ITEM', payload: { actorId: 'hero', itemId: 'smoke' }
      }, new FixedDiceSource({ notationTotals: [1] }))[0]
    );
    const check = Dnd5eSubsetRuleset.adjudicate(primedDnd, {
      commandId: 'd2', campaignId: 'c1', branchId: 'b1', expectedRevisionId: 'r1', seatId: dndSeat.id,
      actionType: 'ATTEMPT_CHECK', payload: { actorId: 'hero', skillName: '察觉' }
    }, new FixedDiceSource({ notationTotals: [18, 4] }));
    expect(check[0].payload.consumedBonusDie).toBe(true);
    expect((check[0].payload.rolls as number[]).length).toBe(2);
  });

  it('matches a deduction set, rejects hidden clues, and does not pay twice or leak the answer', () => {
    const secret = '周屿十点拿走了备用钥匙';
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: inv('inv_a', '沈岚') },
      discoveredClues: [
        { id: 'clue_a', title: '登记簿', summary: '有人拿走过钥匙' },
        { id: 'clue_b', title: '封条', summary: '警告还在' },
        { id: 'clue_c', title: '窗台', summary: '只有雨痕' }
      ],
      deductions: [{
        id: 'ded_key',
        title: '这两份记录是不是同一晚留下的',
        requiredClueIds: ['clue_b', 'clue_a'],
        summary: secret,
        unlockClueId: 'clue_hidden',
        unlockClueTitle: '逆频',
        unlockClueSummary: '还有一段可以抵消的频率',
        momentumReward: 1,
        bondReward: 1
      }],
      momentum: 0,
      partyBond: 0
    });
    const hidden = run(base, 'SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['clue_a', 'clue_secret'] });
    expect(hidden.verdict.ok).toBe(false);
    const solved = apply(base, 'SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['clue_a', 'clue_b'], guess: '是同一个人' });
    expect(solved.solvedDeductionIds).toEqual(['ded_key']);
    expect(solved.momentum).toBe(1);
    expect(solved.partyBond).toBe(1);
    expect(solved.discoveredClues.some((clue) => clue.id === 'clue_hidden')).toBe(true);
    const again = run(solved, 'SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['clue_a', 'clue_b'] });
    expect(again.verdict.ok).toBe(false);

    const missed = apply(base, 'SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['clue_a', 'clue_c'] });
    expect(missed.momentum ?? 0).toBe(0);
    expect(missed.solvedDeductionIds ?? []).toEqual([]);

    const projected = projectWorldStateForAudience(base, 'player', player.id);
    expect(JSON.stringify(projected)).not.toContain(secret);
    expect(JSON.stringify(projected.deductions)).not.toContain('clue_hidden');
    expect(JSON.stringify(projectWorldStateForAudience(base, 'gm'))).toContain(secret);
  });

  it('hides npc secret hints until trust, and still tells the host how they speak', () => {
    const state = Coc7eSubsetRuleset.createInitialState({
      npcTracks: [{
        id: 'npc_su',
        name: '苏晴',
        attitude: 'wary',
        publicSummary: '话只说一半。',
        gmAgenda: 'AGENDA_DO_NOT_LEAK',
        personality: '句子停在半截。',
        favoredSkills: ['心理学'],
        memories: [],
        secretHint: 'HINT_DO_NOT_LEAK'
      }]
    });
    const playerView = projectWorldStateForAudience(state, 'player', player.id);
    expect(JSON.stringify(playerView)).not.toContain('HINT_DO_NOT_LEAK');
    expect(JSON.stringify(playerView)).not.toContain('AGENDA_DO_NOT_LEAK');
    expect(JSON.stringify(playerView)).toContain('句子停在半截');
    const ledger = formatAuthoritativeStateLedger(state, 'player', player.id);
    expect(ledger).toContain('心理学');
    expect(ledger).not.toContain('HINT_DO_NOT_LEAK');
    expect(formatAuthoritativeStateLedger(state, 'gm')).toContain('HINT_DO_NOT_LEAK');

    const trusted = structuredClone(state);
    trusted.npcTracks![0].attitude = 'friendly';
    expect(JSON.stringify(projectWorldStateForAudience(trusted, 'player', player.id))).toContain('HINT_DO_NOT_LEAK');
    expect(JSON.stringify(projectWorldStateForAudience(trusted, 'player', player.id))).not.toContain('AGENDA_DO_NOT_LEAK');

    const withActor = Coc7eSubsetRuleset.createInitialState({
      ...state,
      investigators: {
        inv_a: {
          id: 'inv_a', name: '沈岚', occupation: '调查员', hp: 10, maxHp: 10, san: 50, maxSan: 50,
          mp: 10, maxMp: 10, luck: 50, skills: { 心理学: 70 }, inventory: [], conditions: []
        }
      },
      npcTracks: state.npcTracks
    });
    const rememberedCmd = {
      commandId: 'm', campaignId: 'c1', branchId: 'b', expectedRevisionId: 'r', seatId: player.id,
      actionType: 'ATTEMPT_CHECK' as const,
      payload: { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su' }
    };
    const remembered = Coc7eSubsetRuleset.adjudicate(withActor, rememberedCmd, new FixedDiceSource({ d100Results: [20] }))
      .reduce((next, draft) => Coc7eSubsetRuleset.reduce(next, draft), withActor);
    expect(remembered.npcTracks?.[0].memories?.[0]).toContain('心理学');
    expect(remembered.npcTracks?.[0].memories?.[0]).toContain('苏晴');
  });

  it('awards only earned medals and keeps gm-only lines out of the poster source', () => {
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_a: inv('inv_a', '沈岚'),
        inv_b: inv('inv_b', '周衡')
      }
    });
    const events: GameEvent[] = [
      ev('c1', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', skillName: '侦查', tier: 'critical', success: true, roll: 1, requiredThreshold: 70 }),
      ev('c2', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_b', actorName: '周衡', skillName: '聆听', tier: 'fumble', success: false, roll: 100, requiredThreshold: 40 }),
      ev('c3', 'LUCK_BURNED', { actorId: 'inv_a', actorName: '沈岚', skillName: '潜行', amount: 5 }),
      ev('c4', 'DEDUCTION_SOLVED', { actorId: 'inv_a', actorName: '沈岚', title: '两条记录对上了' }),
      ev('c5', 'ITEM_USED', { actorId: 'inv_b', actorName: '周衡', allyAid: true, effect: 'heal_hp', amount: 3 }),
      ev('c6', 'SAN_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '沈岚', sanLoss: 4 }),
      ev('secret', 'GM_SECRET_RECORDED', { title: 'SECRET_LEAK', content: 'DO_NOT_PRINT' }, 'gm_only')
    ];
    const recap = buildSessionRecap(events, state);
    expect(recap.awards.map((award) => award.title)).toEqual(expect.arrayContaining(['天选之子', '厄运磁铁', '逆天改命', '名侦探', '最佳搭档', '直面深渊']));
    expect(recap.awards.find((award) => award.title === '天选之子')?.actorName).toBe('沈岚');
    expect(recap.awards.find((award) => award.title === '厄运磁铁')?.actorName).toBe('周衡');
    expect(recap.highlights.length).toBeGreaterThanOrEqual(3);
    expect(recap.highlights.length).toBeLessThanOrEqual(5);
    expect(JSON.stringify(recap)).not.toContain('SECRET_LEAK');
    expect(JSON.stringify(recap)).not.toContain('DO_NOT_PRINT');
  });

  it('keeps all six official scenarios valid, warning-free, and reachable', () => {
    const packs = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];
    expect(packs).toHaveLength(6);
    for (const pack of packs) {
      expect(validateModulePack(pack).issues, pack.id).toEqual([]);
      const reach = auditModuleReachability(pack);
      expect(reach.deadlockFree, pack.id).toBe(true);
      expect(reach.unreachableClueIds, pack.id).toEqual([]);
      expect((pack.deductions ?? []).length).toBeGreaterThanOrEqual(2);
      expect((pack.presetInvestigators ?? []).every((row) => (row.gear ?? []).length >= 2)).toBe(true);
    }
  });
});

function ev(id: string, eventType: string, payload: Record<string, unknown>, visibility: GameEvent['visibility'] = 'public'): GameEvent {
  return {
    id,
    campaignId: 'c1',
    revisionId: 'r1',
    seqInRev: 0,
    eventType,
    visibility,
    payload,
    createdAt: '2026-01-01T00:00:00Z'
  };
}
