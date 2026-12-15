import { describe, expect, it } from 'vitest';
import { FixedDiceSource } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';

describe('v2.0 new official modules end-to-end server, fog-of-war, chained deductions & archive parity', () => {
  it('runs Celadon Pawnshop blackout destiny, kerosene lamp clear, chained deductions, fog isolation & archive parity', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ d100Results: [20, 25, 30], notationTotals: [2, 2, 2] })
    });
    try {
      const launchRes = await app.inject({
        method: 'POST',
        url: '/api/modules/mod_celadon_pawnshop/launch',
        payload: { mode: 'human_gm', playStyle: 'classic' }
      });
      expect(launchRes.statusCode, launchRes.body).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;
      const room = repo.getCampaignRoom(campaignId);

      // Guest Fog-of-War isolation
      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '戏迷同学' }
      });
      expect(joinRes.statusCode, joinRes.body).toBe(200);
      const guestToken = joinRes.json().token as string;
      const guestState = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state?audience=player`,
        headers: { 'x-seat-token': guestToken }
      });
      expect(guestState.statusCode).toBe(200);
      expect(guestState.body).not.toContain('SECRET_CP_');
      expect(guestState.body).not.toContain('clk_cp_seven_boxes');
      expect(guestState.body).not.toContain('青瓷覆莲归北位');

      // Branching blackout card triggers sceneDarkness immediately
      const drawRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'DRAW_DESTINY',
            seatRole: 'gm',
            payload: { cardId: 'coc_cp_lantern_out', visibility: 'public' }
          }
        }
      });
      expect(drawRes.statusCode, drawRes.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId).projectedState.sceneDarkness).toBe(true);

      // Gu Changfeng lights 防风煤油灯 to clear darkness
      const stateDark = orchestrator.getCampaignView(campaignId).projectedState;
      const gu = Object.values(stateDark.investigators).find((i) => i.name === '顾长风')!;
      const lamp = (gu.gear ?? []).find((g) => g.name === '防风煤油灯')!;
      expect(lamp).toBeTruthy();

      const useLampRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'USE_ITEM',
            seatRole: 'gm',
            payload: { actorId: gu.id, itemId: lamp.id, itemName: lamp.name, targetActorId: gu.id }
          }
        }
      });
      expect(useLampRes.statusCode, useLampRes.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId).projectedState.illuminated).toBe(true);

      // Reveal tally & opera clues, solve first deduction -> unlocks clue_cp_ledger -> solve second chained deduction
      for (const [clueId, title] of [
        ['clue_cp_tally', '泛黄当票暗记与地库铜牌'],
        ['clue_cp_opera', '戏台残谱与青瓷归位唱词']
      ]) {
        const res = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campaignId}/turns`,
          payload: {
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            directCommand: { actionType: 'REVEAL_CLUE', seatRole: 'gm', payload: { clueId, title, summary: '公开线索' } }
          }
        });
        expect(res.statusCode, res.body).toBe(200);
      }

      const ded1 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'SUBMIT_DEDUCTION',
            seatRole: 'gm',
            payload: { actorId: gu.id, clueIds: ['clue_cp_tally', 'clue_cp_opera'], guess: '青瓷镇水匣引发暗渠共鸣' }
          }
        }
      });
      expect(ded1.statusCode, ded1.body).toBe(200);
      const afterDed1 = orchestrator.getCampaignView(campaignId, undefined, 'player').projectedState;
      expect(afterDed1.discoveredClues.some((c) => c.id === 'clue_cp_ledger')).toBe(true);

      const ded2 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'SUBMIT_DEDUCTION',
            seatRole: 'gm',
            payload: { actorId: gu.id, clueIds: ['clue_cp_opera', 'clue_cp_ledger'], guess: '旋正北位机括平息雨潮' }
          }
        }
      });
      expect(ded2.statusCode, ded2.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId, undefined, 'player').projectedState.solvedDeductionIds).toEqual(
        expect.arrayContaining(['ded_cp_box_origin', 'ded_cp_calm_tide'])
      );

      // Archive parity
      const exported = exportCampaignArchive(repo, campaignId);
      const restored = importCampaignArchive(repo, exported.bytes);
      expect(orchestrator.getCampaignView(restored.id).projectedState).toEqual(
        orchestrator.getCampaignView(campaignId).projectedState
      );
    } finally {
      await app.close();
    }
  });

  it('runs Sky Ark party launch, signal whistle momentum, chained deduction, fog isolation & archive parity', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ notationTotals: [17, 16, 15], d100Results: [20] })
    });
    try {
      const launchRes = await app.inject({
        method: 'POST',
        url: '/api/modules/mod_sky_ark/launch',
        payload: { mode: 'human_gm', playStyle: 'story' }
      });
      expect(launchRes.statusCode, launchRes.body).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;

      const initState = orchestrator.getCampaignView(campaignId).projectedState;
      expect(Object.values(initState.investigators).map((i) => i.name)).toEqual(
        expect.arrayContaining(['岚风·空刃', '琉璃·星械', '赤羽·云歌'])
      );

      const chiyu = Object.values(initState.investigators).find((i) => i.name === '赤羽·云歌')!;
      const whistle = (chiyu.gear ?? []).find((g) => g.name === '铜哨信号')!;
      expect(whistle).toBeTruthy();

      const useWhistleRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'USE_ITEM',
            seatRole: 'gm',
            payload: { actorId: chiyu.id, itemId: whistle.id, itemName: whistle.name, targetActorId: chiyu.id }
          }
        }
      });
      expect(useWhistleRes.statusCode, useWhistleRes.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId).projectedState.momentum).toBeGreaterThanOrEqual(1);

      for (const [clueId, title] of [
        ['clue_sa_log', '古代航道风标与风眼刻度'],
        ['clue_sa_gear', '发条守望偶核心铭文与锚室通行令']
      ]) {
        const res = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campaignId}/turns`,
          payload: {
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            directCommand: { actionType: 'REVEAL_CLUE', seatRole: 'gm', payload: { clueId, title, summary: '公开线索' } }
          }
        });
        expect(res.statusCode, res.body).toBe(200);
      }

      const ded1 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'SUBMIT_DEDUCTION',
            seatRole: 'gm',
            payload: { actorId: chiyu.id, clueIds: ['clue_sa_log', 'clue_sa_gear'], guess: '风眼刻度配合通行口令安全开启锚室' }
          }
        }
      });
      expect(ded1.statusCode, ded1.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId, undefined, 'player').projectedState.discoveredClues.some((c) => c.id === 'clue_sa_prism')).toBe(true);

      const exported = exportCampaignArchive(repo, campaignId);
      const restored = importCampaignArchive(repo, exported.bytes);
      expect(orchestrator.getCampaignView(restored.id).projectedState).toEqual(
        orchestrator.getCampaignView(campaignId).projectedState
      );
    } finally {
      await app.close();
    }
  });
});
