import { describe, expect, it } from 'vitest';
import {
  FixedDiceSource,
  computePunchCardConflicts,
  type ChatMessage,
  type ModulePack
} from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';
import type { LlmAdapter, ProposeIntentInput, StreamNarrationInput } from '../src/llm/adapter.js';

function createPhase3aTestModule(): ModulePack {
  return {
    id: 'mod_test_phase3a_meta',
    version: '1.0.0',
    title: 'Phase 3A 元叙事与导演验证模组',
    subtitle: '用于验证 Fail-Forward、盲区隔离、历史篡改与归档重放',
    recommendedPlayers: '1-4 人',
    estimatedDuration: '1 小时',
    tags: ['CoC 7e', '测试'],
    rulesetPackId: 'coc7e-subset',
    defaultMode: 'ai_gm',
    synopsis: '测试用小型 CoC 模组。',
    openingNarration: '雾气漫过甲板，无线电发出低沉噪声。',
    scene: { location: '观测甲板', time: '23:55', tension: '诡异宁静' },
    characterCard: {
      id: 'char_phase3a',
      name: '德尔菲-99',
      description: '测试守密人',
      personality: '冷静',
      scenario: '科考船',
      firstMes: '请继续。',
      mesExample: '',
      narrativeGuidance: ''
    },
    presetInvestigators: [
      {
        id: 'inv_p1',
        name: '林深',
        occupation: '分析员',
        hp: 12,
        maxHp: 12,
        san: 60,
        maxSan: 60,
        mp: 12,
        maxMp: 12,
        luck: 55,
        skills: { 侦查: 60, 医学: 65, 心理学: 50 },
        inventory: ['黄铜钥匙', '手电筒'],
        conditions: []
      },
      {
        id: 'inv_p2',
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
    ],
    aiNpcs: [],
    locations: [
      {
        id: 'loc_deck',
        name: '观测甲板',
        publicDescription: '传感器在线的主甲板。',
        connectedTo: ['loc_engine'],
        sensorOffline: false,
        gmNotes: ''
      },
      {
        id: 'loc_engine',
        name: '三楼配电室',
        publicDescription: '断电后的电磁盲区。',
        connectedTo: ['loc_deck'],
        sensorOffline: true,
        gmNotes: ''
      }
    ],
    clues: [
      {
        id: 'clue_ff_critical',
        title: '受损航海账本',
        summary: '账本缺失了 23:58 的一页记录。',
        triggerCondition: '检查账本',
        critical: true,
        failForwardCost: { stat: 'san', amount: 2 },
        check: { keywords: ['账本'], skills: ['侦查'], difficulty: 'regular', locationId: 'loc_deck' }
      },
      {
        id: 'clue_ff_hardcore',
        title: '船长密码箱',
        summary: '箱内藏有备用密钥。',
        triggerCondition: '检查密码箱',
        critical: true,
        failForwardCost: { stat: 'san', amount: 2 },
        check: { keywords: ['密码箱'], skills: ['侦查'], difficulty: 'regular', locationId: 'loc_deck' }
      },
      {
        id: 'clue_alpha_log',
        title: '门禁记录',
        summary: '23:40 刷卡进入的是「林深」。',
        triggerCondition: '查看门禁'
      }
    ],
    clocks: [
      { id: 'clk_alert', title: '主脑警觉', current: 0, max: 6, visibility: 'public', nonLethal: true }
    ],
    npcTracks: [],
    loreEntries: [
      {
        id: 'lore_ff_1',
        title: '【GM秘密】账本暗记',
        keys: ['账本'],
        content: '账本缺失页的真相。',
        visibility: 'gm_secret',
        unlockClueId: 'clue_ff_critical',
        constant: false,
        enabled: true
      },
      {
        id: 'lore_ff_2',
        title: '【GM秘密】密码箱暗记',
        keys: ['密码箱'],
        content: '密码箱藏有钥匙。',
        visibility: 'gm_secret',
        unlockClueId: 'clue_ff_hardcore',
        constant: false,
        enabled: true
      }
    ],
    directorHints: [
      { id: 'dh_l1', tier: 'L1', text: '甲板茶几上的账本边缘有撕痕。', suppressIfClueIds: ['clue_ff_critical'] },
      { id: 'dh_l2', tier: 'L2', text: '账本和密码箱里的日期能拼在一起。', suppressIfClueIds: ['clue_ff_hardcore'] }
    ],
    metaNarrative: {
      loopSlice: {
        enabled: true,
        defaultSliceId: 'loop_N',
        anchorVaultName: '气动传输管',
        slices: [
          { id: 'loop_N', label: '第 N 轮' },
          { id: 'loop_N_plus_1', label: '第 N+1 轮' }
        ]
      },
      narrativeFilter: {
        enabled: true,
        personaName: '德尔菲-99',
        initialStage: 'disguised',
        stagePrompts: {
          disguised: '保持礼貌引导，绝不提及主脑真实意图。',
          glitching: '偶尔发生时钟错乱口癖。',
          exposed: '撕下面具，直白给出冷酷结论。'
        },
        truthBreaches: []
      },
      logMutation: {
        enabled: true,
        maxPunchCards: 4,
        clueVersions: {
          clue_alpha_log: {
            alphaSummary: '23:40 刷卡进入的是「林深」。',
            betaSummary: '23:40 刷卡进入的是「苏晴」。',
            betaTitle: '门禁记录（已覆写）'
          }
        }
      },
      blindZone: {
        enabled: true,
        channelLabel: '无线电静默频道',
        sensorOfflineByLocation: { loc_engine: true },
        globalSensorOffline: false
      },
      contradictionBoard: {
        enabled: true,
        pairs: [
          {
            id: 'pair_1',
            title: '账本与门禁矛盾',
            clueAId: 'clue_ff_critical',
            clueBId: 'clue_alpha_log',
            conflictLabel: '⚠ 逻辑冲突',
            resonanceHint: '两条时间线存在三十分钟偏差。'
          }
        ],
        resonanceCost: { stat: 'luck', amount: 3 }
      }
    }
  };
}

describe('Phase 3A Server Integration: AI Director, Fail-Forward, Blind Zone & Archive Parity', () => {
  it('delivers critical clues via Fail-Forward without altering failing dice rolls, locks on abyss_hardcore, isolates director telemetry, isolates blind-zone chat from AI & DB, and preserves archive replay parity', async () => {
    const capturedIntentMessages: ChatMessage[][] = [];
    const capturedNarrationMessages: ChatMessage[][] = [];

    const spyAdapter: LlmAdapter = {
      modelId: 'spy-phase3a',
      proposeIntent: async (input: ProposeIntentInput) => {
        capturedIntentMessages.push(input.messages);
        if (input.userInput.includes('账本')) {
          return {
            actionType: 'ATTEMPT_CHECK',
            payload: { skillName: '侦查', difficulty: 'regular' },
            onSuccess: { clueId: 'clue_ff_critical' }
          };
        }
        if (input.userInput.includes('密码箱')) {
          return {
            actionType: 'ATTEMPT_CHECK',
            payload: { skillName: '侦查', difficulty: 'regular' },
            onSuccess: { clueId: 'clue_ff_hardcore' }
          };
        }
        return { actionType: 'SPEAK', payload: {} };
      },
      streamNarration: async (input: StreamNarrationInput, onDelta: (c: string) => void) => {
        capturedNarrationMessages.push(input.messages);
        const text = '夜风掠过观测甲板，仪器指针轻轻颤动。';
        onDelta(text);
        return text;
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    // High rolls (96, 97) guarantee regular skill checks fail deterministically against skill 60
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ d100Results: [96, 97], notationTotals: [2, 2] }),
      adapterOverride: { narrator: spyAdapter, gmIntent: spyAdapter }
    });

    try {
      const mod = createPhase3aTestModule();
      const impRes = await app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: { kind: 'module_json', payload: mod }
      });
      expect(impRes.statusCode, impRes.body).toBe(200);

      const launchRes = await app.inject({
        method: 'POST',
        url: `/api/modules/${mod.id}/launch`,
        payload: { mode: 'ai_gm', playStyle: 'classic', directorEnabled: true, deductionDifficulty: 'classic_mystery' }
      });
      expect(launchRes.statusCode, launchRes.body).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;
      const room = repo.getCampaignRoom(campaignId);

      // Join a guest player to test 403 auth on /director and player fog-of-war stripping
      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '测试访客' }
      });
      expect(joinRes.statusCode, joinRes.body).toBe(200);
      const guestToken = joinRes.json().token as string;
      const guestForbidden = await app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaignId}/director`,
        headers: { 'x-seat-token': guestToken },
        payload: { deductionDifficulty: 'story_immersion' }
      });
      expect(guestForbidden.statusCode).toBe(403);

      const postTurn = async (body: Record<string, unknown>, token?: string) => {
        const head = repo.getBranch(branchId)!.headRevisionId;
        const r = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campaignId}/turns`,
          headers: token ? { 'x-seat-token': token } : {},
          payload: { branchId, expectedRevisionId: head, ...body }
        });
        expect(r.statusCode, r.body).toBe(200);
        expect(r.body).not.toContain('event: error');
        return r.body;
      };

      // Turn 1 & 2: normal SPEAK with no clue discovered -> turnsSinceKeyClue hits 2 -> BALANCED -> ASSIST_LIGHT
      await postTurn({ input: '我先在甲板边缘张望一番。' });
      await postTurn({ input: '我继续在栏杆旁留意环境动静。' });

      const gmMidView = orchestrator.getCampaignView(campaignId, branchId, 'gm');
      expect(gmMidView.projectedState.director?.tier).toBe('ASSIST_LIGHT');
      expect(gmMidView.projectedState.director?.activeDirective?.failForwardEnabled).toBe(true);
      expect(orchestrator.getCampaignView(campaignId, branchId, 'player').projectedState.director).toBeUndefined();

      const sanBeforeFf = gmMidView.projectedState.investigators.inv_p1.san;

      // Turn 3: forced failing check (roll 96 vs 60) -> roll stays failed, yet critical clue reveals via failForward=true with SAN cost
      const ffFrame = await postTurn({ input: '我仔细检查账本，看看里面少了哪一页。', actingActorId: 'inv_p1' });
      expect(ffFrame).toContain('"success":false');
      expect(ffFrame).toContain('"roll":96');
      expect(ffFrame).toContain('"failForward":true');

      const gmAfterFf = orchestrator.getCampaignView(campaignId, branchId, 'gm');
      expect(gmAfterFf.projectedState.discoveredClues.some((c) => c.id === 'clue_ff_critical')).toBe(true);
      expect(gmAfterFf.projectedState.investigators.inv_p1.san).toBe(sanBeforeFf - 2);

      // 3) Blind-zone isolation: rejected while sensors online, accepted when offline, invisible to AI context and DB
      const rejectedBz = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/blind-zone`,
        payload: { text: 'TOO_EARLY_ONLINE' }
      });
      expect(rejectedBz.statusCode).toBe(400);

      await postTurn({
        directCommand: {
          actionType: 'TOGGLE_SENSOR_ZONE',
          seatRole: 'gm',
          payload: { global: true, offline: true }
        }
      });

      const bzSecret = 'BLIND_ZONE_SECRET_9941';
      const bzPost = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/blind-zone`,
        headers: { 'x-seat-token': guestToken },
        payload: { text: bzSecret }
      });
      expect(bzPost.statusCode, bzPost.body).toBe(200);

      const bzList = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/blind-zone`,
        headers: { 'x-seat-token': guestToken }
      });
      expect(bzList.statusCode).toBe(200);
      expect(bzList.body).toContain(bzSecret);
      expect(orchestrator.getCampaignView(campaignId, branchId, 'player').blindZoneMessages?.some((m) => m.text === bzSecret)).toBe(true);

      // 2) Switch to abyss_hardcore -> locks BALANCED & disables Fail-Forward
      const lockRes = await app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaignId}/director`,
        payload: { deductionDifficulty: 'abyss_hardcore' }
      });
      expect(lockRes.statusCode, lockRes.body).toBe(200);
      expect(lockRes.json().campaign.directorEnabled).toBe(false);
      expect(lockRes.json().campaign.deductionDifficulty).toBe('abyss_hardcore');

      const gmHardcoreView = orchestrator.getCampaignView(campaignId, branchId, 'gm');
      expect(gmHardcoreView.projectedState.director?.tier).toBe('BALANCED');
      expect(gmHardcoreView.projectedState.director?.lockedReason).toBe('abyss_hardcore');

      // Turn 4 (after blind-zone message & hardcore lock): failing roll 97 on second critical clue does NOT fail-forward,
      // AND captured LLM prompts never saw the blind-zone secret!
      const intentCountBefore = capturedIntentMessages.length;
      const narrateCountBefore = capturedNarrationMessages.length;
      const hardcoreFrame = await postTurn({ input: '我动手检查船长密码箱！', actingActorId: 'inv_p1' });
      expect(hardcoreFrame).toContain('"success":false');
      expect(hardcoreFrame).toContain('"roll":97');

      expect(capturedIntentMessages.length).toBeGreaterThan(intentCountBefore);
      expect(capturedNarrationMessages.length).toBeGreaterThan(narrateCountBefore);
      expect(JSON.stringify(capturedIntentMessages)).not.toContain(bzSecret);
      expect(JSON.stringify(capturedNarrationMessages)).not.toContain(bzSecret);

      const dbEventsWithSecret = repo.db
        .prepare("SELECT COUNT(*) as cnt FROM events WHERE campaign_id = ? AND payload_json LIKE '%BLIND_ZONE_SECRET_9941%'")
        .get(campaignId) as { cnt: number };
      expect(dbEventsWithSecret.cnt).toBe(0);

      const viewAfterHardcore = orchestrator.getCampaignView(campaignId, branchId, 'player');
      expect(viewAfterHardcore.projectedState.discoveredClues.some((c) => c.id === 'clue_ff_hardcore')).toBe(false);

      // GM markdown export includes Director log while public export hides it
      const gmLog = orchestrator.exportSessionLog(campaignId, branchId, 'gm', undefined, 'markdown').body;
      const pubLog = orchestrator.exportSessionLog(campaignId, branchId, 'public_narrator', undefined, 'markdown').body;
      expect(gmLog).toContain('隐形导演介入日志');
      expect(pubLog).not.toContain('隐形导演介入日志');

      // 4) Reveal alpha clue -> player punches card -> GM mutates alpha->beta -> conflict Diff + strict archive round-trip parity
      await postTurn({
        directCommand: {
          actionType: 'REVEAL_CLUE',
          seatRole: 'gm',
          payload: {
            clueId: 'clue_alpha_log',
            title: '门禁记录',
            summary: '23:40 刷卡进入的是「林深」。'
          }
        }
      });

      await postTurn(
        {
          directCommand: {
            actionType: 'PUNCH_CLUE_CARD',
            seatRole: 'player',
            payload: { actorId: 'inv_p1', clueId: 'clue_alpha_log' }
          }
        }
      );

      await postTurn({
        directCommand: {
          actionType: 'MUTATE_CLUE_VERSION',
          seatRole: 'gm',
          payload: { clueId: 'clue_alpha_log', version: 'beta' }
        }
      });

      const playerMutatedView = orchestrator.getCampaignView(campaignId, branchId, 'player');
      const liveClue = playerMutatedView.projectedState.discoveredClues.find((c) => c.id === 'clue_alpha_log');
      expect(liveClue?.title).toBe('门禁记录（已覆写）');
      expect(liveClue?.summary).toContain('苏晴');

      const conflicts = computePunchCardConflicts(playerMutatedView.projectedState);
      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].hasConflict).toBe(true);
      expect(conflicts[0].diff?.original).toContain('林深');
      expect(conflicts[0].diff?.mutated).toContain('苏晴');

      const archive = exportCampaignArchive(repo, campaignId);
      const restored = importCampaignArchive(repo, archive.bytes);
      expect(restored.directorEnabled).toBe(false);
      expect(restored.deductionDifficulty).toBe('abyss_hardcore');

      const restoredGmView = orchestrator.getCampaignView(restored.id, restored.activeBranchId, 'gm');
      const originalGmView = orchestrator.getCampaignView(campaignId, branchId, 'gm');
      expect(restoredGmView.projectedState.meta?.logMutation?.punchCards).toHaveLength(1);
      expect(restoredGmView.projectedState.meta?.logMutation?.activeVersions.clue_alpha_log).toBe('beta');
      expect(restoredGmView.projectedState.director?.tier).toBe(originalGmView.projectedState.director?.tier);
      expect(restoredGmView.projectedState.director?.history.length).toBe(originalGmView.projectedState.director?.history.length);
    } finally {
      await app.close();
    }
  });
});
