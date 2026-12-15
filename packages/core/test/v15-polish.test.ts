import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  Dnd5eSubsetRuleset,
  FixedDiceSource,
  TUTORIAL_MODULE_PACK,
  assembleContext,
  auditModuleReachability,
  buildSessionRecap,
  formatAuthoritativeStateLedger,
  projectWorldStateForAudience,
  replayState,
  validateModulePack,
  type Campaign,
  type Command,
  type GameEvent,
  type Revision,
  type Seat,
  type WorldState
} from '../src/index.js';

const gm: Seat = { id: 'seat_gm', campaignId: 'c1', name: 'KP', role: 'gm', controllerType: 'human' };
const player: Seat = { id: 'seat_p', campaignId: 'c1', name: '玩家', role: 'player', controllerType: 'human', actorId: 'inv_a' };

function makeInv(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    name,
    occupation: '调查员',
    hp: 10,
    maxHp: 12,
    san: 55,
    maxSan: 65,
    mp: 10,
    maxMp: 12,
    luck: 60,
    skills: { 侦查: 65, 心理学: 60, 话术: 55, 聆听: 50, 潜行: 45 },
    inventory: ['强光手电', '急救包'],
    gear: [
      { id: `${id}:light`, name: '强光手电', kind: 'tool' as const, uses: 2, maxUses: 2, effect: { type: 'clear_darkness' as const } },
      { id: `${id}:heal`, name: '急救绷带', kind: 'consumable' as const, uses: 1, maxUses: 1, effect: { type: 'heal_hp' as const, notation: '1d3' } },
      { id: `${id}:smoke`, name: '烟雾弹', kind: 'consumable' as const, uses: 2, maxUses: 2, effect: { type: 'grant_bonus_die' as const } }
    ],
    conditions: [],
    ...extra
  };
}

function cmd(actionType: Command['actionType'], payload: Record<string, unknown>, seat = player): Command {
  return {
    commandId: `cmd_${actionType}_${Math.random().toString(36).slice(2, 7)}`,
    campaignId: 'c1',
    branchId: 'b1',
    expectedRevisionId: 'r0',
    seatId: seat.id,
    actionType,
    payload
  };
}

describe('v1.5 grand polish core mechanics', () => {
  it('deduplicates recap medals cleanly across all 7 unified honors', () => {
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: makeInv('inv_a', '陈默'), inv_b: makeInv('inv_b', '顾岚') }
    });
    const ev = (id: string, eventType: string, payload: Record<string, unknown>): GameEvent => ({
      id,
      revisionId: 'r1',
      campaignId: 'c1',
      eventType,
      visibility: 'public',
      visibleSeatId: null,
      payload,
      createdAt: '2026-12-14T00:00:00Z'
    });
    const recap = buildSessionRecap(
      [
        ev('e1', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_a', actorName: '陈默', skillName: '侦查', tier: 'critical', success: true, roll: 1, requiredThreshold: 65 }),
        ev('e2', 'SKILL_CHECK_RESOLVED', { actorId: 'inv_b', actorName: '顾岚', skillName: '聆听', tier: 'fumble', success: false, roll: 100, requiredThreshold: 50 }),
        ev('e3', 'LUCK_BURNED', { actorId: 'inv_a', actorName: '陈默', skillName: '潜行', amount: 4 }),
        ev('e4', 'DEDUCTION_SOLVED', { actorId: 'inv_a', actorName: '陈默', title: '查明夜访者' }),
        ev('e5', 'COC_COMBAT_RESOLVED', { actorId: 'inv_a', actorName: '陈默', winner: 'attacker', damage: 5 }),
        ev('e6', 'ITEM_USED', { actorId: 'inv_b', actorName: '顾岚', allyAid: true, effect: 'heal_hp', amount: 3 }),
        ev('e7', 'SAN_CHECK_RESOLVED', { actorId: 'inv_b', actorName: '顾岚', sanLoss: 4 })
      ],
      state
    );
    const titles = recap.awards.map((a) => a.title);
    expect(titles).toEqual(['天选之子', '厄运磁铁', '逆天改命', '名侦探', '战场先锋', '最佳搭档', '直面深渊']);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('blocks healing enemies and stacking duplicate pendingBonusDie items', () => {
    const state = Coc7eSubsetRuleset.createInitialState({
      investigators: {
        inv_a: makeInv('inv_a', '陈默'),
        enemy_1: makeInv('enemy_1', '狂热教徒', { isEnemy: true, hp: 4 })
      }
    });
    const healEnemy = Coc7eSubsetRuleset.validate(state, cmd('USE_ITEM', { actorId: 'inv_a', itemId: 'inv_a:heal', targetActorId: 'enemy_1' }), player);
    expect(healEnemy.ok).toBe(false);

    const firstSmoke = Coc7eSubsetRuleset.adjudicate(state, cmd('USE_ITEM', { actorId: 'inv_a', itemId: 'inv_a:smoke' }), new FixedDiceSource({}));
    const primed = replayState(Coc7eSubsetRuleset, state, firstSmoke);
    expect(primed.investigators.inv_a.pendingBonusDie).toBe(true);
    const secondSmoke = Coc7eSubsetRuleset.validate(primed, cmd('USE_ITEM', { actorId: 'inv_a', itemId: 'inv_a:smoke' }), player);
    expect(secondSmoke.ok).toBe(false);
  });

  it('imposes darkness penalty from powercut destiny and rewards clearing it with flashlight', () => {
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: makeInv('inv_a', '陈默') },
      momentum: 0
    });
    const cutDrafts = Coc7eSubsetRuleset.adjudicate(base, cmd('DRAW_DESTINY', { actorId: 'inv_a', cardId: 'coc_dest_powercut' }, gm), new FixedDiceSource({}));
    const darkState = replayState(Coc7eSubsetRuleset, base, cutDrafts);
    expect(darkState.sceneDarkness).toBe(true);
    expect(darkState.illuminated).toBe(false);
    expect(formatAuthoritativeStateLedger(darkState, 'player', player.id)).toContain('场景陷入昏暗');

    const sightCheck = Coc7eSubsetRuleset.adjudicate(
      darkState,
      cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查', reason: '在漆黑中寻找门锁' }),
      new FixedDiceSource({ d100Results: [40] })
    );
    expect(sightCheck[0].payload.darknessPenalty).toBe(true);
    expect(Number(sightCheck[0].payload.penaltyDice)).toBeGreaterThan(0);

    const lightDrafts = Coc7eSubsetRuleset.adjudicate(
      darkState,
      cmd('USE_ITEM', { actorId: 'inv_a', itemId: 'inv_a:light' }),
      new FixedDiceSource({})
    );
    expect(lightDrafts[0].payload.clearedDarkness).toBe(true);
    const litState = replayState(Coc7eSubsetRuleset, darkState, lightDrafts);
    expect(litState.sceneDarkness).toBe(false);
    expect(litState.illuminated).toBe(true);
    expect(litState.momentum).toBeGreaterThanOrEqual(1);

    const clearSight = Coc7eSubsetRuleset.adjudicate(
      litState,
      cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查', reason: '手电光下细查' }),
      new FixedDiceSource({ d100Results: [40] })
    );
    expect(clearSight[0].payload.darknessPenalty).toBeUndefined();
  });

  it('closes the NPC social loop: favored bonus, attitude promotion, secretHint unlock, and fumble drop', () => {
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: makeInv('inv_a', '陈默') },
      npcTracks: [
        {
          id: 'npc_su',
          name: '苏晴',
          attitude: 'wary',
          publicSummary: '欲言又止。',
          favoredSkills: ['心理学'],
          secretHint: 'SECRET_TAPE_UNDER_STAIR',
          gmAgenda: 'GM_ONLY_AGENDA',
          memories: []
        }
      ]
    });
    expect(JSON.stringify(projectWorldStateForAudience(base, 'player', player.id))).not.toContain('SECRET_TAPE_UNDER_STAIR');

    // Hard success (roll 25 <= 60/2) with favored skill -> bonus die + instant promotion wary -> neutral
    const step1 = Coc7eSubsetRuleset.adjudicate(
      base,
      cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su', reason: '安抚并察言观色' }),
      new FixedDiceSource({ d100Results: [25] })
    );
    expect(step1[0].payload.npcFavored).toBe(true);
    expect(Number(step1[0].payload.bonusDice)).toBe(1);
    expect(step1[0].payload.npcAttitudeAfter).toBe('neutral');
    const after1 = replayState(Coc7eSubsetRuleset, base, step1);
    expect(after1.npcTracks?.[0].attitude).toBe('neutral');

    // Second hard success -> neutral -> friendly, unlocking secretHint!
    const step2 = Coc7eSubsetRuleset.adjudicate(
      after1,
      cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '心理学', npcId: 'npc_su', reason: '诚恳分享线索' }),
      new FixedDiceSource({ d100Results: [20] })
    );
    expect(step2[0].payload.npcAttitudeAfter).toBe('friendly');
    expect(step2[0].payload.npcSecretUnlocked).toBe(true);
    const after2 = replayState(Coc7eSubsetRuleset, after1, step2);
    expect(after2.npcTracks?.[0].attitude).toBe('friendly');
    const playerView = projectWorldStateForAudience(after2, 'player', player.id);
    expect(JSON.stringify(playerView)).toContain('SECRET_TAPE_UNDER_STAIR');
    expect(JSON.stringify(playerView)).not.toContain('GM_ONLY_AGENDA');

    // Fumble degrades attitude friendly -> neutral
    const step3 = Coc7eSubsetRuleset.adjudicate(
      after2,
      cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '话术', npcId: 'npc_su', reason: '强行逼问' }),
      new FixedDiceSource({ d100Results: [100] })
    );
    expect(step3[0].payload.npcAttitudeAfter).toBe('neutral');
    const after3 = replayState(Coc7eSubsetRuleset, after2, step3);
    expect(after3.npcTracks?.[0].attitude).toBe('neutral');
  });

  it('surfaces non-spoiler deduction hints and partial-match guidance without leaking answers', () => {
    const base = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: makeInv('inv_a', '陈默') },
      discoveredClues: [
        { id: 'c1', title: '值班表', summary: '十点登记' },
        { id: 'c2', title: '录音带', summary: '异常声频' },
        { id: 'c3', title: '雨伞', summary: '无关物件' }
      ],
      deductions: [
        {
          id: 'ded_1',
          title: '谁带走了钥匙',
          requiredClueIds: ['c1', 'c2'],
          hint: '对照登记表和录音带的线索时间。',
          summary: 'SECRET_ANSWER_DO_NOT_LEAK'
        }
      ]
    });
    const projected = projectWorldStateForAudience(base, 'player', player.id);
    expect(projected.deductions?.[0].hint).toBe('对照登记表和录音带的线索时间。');
    expect(projected.deductions?.[0].requiredClueIds).toEqual([]);
    expect(JSON.stringify(projected)).not.toContain('SECRET_ANSWER_DO_NOT_LEAK');

    const missPartial = Coc7eSubsetRuleset.adjudicate(
      base,
      cmd('SUBMIT_DEDUCTION', { actorId: 'inv_a', clueIds: ['c1', 'c3'] }),
      new FixedDiceSource({})
    );
    expect(missPartial[0].eventType).toBe('DEDUCTION_MISSED');
    expect(missPartial[0].payload.partialMatch).toBe(true);
    expect(String(missPartial[0].payload.note)).toContain('正中要害');
  });

  it('tracks consecutive normal failures and SAN loss into omenTension and injects narration pace/tone into context', () => {
    let state: WorldState = Coc7eSubsetRuleset.createInitialState({
      investigators: { inv_a: makeInv('inv_a', '陈默') },
      omenTension: 0
    });
    // First normal failure -> consecutiveFailures = 1, omen still 0
    const f1 = Coc7eSubsetRuleset.adjudicate(state, cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }), new FixedDiceSource({ d100Results: [80] }));
    state = replayState(Coc7eSubsetRuleset, state, f1);
    expect(state.consecutiveFailures).toBe(1);
    expect(state.omenTension ?? 0).toBe(0);

    // Second consecutive normal failure -> omen +1, consecutiveFailures resets to 0
    const f2 = Coc7eSubsetRuleset.adjudicate(state, cmd('ATTEMPT_CHECK', { actorId: 'inv_a', skillName: '侦查' }), new FixedDiceSource({ d100Results: [82] }));
    state = replayState(Coc7eSubsetRuleset, state, f2);
    expect(state.omenTension).toBe(1);
    expect(state.consecutiveFailures).toBe(0);

    // SAN check failure -> omen +1 -> 2
    const san = Coc7eSubsetRuleset.adjudicate(state, cmd('SAN_CHECK', { actorId: 'inv_a', successLoss: '0', failureLoss: '1d4', reason: '低语' }), new FixedDiceSource({ d100Results: [90], notationTotals: [2] }));
    state = replayState(Coc7eSubsetRuleset, state, san);
    expect(state.omenTension).toBe(2);

    // Narration length + tone injection
    const campaign: Campaign = {
      id: 'c1',
      name: '测试团',
      mode: 'ai_gm',
      playStyle: 'classic',
      rulesetPackId: 'coc7e-subset',
      rulesetVersion: '1.0.0',
      characterId: null,
      activeBranchId: 'b1',
      createdAt: '2026-12-14T00:00:00Z'
    };
    const rev: Revision = {
      id: 'r0',
      campaignId: 'c1',
      parentRevisionId: null,
      seqNo: 0,
      createdAt: '2026-12-14T00:00:00Z'
    };
    const ctx = assembleContext({
      campaign,
      projectedState: state,
      revisionChain: [rev],
      allAncestryEvents: [],
      activeNarrationsByRevision: {},
      loreEntries: [],
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 8192,
      maxOutputTokens: 512,
      narrationLength: 'concise',
      narrationTone: 'epic'
    });
    const sys = ctx.messages[0].content;
    expect(sys).toContain('简洁快节奏');
    expect(sys).toContain('热血史诗');
  });

  it('keeps D&D darkness/favored cancellation and all 6 official modules 100% valid with hints', () => {
    const dndState = Dnd5eSubsetRuleset.createInitialState({
      investigators: {
        hero: {
          ...makeInv('hero', '凯伦'),
          ac: 16,
          level: 1,
          skills: { 察觉: 4, 游说: 4 }
        }
      },
      sceneDarkness: true,
      npcTracks: [{ id: 'npc_b', name: '博林', attitude: 'wary', publicSummary: '', favoredSkills: ['游说'] }]
    });
    const dndSeat: Seat = { ...player, actorId: 'hero' };
    const darkCheck = Dnd5eSubsetRuleset.adjudicate(
      dndState,
      cmd('ATTEMPT_CHECK', { actorId: 'hero', skillName: '察觉' }, dndSeat),
      new FixedDiceSource({ notationTotals: [17, 5] })
    );
    expect(darkCheck[0].payload.darknessPenalty).toBe(true);
    expect(darkCheck[0].payload.roll).toBe(5);

    const packs = [TUTORIAL_MODULE_PACK, ...BUILTIN_MODULE_PACKS];
    expect(packs).toHaveLength(11);
    for (const pack of packs) {
      expect(validateModulePack(pack).issues, pack.id).toEqual([]);
      expect(auditModuleReachability(pack).deadlockFree, pack.id).toBe(true);
      for (const ded of pack.deductions ?? []) {
        expect(ded.hint && ded.hint.trim().length > 4, `${pack.id}:${ded.id}`).toBe(true);
      }
    }
  });
});
