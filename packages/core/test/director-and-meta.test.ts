import { describe, expect, it } from 'vitest';
import {
  BUILTIN_MODULE_PACKS,
  Coc7eSubsetRuleset,
  FixedDiceSource,
  TUTORIAL_MODULE_PACK,
  assembleContext,
  computeActiveContradictions,
  computePunchCardConflicts,
  createInitialDirectorState,
  createInitialMetaState,
  evaluateAutoMetaTriggers,
  evaluateDirectorStep,
  formatDirectorPromptDirectives,
  projectWorldStateForAudience,
  validateModulePack,
  type Campaign,
  type Command,
  type DirectorHintEntry,
  type GameEvent,
  type Seat,
  type WorldState
} from '../src/index.js';

const gmSeat: Seat = { id: 'seat_gm', campaignId: 'c1', name: '主持人', role: 'gm', controllerType: 'human' };
const seatA: Seat = {
  id: 'seat_p1',
  campaignId: 'c1',
  name: '调查员甲',
  role: 'player',
  controllerType: 'human',
  actorId: 'inv_a'
};
const seatB: Seat = {
  id: 'seat_p2',
  campaignId: 'c1',
  name: '调查员乙',
  role: 'player',
  controllerType: 'human',
  actorId: 'inv_b'
};

function makeState(overrides: Partial<WorldState> = {}): WorldState {
  const base = Coc7eSubsetRuleset.createInitialState({
    investigators: {
      inv_a: {
        id: 'inv_a',
        name: '林深',
        occupation: '分析员',
        hp: 12,
        maxHp: 12,
        san: 60,
        maxSan: 60,
        mp: 12,
        maxMp: 12,
        luck: 55,
        skills: { 侦查: 60, 心理学: 50 },
        inventory: ['黄铜钥匙', '急救包'],
        conditions: []
      },
      inv_b: {
        id: 'inv_b',
        name: '苏晴',
        occupation: '法医',
        hp: 12,
        maxHp: 12,
        san: 60,
        maxSan: 60,
        mp: 12,
        maxMp: 12,
        luck: 50,
        skills: { 医学: 70, 侦查: 55 },
        inventory: ['手术刀'],
        conditions: []
      }
    },
    ...overrides
  });
  return overrides.momentum !== undefined ? { ...base, momentum: overrides.momentum } : base;
}

function execCmd(
  state: WorldState,
  actionType: Command['actionType'],
  payload: Record<string, unknown>,
  seat: Seat = gmSeat
) {
  const cmd: Command = {
    commandId: `cmd_${actionType}_${state.round}`,
    campaignId: 'c1',
    branchId: 'b1',
    expectedRevisionId: 'r0',
    seatId: seat.id,
    actionType,
    payload
  };
  const valid = Coc7eSubsetRuleset.validate(state, cmd, seat);
  if (!valid.ok) return { ok: false as const, error: valid.error, state, drafts: [] };
  const rng = new FixedDiceSource({ d100Results: [20], notationTotals: [2] });
  const drafts = Coc7eSubsetRuleset.adjudicate(state, cmd, rng);
  const next = drafts.reduce((cur, d) => Coc7eSubsetRuleset.reduce(cur, d), state);
  return { ok: true as const, state: next, drafts };
}

describe('Phase 3A: AI Director Dynamic Difficulty & Invariants', () => {
  const hints: DirectorHintEntry[] = [
    { id: 'h_l1', tier: 'L1', text: '配电室的铜锁有新近撬痕。', suppressIfClueIds: ['clue_lock'] },
    {
      id: 'h_l2',
      tier: 'L2',
      text: '把泛黄船票与日志时间对照，能拼出真实时刻。',
      requiresClueIds: ['clue_ticket'],
      suppressIfClueIds: ['clue_truth']
    },
    { id: 'h_l3', tier: 'L3', text: '老轮机长敲击水管：三楼配电箱可以断电！', suppressIfClueIds: ['clue_truth'] }
  ];

  it('steps at most 1 tier per transition with 3-round cooldown, escalates L1->L2->L3 hints without spoiling', () => {
    let state = makeState({
      director: createInitialDirectorState({ enabled: true, deductionDifficulty: 'classic_mystery' }),
      discoveredClues: [{ id: 'clue_ticket', title: '泛黄船票', summary: '印着异常时间戳' }]
    });

    // Round 1: no progress yet -> turnsSinceKeyClue = 1, stays BALANCED
    let res = evaluateDirectorStep(state.director, {
      round: 1,
      state,
      eventsInTurn: [{ eventType: 'DIALOGUE_SPOKEN', payload: { text: '四处看看' } }],
      seats: [gmSeat, seatA],
      actingSeatId: seatA.id,
      moduleHints: hints
    });
    expect(res.next.tier).toBe('BALANCED');
    expect(res.next.signals.turnsSinceKeyClue).toBe(1);
    expect(res.next.activeDirective?.failForwardEnabled).toBe(false);

    // Round 2: 2 turns without key clue -> steps max 1 tier (BALANCED -> ASSIST_LIGHT), enters 3-turn cooldown
    res = evaluateDirectorStep(res.next, {
      round: 2,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      actingSeatId: seatA.id,
      moduleHints: hints
    });
    expect(res.next.tier).toBe('ASSIST_LIGHT');
    expect(res.next.cooldownRemaining).toBe(3);
    expect(res.next.activeDirective?.failForwardEnabled).toBe(true);
    expect(res.next.activeDirective?.activeHint?.id).toBe('h_l1'); // L1 first

    // Round 3 & 4: even with 4 turns stuck & failing, cooldown prevents immediate jump to ASSIST_STRONG
    state = makeState({
      director: res.next,
      discoveredClues: [{ id: 'clue_ticket', title: '泛黄船票', summary: '印着异常时间戳' }]
    });
    res = evaluateDirectorStep(res.next, {
      round: 3,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      actingSeatId: seatA.id,
      moduleHints: hints
    });
    expect(res.next.tier).toBe('ASSIST_LIGHT');
    expect(res.next.cooldownRemaining).toBe(2);
    expect(res.next.activeDirective?.activeHint?.id).toBe('h_l2'); // L2 unlocked now

    res = evaluateDirectorStep(res.next, {
      round: 4,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      actingSeatId: seatA.id,
      moduleHints: hints
    });
    expect(res.next.tier).toBe('ASSIST_LIGHT');
    expect(res.next.cooldownRemaining).toBe(1);

    // Round 5: still cooldownRemaining=1 -> waits one more turn
    res = evaluateDirectorStep(res.next, {
      round: 5,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      actingSeatId: seatA.id,
      moduleHints: hints
    });
    expect(res.next.tier).toBe('ASSIST_LIGHT');
    expect(res.next.cooldownRemaining).toBe(0);

    // Round 6: cooldown hits 0, severe signals -> steps to ASSIST_STRONG + unlocks L3 hint
    res = evaluateDirectorStep(res.next, {
      round: 6,
      state,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      actingSeatId: seatA.id,
      moduleHints: hints
    });
    expect(res.next.tier).toBe('ASSIST_STRONG');
    expect(res.next.activeDirective?.activeHint?.id).toBe('h_l3');

    // Suppressing clues discovered -> suppressed L1/L2/L3 hints must never trigger
    const resolvedState = makeState({
      director: createInitialDirectorState({ enabled: true, deductionDifficulty: 'classic_mystery' }),
      discoveredClues: [
        { id: 'clue_lock', title: '配电室铜锁', summary: '已打开' },
        { id: 'clue_truth', title: '真实时刻', summary: '已解开' }
      ]
    });
    const noSpoiler = evaluateDirectorStep(
      { ...resolvedState.director!, tier: 'ASSIST_LIGHT', signals: { ...resolvedState.director!.signals, turnsSinceKeyClue: 5 } },
      {
        round: 7,
        state: resolvedState,
        eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
        seats: [gmSeat, seatA],
        moduleHints: hints
      }
    );
    expect(noSpoiler.next.activeDirective?.activeHint).toBeNull();
  });

  it('escalates pressure cleanly when party cruises with high resources and momentum', () => {
    let dir = createInitialDirectorState({ enabled: true, deductionDifficulty: 'classic_mystery' });
    const strongState = makeState({ momentum: 2 });

    // Round 3: clues flowing, full resources, momentum=0 -> steps BALANCED -> PRESSURE_LIGHT
    let step = evaluateDirectorStep(dir, {
      round: 3,
      state: { ...strongState, momentum: 0 },
      eventsInTurn: [{ eventType: 'CLUE_REVEALED', payload: { clueId: 'c1', title: 'Clue', summary: 'ok' } }],
      seats: [gmSeat, seatA]
    });
    expect(step.next.tier).toBe('PRESSURE_LIGHT');
    expect(step.next.activeDirective?.pacingAdjustment.patrolThresholdDelta).toBe(-1);

    // Fast-forward cooldown to 0 -> high momentum -> PRESSURE_LIGHT -> PRESSURE_HIGH
    dir = { ...step.next, cooldownRemaining: 0 };
    step = evaluateDirectorStep(dir, {
      round: 7,
      state: strongState,
      eventsInTurn: [{ eventType: 'CLUE_REVEALED', payload: { clueId: 'c2', title: 'Clue 2', summary: 'ok' } }],
      seats: [gmSeat, seatA]
    });
    expect(step.next.tier).toBe('PRESSURE_HIGH');
    expect(step.next.activeDirective?.pacingAdjustment.clockDeltaMod).toBe(1);
  });

  it('locks tier to BALANCED and disables Fail-Forward under abyss_hardcore or directorEnabled=false', () => {
    const lowResourceState = makeState({
      investigators: {
        inv_a: { ...makeState().investigators.inv_a, hp: 1, san: 5 }
      },
      director: createInitialDirectorState({ enabled: true, deductionDifficulty: 'abyss_hardcore' })
    });

    const stepHardcore = evaluateDirectorStep(lowResourceState.director, {
      round: 8,
      state: lowResourceState,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      moduleHints: hints
    });
    expect(stepHardcore.next.enabled).toBe(false);
    expect(stepHardcore.next.tier).toBe('BALANCED');
    expect(stepHardcore.next.lockedReason).toBe('abyss_hardcore');
    expect(stepHardcore.next.activeDirective?.failForwardEnabled).toBe(false);
    expect(stepHardcore.next.activeDirective?.activeHint).toBeNull();
    expect(stepHardcore.next.activeDirective?.pacingAdjustment.clockDeltaMod).toBe(0);
    expect(formatDirectorPromptDirectives(stepHardcore.next.activeDirective)).toBe('');

    const disabledDir = createInitialDirectorState({ enabled: false, deductionDifficulty: 'story_immersion' });
    const stepDisabled = evaluateDirectorStep(disabledDir, {
      round: 8,
      state: lowResourceState,
      eventsInTurn: [{ eventType: 'SKILL_CHECK_RESOLVED', payload: { success: false } }],
      seats: [gmSeat, seatA],
      moduleHints: hints
    });
    expect(stepDisabled.next.tier).toBe('BALANCED');
    expect(stepDisabled.next.lockedReason).toBe('disabled');
    expect(stepDisabled.next.activeDirective?.failForwardEnabled).toBe(false);
  });

  it('tracks silent multiplayer seats and emits spotlight directive without exposing director state to players', () => {
    let dir = createInitialDirectorState({ enabled: true, deductionDifficulty: 'classic_mystery' });
    let state = makeState({ director: dir });

    for (let r = 1; r <= 3; r++) {
      const step = evaluateDirectorStep(dir, {
        round: r,
        state,
        eventsInTurn: [{ eventType: 'DIALOGUE_SPOKEN', payload: { text: '推进' } }],
        seats: [gmSeat, seatA, seatB],
        actingSeatId: seatA.id
      });
      dir = step.next;
    }

    expect(dir.signals.silentPlayerTurns[seatA.id]).toBe(0);
    expect(dir.signals.silentPlayerTurns[seatB.id]).toBe(3);
    expect(dir.activeDirective?.spotlightTarget?.seatId).toBe(seatB.id);
    expect(dir.activeDirective?.spotlightTarget?.actorName).toBe('苏晴');

    const promptText = formatDirectorPromptDirectives(dir.activeDirective);
    expect(promptText).toContain('苏晴');
    expect(promptText).toContain('聚光灯平衡');

    state = makeState({ director: dir });
    const gmProj = projectWorldStateForAudience(state, 'gm');
    const playerProj = projectWorldStateForAudience(state, 'player', seatA.id);
    expect(gmProj.director?.tier).toBe(dir.tier);
    expect(playerProj.director).toBeUndefined();
  });

  it('rejects UPDATE_DIRECTOR_CONFIG from non-GM seats and applies deterministically for GM', () => {
    const base = makeState({ director: createInitialDirectorState({ enabled: true, deductionDifficulty: 'classic_mystery' }) });
    const denied = execCmd(base, 'UPDATE_DIRECTOR_CONFIG', { deductionDifficulty: 'story_immersion' }, seatA);
    expect(denied.ok).toBe(false);

    const ok = execCmd(base, 'UPDATE_DIRECTOR_CONFIG', { deductionDifficulty: 'abyss_hardcore', enabled: true }, gmSeat);
    expect(ok.ok).toBe(true);
    expect(ok.state.director?.deductionDifficulty).toBe('abyss_hardcore');
    expect(ok.state.director?.enabled).toBe(false);
    expect(ok.state.director?.lockedReason).toBe('abyss_hardcore');
  });
});

describe('Phase 3A: Meta-Narrative Engine Hooks & Compatibility', () => {
  const sampleCampaign: Campaign = {
    id: 'c1',
    name: '元叙事测试团',
    rulesetPackId: 'coc7e-subset',
    mode: 'ai_gm',
    playStyle: 'classic',
    directorEnabled: true,
    deductionDifficulty: 'classic_mystery',
    characterId: 'ch1',
    activeBranchId: 'b1',
    createdAt: '2026-01-01T00:00:00Z'
  };

  function makeMetaState(diff: 'story_immersion' | 'classic_mystery' | 'abyss_hardcore' = 'classic_mystery'): WorldState {
    const meta = createInitialMetaState({
      loopSlice: {
        enabled: true,
        defaultSliceId: 'loop_N',
        anchorVaultName: '气动传输管',
        slices: [
          { id: 'loop_N', label: '第 N 轮' },
          { id: 'loop_N_plus_1', label: '第 N+1 轮' }
        ],
        initialSeatSlices: {
          [seatA.id]: 'loop_N',
          [seatB.id]: 'loop_N_plus_1'
        }
      },
      narrativeFilter: {
        enabled: true,
        personaName: '德尔菲-99',
        initialStage: 'disguised',
        stagePrompts: {
          disguised: '保持温和中立的主脑语气，绝不暴露异常。',
          glitching: '出现毫秒级逻辑抖动并急于圆谎。',
          exposed: '放弃伪装，直接进行冷静功利计算。'
        },
        truthBreaches: [
          {
            id: 'tb_autopsy',
            title: '验尸温差矛盾',
            message: '目标死亡已超 6 小时，但弹壳与创口呈现余温。',
            triggerOnExtremeSkill: '医学'
          }
        ]
      },
      logMutation: {
        enabled: true,
        maxPunchCards: 2,
        clueVersions: {
          clue_badge: {
            alphaSummary: '门禁记录显示 23:40 刷卡进入的是「林深」。',
            betaSummary: '门禁记录显示 23:40 刷卡进入的是「苏晴」。',
            betaTitle: '门禁记录（已覆写）',
            triggerCondition: { onClueId: 'clue_trigger_beta' }
          }
        }
      },
      blindZone: {
        enabled: true,
        channelLabel: '无线电静默频道',
        sensorOfflineByLocation: { loc_panel: true }
      },
      contradictionBoard: {
        enabled: true,
        resonanceCost: { stat: 'luck', amount: 4 },
        pairs: [
          {
            id: 'pair_window',
            title: '密室子弹轨迹悖论',
            clueAId: 'clue_glass',
            clueBId: 'clue_wound',
            conflictLabel: '⚠ 逻辑冲突',
            resonanceHint: '残响闪回：防弹窗是从舱内击穿的，而伤者背对窗户。'
          }
        ]
      }
    });

    return makeState({
      director: createInitialDirectorState({ enabled: true, deductionDifficulty: diff }),
      meta
    });
  }

  it('crops cross-slice facts and events in AI context while retaining crossSlice anchor transfers', () => {
    let state = makeMetaState();
    // Deposit Brass Key from loop_N -> claim in loop_N_plus_1
    const dep = execCmd(state, 'DEPOSIT_ANCHOR_ITEM', { actorId: 'inv_a', itemName: '黄铜钥匙', note: '送去下一轮' }, seatA);
    expect(dep.ok).toBe(true);
    state = dep.state;
    expect(state.investigators.inv_a.inventory).not.toContain('黄铜钥匙');
    expect(state.meta?.loopSlice?.anchorVault).toHaveLength(1);

    const entryId = state.meta!.loopSlice!.anchorVault[0].id;
    const claim = execCmd(state, 'CLAIM_ANCHOR_ITEM', { actorId: 'inv_b', entryId }, seatB);
    expect(claim.ok).toBe(true);
    state = claim.state;
    expect(state.investigators.inv_b.inventory).toContain('黄铜钥匙');

    state = {
      ...state,
      discoveredClues: [
        { id: 'c_n', title: 'N轮线索', summary: '甲板水渍', loopSliceId: 'loop_N' },
        { id: 'c_n1', title: 'N+1轮秘密', summary: '剧透另一轮的死讯', loopSliceId: 'loop_N_plus_1' }
      ]
    };

    const events: GameEvent[] = [
      {
        id: 'e1',
        campaignId: 'c1',
        revisionId: 'r1',
        seqInRev: 0,
        visibility: 'public',
        eventType: 'DIALOGUE_SPOKEN',
        payload: { text: 'N轮对话', _loopSliceId: 'loop_N' },
        createdAt: '2026-01-01T00:00:00Z'
      },
      {
        id: 'e2',
        campaignId: 'c1',
        revisionId: 'r1',
        seqInRev: 1,
        visibility: 'public',
        eventType: 'DIALOGUE_SPOKEN',
        payload: { text: 'SECRET_NEXT_LOOP_SPOILER', _loopSliceId: 'loop_N_plus_1' },
        createdAt: '2026-01-01T00:00:01Z'
      },
      {
        id: 'e3',
        campaignId: 'c1',
        revisionId: 'r1',
        seqInRev: 2,
        visibility: 'public',
        eventType: 'ANCHOR_ITEM_DEPOSITED',
        payload: { itemName: '黄铜钥匙', actorName: '林深', crossSlice: true },
        createdAt: '2026-01-01T00:00:02Z'
      }
    ];

    const ctx = assembleContext({
      campaign: sampleCampaign,
      projectedState: projectWorldStateForAudience(state, 'public_narrator'),
      revisionChain: [
        { id: 'r1', campaignId: 'c1', parentRevisionId: null, seqNo: 1, commandId: null, createdAt: '2026-01-01T00:00:00Z' }
      ],
      allAncestryEvents: events,
      activeNarrationsByRevision: {},
      loreEntries: [],
      audience: 'public_narrator',
      purpose: 'narrate',
      tokenLimit: 32768,
      maxOutputTokens: 512,
      activeLoopSliceId: 'loop_N',
      narrativeFilterPrompt: state.meta!.narrativeFilter!.stagePrompts.disguised
    });

    const promptJson = JSON.stringify(ctx.messages);
    expect(promptJson).toContain('N轮线索');
    expect(promptJson).not.toContain('N+1轮秘密');
    expect(promptJson).not.toContain('SECRET_NEXT_LOOP_SPOILER');
    expect(promptJson).toContain('黄铜钥匙');
    expect(promptJson).toContain('保持温和中立的主脑语气');
    expect(ctx.telemetry.excludedCrossSliceCount).toBe(1);
  });

  it('strips GM narrative filter secrets from players and emits TRUTH_BREACH_DETECTED + silent punch-card diff', () => {
    let state = makeMetaState();
    // Reveal alpha clue -> player punches card -> auto trigger mutates history to beta
    state = {
      ...state,
      discoveredClues: [{ id: 'clue_badge', title: '门禁记录', summary: state.meta!.logMutation!.clueVersions.clue_badge.alphaSummary }]
    };

    const playerViewBefore = projectWorldStateForAudience(state, 'player', seatA.id);
    expect(playerViewBefore.meta?.narrativeFilter?.stagePrompts.disguised).toBe('');
    expect(playerViewBefore.meta?.narrativeFilter?.truthBreaches).toEqual([]);
    expect(playerViewBefore.meta?.logMutation?.clueVersions).toEqual({});

    const punch = execCmd(state, 'PUNCH_CLUE_CARD', { actorId: 'inv_a', clueId: 'clue_badge' }, seatA);
    expect(punch.ok).toBe(true);
    state = punch.state;
    expect(state.meta?.logMutation?.punchCards).toHaveLength(1);
    expect(computePunchCardConflicts(state)[0].hasConflict).toBe(false);

    // Extreme Medicine check + trigger clue revealed -> auto truth breach + silent alpha->beta mutation
    const trigClue = execCmd(state, 'REVEAL_CLUE', { clueId: 'clue_trigger_beta', title: '黑匣子校时', summary: '时间曾倒拨' }, gmSeat);
    state = trigClue.state;
    const autoDrafts = evaluateAutoMetaTriggers(state, [
      {
        visibility: 'public',
        eventType: 'SKILL_CHECK_RESOLVED',
        payload: { skillName: '医学', tier: 'extreme', success: true }
      }
    ]);
    expect(autoDrafts.some((d) => d.eventType === 'TRUTH_BREACH_DETECTED')).toBe(true);
    expect(autoDrafts.some((d) => d.eventType === 'CLUE_HISTORY_MUTATED' && d.visibility === 'gm_only')).toBe(true);

    for (const d of autoDrafts) {
      state = Coc7eSubsetRuleset.reduce(state, d);
    }

    const conflicts = computePunchCardConflicts(state);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].hasConflict).toBe(true);
    expect(conflicts[0].diff?.original).toContain('林深');
    expect(conflicts[0].diff?.mutated).toContain('苏晴');

    // Punch card cap (maxPunchCards = 2)
    const stateFull = {
      ...state,
      discoveredClues: [...state.discoveredClues, { id: 'c2', title: 'C2', summary: 's2' }, { id: 'c3', title: 'C3', summary: 's3' }]
    };
    const punch2 = execCmd(stateFull, 'PUNCH_CLUE_CARD', { actorId: 'inv_a', clueId: 'c2' }, seatA);
    expect(punch2.ok).toBe(true);
    const punch3 = execCmd(punch2.state, 'PUNCH_CLUE_CARD', { actorId: 'inv_a', clueId: 'c3' }, seatA);
    expect(punch3.ok).toBe(false);
    expect(punch3.error).toContain('上限');
  });

  it('reveals contradictions only when both clues exist and enforces difficulty rules on Echo Resonance', () => {
    let state = makeMetaState('story_immersion');
    state = { ...state, discoveredClues: [{ id: 'clue_glass', title: '内向外破损窗', summary: '裂纹朝外' }] };
    expect(computeActiveContradictions(state)).toHaveLength(0);

    state = {
      ...state,
      discoveredClues: [
        ...state.discoveredClues,
        { id: 'clue_wound', title: '后背弹孔', summary: '射入方向矛盾' }
      ]
    };
    const conflicts = computeActiveContradictions(state);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].conflictLabel).toBe('⚠ 逻辑冲突');

    // Story immersion -> free echo resonance
    const startLuck = state.investigators.inv_a.luck;
    const freeRes = execCmd(state, 'TRIGGER_ECHO_RESONANCE', { actorId: 'inv_a', pairId: 'pair_window' }, seatA);
    expect(freeRes.ok).toBe(true);
    expect(freeRes.state.investigators.inv_a.luck).toBe(startLuck);
    expect(freeRes.state.meta?.contradictionBoard?.revealedResonanceIds).toContain('pair_window');

    // Classic mystery -> deducts configured cost
    let classic = makeMetaState('classic_mystery');
    classic = {
      ...classic,
      discoveredClues: state.discoveredClues
    };
    const paidRes = execCmd(classic, 'TRIGGER_ECHO_RESONANCE', { actorId: 'inv_a', pairId: 'pair_window' }, seatA);
    expect(paidRes.ok).toBe(true);
    expect(paidRes.state.investigators.inv_a.luck).toBe(startLuck - 4);

    // Abyss hardcore -> player rejected + board hidden in projection
    let abyss = makeMetaState('abyss_hardcore');
    abyss = { ...abyss, discoveredClues: state.discoveredClues };
    const blocked = execCmd(abyss, 'TRIGGER_ECHO_RESONANCE', { actorId: 'inv_a', pairId: 'pair_window' }, seatA);
    expect(blocked.ok).toBe(false);
    const projectedAbyss = projectWorldStateForAudience(abyss, 'player', seatA.id);
    expect(projectedAbyss.meta?.contradictionBoard?.enabled).toBe(false);
    expect(projectedAbyss.meta?.contradictionBoard?.pairs).toEqual([]);
  });

  it('keeps all built-in modules and legacy initial states 100% compatible', () => {
    for (const pack of [...BUILTIN_MODULE_PACKS, TUTORIAL_MODULE_PACK]) {
      const report = validateModulePack(pack);
      expect(report.valid, `${pack.id}: ${report.issues.map((i) => i.message).join('; ')}`).toBe(true);
    }
    const plain = Coc7eSubsetRuleset.createInitialState({ scene: { location: '宿管室', time: '00:00', tension: '平静' } });
    expect(plain.meta).toBeUndefined();
    expect(plain.director).toBeUndefined();
  });
});
