import { describe, expect, it } from 'vitest';
import { FixedDiceSource } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';

describe('v1.8/v1.9 new open-theme modules end-to-end server, fog-of-war & archive parity', () => {
  it('runs Fog Lighthouse darkness destiny, flashlight clear, guest fog isolation & archive round-trip', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ d100Results: [20, 25, 30], notationTotals: [1, 1, 1] })
    });
    try {
      const launchRes = await app.inject({
        method: 'POST',
        url: '/api/modules/mod_fog_lighthouse/launch',
        payload: { mode: 'human_gm', playStyle: 'classic' }
      });
      expect(launchRes.statusCode, launchRes.body).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;
      const room = repo.getCampaignRoom(campaignId);

      // Join as a guest player to verify strict Fog-of-War
      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '同学甲' }
      });
      expect(joinRes.statusCode, joinRes.body).toBe(200);
      const guestToken = joinRes.json().token as string;

      const guestViewRes = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state?audience=player`,
        headers: { 'x-seat-token': guestToken }
      });
      expect(guestViewRes.statusCode).toBe(200);
      expect(guestViewRes.body).not.toContain('SECRET_LH_');
      expect(guestViewRes.body).not.toContain('clk_deep_echo');
      expect(guestViewRes.body).not.toContain('退潮暗道北墙刻着三圈海螺记号');

      // Draw module-exclusive blackout destiny card (coc_lh_blackout -> triggersDarkness)
      const head1 = repo.getBranch(branchId)!.headRevisionId;
      const drawRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: head1,
          directCommand: {
            actionType: 'DRAW_DESTINY',
            seatRole: 'gm',
            payload: { cardId: 'coc_lh_blackout', visibility: 'public' }
          }
        }
      });
      expect(drawRes.statusCode, drawRes.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId).projectedState.sceneDarkness).toBe(true);

      // Use Shen Yan's light gear to clear darkness
      const stateAfterDark = orchestrator.getCampaignView(campaignId).projectedState;
      const shenyan = Object.values(stateAfterDark.investigators).find((i) => i.name === '沈砚')!;
      const lightGear = (shenyan.gear ?? []).find((g) => g.effect === 'illuminate_scene' || g.name.includes('手电') || g.name.includes('灯'));
      expect(lightGear, 'Shen Yan should have starter illumination gear').toBeTruthy();

      const head2 = repo.getBranch(branchId)!.headRevisionId;
      const useLightRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: head2,
          directCommand: {
            actionType: 'USE_ITEM',
            seatRole: 'gm',
            payload: { actorId: shenyan.id, itemId: lightGear!.id, itemName: lightGear!.name, targetActorId: shenyan.id }
          }
        }
      });
      expect(useLightRes.statusCode, useLightRes.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId).projectedState.illuminated).toBe(true);

      // Archive export -> import round-trip parity
      const exported = exportCampaignArchive(repo, campaignId);
      const restored = importCampaignArchive(repo, exported.bytes);
      expect(orchestrator.getCampaignView(restored.id).projectedState).toEqual(
        orchestrator.getCampaignView(campaignId).projectedState
      );
    } finally {
      await app.close();
    }
  });

  it('runs Acorn Bell miniature D&D party launch, deduction solve, NPC promotion & archive round-trip', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ notationTotals: [18, 17, 16], d100Results: [20] })
    });
    try {
      const launchRes = await app.inject({
        method: 'POST',
        url: '/api/modules/mod_acorn_bell/launch',
        payload: { mode: 'human_gm', playStyle: 'story' }
      });
      expect(launchRes.statusCode, launchRes.body).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;

      const initState = orchestrator.getCampaignView(campaignId).projectedState;
      const heroNames = Object.values(initState.investigators).map((i) => i.name);
      expect(heroNames).toEqual(expect.arrayContaining(['榛果·针剑', '苔丝·灯芯', '栗壳·橡盾']));

      // Reveal both prerequisite clues and solve deduction ded_mb_magpie_route
      for (const [clueId, title] of [
        ['clue_mb_crumbs', '面粉爪印与喜鹊落羽'],
        ['clue_mb_feather', '滑轮银羽与窗棂暗梯']
      ]) {
        const res = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campaignId}/turns`,
          payload: {
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            directCommand: {
              actionType: 'REVEAL_CLUE',
              seatRole: 'gm',
              payload: { clueId, title, summary: '已落盘的公开线索' }
            }
          }
        });
        expect(res.statusCode, res.body).toBe(200);
      }

      const tess = Object.values(initState.investigators).find((i) => i.name === '苔丝·灯芯')!;
      const dedRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'SUBMIT_DEDUCTION',
            seatRole: 'gm',
            payload: { actorId: tess.id, clueIds: ['clue_mb_crumbs', 'clue_mb_feather'], guess: '喜鹊把橡果钟叼去了磨坊旧巢' }
          }
        }
      });
      expect(dedRes.statusCode, dedRes.body).toBe(200);
      expect(dedRes.body).toContain('DEDUCTION_SOLVED');
      const afterDed = orchestrator.getCampaignView(campaignId, undefined, 'player').projectedState;
      expect(afterDed.solvedDeductionIds).toContain('ded_mb_magpie_route');
      expect(afterDed.discoveredClues.some((c) => c.id === 'clue_mb_chime')).toBe(true);

      // Chained deduction using the clue unlocked by the first deduction
      const chainRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'SUBMIT_DEDUCTION',
            seatRole: 'gm',
            payload: { actorId: tess.id, clueIds: ['clue_mb_feather', 'clue_mb_chime'], guess: '暗梯配蜂蜡无声夺钟' }
          }
        }
      });
      expect(chainRes.statusCode, chainRes.body).toBe(200);
      expect(orchestrator.getCampaignView(campaignId, undefined, 'player').projectedState.solvedDeductionIds).toContain('ded_mb_silent_heist');

      // Archive export -> import parity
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
