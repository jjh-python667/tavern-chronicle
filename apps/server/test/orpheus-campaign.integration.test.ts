import { describe, expect, it } from 'vitest';
import {
  FixedDiceSource,
  MODULE_ORPHEUS_ZERO_SECOND,
  ORPHEUS_ENDING_MATRIX,
  isCurrentLocationSensorOffline,
  type ActionType,
  assembleContext,
  computePunchCardConflicts,
  type ChatMessage
} from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';
import { prepareIntent } from '../src/engine/intent.js';
import type { LlmAdapter, ProposeIntentInput, StreamNarrationInput } from '../src/llm/adapter.js';

function createOrpheusMockAdapter(capturedSysPrompts: string[]): LlmAdapter {
  return {
    modelId: 'orpheus-integration-adapter',
    async proposeIntent(input: ProposeIntentInput) {
      const clue = input.lockedClues?.[0];
      if (clue?.skills?.length) {
        return {
          actionType: 'ATTEMPT_CHECK',
          payload: { skillName: clue.skills[0], difficulty: clue.difficulty ?? 'regular' },
          onSuccess: { clueId: clue.clueId }
        };
      }
      if (input.destination) {
        return { actionType: 'SPEAK', payload: { locationId: input.destination.id } };
      }
      return { actionType: 'SPEAK', payload: {} };
    },
    async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void) {
      const sys = input.messages.find((m) => m.role === 'system')?.content ?? '';
      capturedSysPrompts.push(sys);
      const reply = '船钟依然停在 23:59:60，海雾紧贴着俄耳甫斯号的舷窗外静止不动。';
      onDelta(reply);
      return reply;
    },
    async testConnection() {
      return { ok: true, detail: 'ok' };
    }
  };
}

describe('Orpheus Zero-Second End-to-End Solo & 4-Player Integration', () => {
  it.each(ORPHEUS_ENDING_MATRIX)('reaches and replays GM resolution $id from the same initial fork', async ending => {
    const { app, repo, orchestrator } = await createServerApp({ dbPath: ':memory:' });
    try {
      const pack = MODULE_ORPHEUS_ZERO_SECOND;
      const camp = repo.createCampaignFromModule({ modulePack: pack, mode: 'human_gm' });
      const campaignId = camp.id;
      const root = repo.getBranch(camp.activeBranchId)!;
      const branchId = repo.forkBranch({ campaignId, sourceBranchId: root.id, fromRevisionId: root.headRevisionId }).id;
      const head = () => repo.getBranch(branchId)!.headRevisionId;
      const seatId = repo.getSeats(campaignId).find(s => s.role === 'gm')!.id;
      const state = () => repo.reconstructStateAtRevision(camp, head()).state;
      const act = (actionType: ActionType, payload: Record<string, unknown>) => repo.commitCommandAtomic({
        actionType, payload, commandId: 'ending_' + head(), campaignId, branchId, seatId, expectedRevisionId: head()
      });
      const offline = () => isCurrentLocationSensorOffline(state(), pack.locations);
      if (ending.id === 'ending_dual_fold' || ending.id === 'ending_erase_orpheus') {
        act('CHANGE_SCENE', { location: '三楼配电箱检修间', time: '23:59:60', tension: '静默' });
        expect(offline()).toBe(true);
        if (ending.id === 'ending_dual_fold') {
          for (const clueId of ['clue_orp_reverse_field', 'clue_orp_blackbox']) {
            const clue = pack.clues.find(c => c.id === clueId)!;
            act('REVEAL_CLUE', { clueId, title: clue.title, summary: clue.summary });
          }
          const plan = await app.inject({ method: 'POST', url: '/api/campaigns/' + campaignId + '/blind-zone',
            payload: { branchId, text: '两轮同时合闸' } });
          expect(plan.statusCode).toBe(200);
          expect(state().discoveredClues.map(c => c.id)).toEqual(expect.arrayContaining(['clue_orp_reverse_field', 'clue_orp_blackbox']));
        }
        act('CHANGE_SCENE', { location: '闰秒锚点核心舱', time: '23:59:60', tension: '终局' });
        expect(offline()).toBe(true);
      } else if (ending.id === 'ending_distortion_collapse') {
        for (let i = 0; i < 8; i++) act('ADVANCE_CLOCK', { clockId: 'clk_orp_distortion', delta: 1 });
        expect(state().clocks?.find(c => c.id === 'clk_orp_distortion')?.current).toBe(8);
      } else {
        expect(ending.id).toBe('ending_obey_delphi');
        expect(offline()).toBe(false);
        const denied = await app.inject({ method: 'POST', url: '/api/campaigns/' + campaignId + '/blind-zone',
          payload: { branchId, text: '传感在线禁止发送' } });
        expect(denied.statusCode).toBe(400);
      }
      await orchestrator.publishGmNarration({ campaignId, branchId, expectedRevisionId: head(), text: ending.summary });
      const log = (id: string) => orchestrator.exportSessionLog(campaignId, id, 'player', undefined, 'markdown').body;
      expect(log(branchId)).toContain(ending.summary);
      expect(log(root.id)).not.toContain(ending.summary);
    } finally { await app.close(); }
  });

  it('deduplicates radio, claim and deposit even on stale-revision retries', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:' });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_ORPHEUS_ZERO_SECOND, mode: 'ai_gm' });
      const branchId = camp.activeBranchId;
      const head = () => repo.getBranch(branchId)!.headRevisionId;
      const state = () => repo.reconstructStateAtRevision(camp, head()).state;
      const actorId = 'inv_orp_coroner';
      const itemName = 'N+1 轨焊枪残油拭子';
      const twice = async (actionType: string, fields: Record<string, string>) => {
        const payload = { branchId, expectedRevisionId: head(), action_id: 'retry_' + actionType,
          directCommand: { actionType, seatRole: 'gm', payload: { actorId, ...fields } } };
        const post = () => app.inject({ method: 'POST', url: '/api/campaigns/' + camp.id + '/turns', payload });
        expect((await post()).statusCode).toBe(200);
        const once = head();
        expect(once).not.toBe(payload.expectedRevisionId);
        expect((await post()).statusCode).toBe(200);
        expect(head()).toBe(once);
      };
      await twice('RELAY_PARTNER_RADIO', { message: '请传回拭子', requestItem: itemName });
      const vault = state().meta!.loopSlice!.anchorVault;
      expect(vault).toHaveLength(1);
      await twice('CLAIM_ANCHOR_ITEM', { entryId: vault[0].id });
      expect(state().investigators[actorId].inventory.filter(x => x === itemName)).toHaveLength(1);
      await twice('DEPOSIT_ANCHOR_ITEM', { itemName });
      expect(state().investigators[actorId].inventory).not.toContain(itemName);
      expect(state().meta!.loopSlice!.anchorVault).toHaveLength(2);
    } finally { await app.close(); }
  });

  it('supports solo play with cross-track radio partner NPC, pneumatic tube, truth breach, punch-card diff, and blind zone', async () => {
    const capturedPrompts: string[] = [];
    const { app, repo, orchestrator, hub } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ d100Results: [2, 12, 18, 15, 10, 14] }),
      adapterOverride: createOrpheusMockAdapter(capturedPrompts),
      hubOptions: { heartbeatIntervalMs: 0 }
    });

    try {
      const camp = repo.createCampaignFromModule({
        modulePack: MODULE_ORPHEUS_ZERO_SECOND,
        mode: 'ai_gm',
        directorEnabled: true,
        deductionDifficulty: 'story_immersion'
      });
      const gmSeat = repo.getSeats(camp.id).find((s) => s.role === 'gm')!;
      const branch = () => repo.getBranch(camp.activeBranchId)!;

      const breaker = orchestrator.getCampaignView(camp.id, branch().id, 'player')
        .explorationLocations.find(l => l.id === 'loc_orp_breaker_3f')!;
      expect(breaker.locked).toBe(true);
      expect.soft(breaker.sensorOffline).toBeUndefined();
      expect.soft(orchestrator.getCampaignView(camp.id, branch().id, 'player').projectedState.meta
        ?.blindZone?.sensorOfflineByLocation[breaker.id]).toBeUndefined();

      // 1. Solo mode starts with loop_N_plus_1 walkie-talkie partner NPC active
      const initialView = orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'player');
      expect(initialView.projectedState.meta?.loopSlice?.enabled).toBe(true);
      expect(initialView.projectedState.meta?.loopSlice?.soloPartner?.active).toBe(true);
      expect(initialView.projectedState.meta?.loopSlice?.soloPartner?.inventory).toContain('N+1 轨焊枪残油拭子');

      // 2. Call opposite-track partner via Ch-60 radio & request cross-loop item into 气动传输管
      const radioRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'RELAY_PARTNER_RADIO',
            seatRole: 'gm',
            payload: {
              actorId: 'inv_orp_coroner',
              message: '林昼，请把门外收集到的焊枪拭子经气动传输管发给我们！',
              requestItem: 'N+1 轨焊枪残油拭子'
            }
          }
        }
      });
      expect(radioRes.statusCode).toBe(200);

      const afterRadio = orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'player');
      const vaultEntry = afterRadio.projectedState.meta?.loopSlice?.anchorVault.find(
        (e) => e.itemName === 'N+1 轨焊枪残油拭子'
      );
      expect(vaultEntry).toBeTruthy();
      expect(vaultEntry?.fromSliceId).toBe('loop_N_plus_1');

      // Claim cross-loop item on loop_N
      const claimRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'CLAIM_ANCHOR_ITEM',
            seatRole: 'gm',
            payload: { actorId: 'inv_orp_coroner', entryId: vaultEntry!.id }
          }
        }
      });
      expect(claimRes.statusCode).toBe(200);
      expect(
        orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'player').projectedState.investigators.inv_orp_coroner.inventory
      ).toContain('N+1 轨焊枪残油拭子');

      // 3. Verify soloPlayer prepareIntent allows cross-track clue unlock when soloPartner.active === true
      const movedBulkhead = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'CHANGE_SCENE',
            seatRole: 'gm',
            payload: { location: '二层水密隔离走廊', time: '23:59:60', tension: '双轨隔离' }
          }
        }
      });
      expect(movedBulkhead.statusCode).toBe(200);
      const stateAtBulkhead = orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'gm').projectedState;
      const lore = repo.getLoreEntries(camp.id);
      const charCard = repo.getCharacter(camp.characterId);
      const soloIntent = prepareIntent(charCard, lore, stateAtBulkhead, 'inv_orp_navigator', '呼叫对讲机查验N+1轨焊枪胶囊', 'loop_N');
      expect(soloIntent.lockedClues.some((c) => c.clueId === 'clue_orp_tube_capsule')).toBe(true);

      // 4. Discover autopsy clue -> auto triggers TRUTH_BREACH_DETECTED -> Punch card -> Mutate history -> Verify Diff
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'REVEAL_CLUE',
            seatRole: 'gm',
            payload: {
              clueId: 'clue_orp_autopsy_hand',
              title: '大副冷检初录与虎口检验',
              summary: MODULE_ORPHEUS_ZERO_SECOND.clues.find((c) => c.id === 'clue_orp_autopsy_hand')!.summary
            }
          }
        }
      });

      const afterAutopsy = orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'player');
      expect(afterAutopsy.projectedState.meta?.narrativeFilter?.triggeredBreachIds).toContain('breach_orp_autopsy');

      const punchRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'PUNCH_CLUE_CARD',
            seatRole: 'gm',
            payload: { actorId: 'inv_orp_crypto', clueId: 'clue_orp_autopsy_hand' }
          }
        }
      });
      expect(punchRes.statusCode).toBe(200);

      // Trigger silent alpha -> beta mutation
      const mutateRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'MUTATE_CLUE_VERSION',
            seatRole: 'gm',
            payload: { clueId: 'clue_orp_autopsy_hand', version: 'beta', reason: '主脑洗白归档' }
          }
        }
      });
      expect(mutateRes.statusCode).toBe(200);

      const postMutate = orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'player');
      const conflicts = computePunchCardConflicts(postMutate.projectedState);
      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].hasConflict).toBe(true);
      expect(conflicts[0].diff?.original).toContain('右利手');
      expect(conflicts[0].diff?.mutated).toContain('左利手');

      // 5. Move to 3F breaker blind zone & verify blind-zone messages never reach AI narrator context
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          directCommand: {
            actionType: 'CHANGE_SCENE',
            seatRole: 'gm',
            payload: { location: '三楼配电箱检修间', time: '23:59:60', tension: '物理盲区静默' }
          }
        }
      });
      const blindSecretText = 'SECRET_BLIND_PLAN_FOLD_CHRONO_B07';
      const bzRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/blind-zone`,
        payload: { text: blindSecretText }
      });
      expect(bzRes.statusCode).toBe(200);
      expect(hub.getBlindZoneMessages(camp.id, camp.activeBranchId).some((m) => m.text === blindSecretText)).toBe(true);

      expect.soft(orchestrator.getCampaignView(camp.id, branch().id, 'public_narrator').blindZoneMessages).toEqual([]);
      expect(JSON.stringify(repo.reconstructStateAtRevision(camp, branch().headRevisionId).allEvents)).not.toContain(blindSecretText);

      const spokenRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          input: '我们准备合上配电闸刀查看核心协议。',
          seatId: gmSeat.id
        }
      });
      expect(spokenRes.statusCode).toBe(200);
      expect(capturedPrompts.join('\n')).not.toContain(blindSecretText);
    } finally {
      await app.close();
    }
  });

  it('switches off soloPartner when 4 human players split slices, enforces Fog-of-War, and preserves archive parity', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:',
      hubOptions: { heartbeatIntervalMs: 0 }
    });

    try {
      const camp = repo.createCampaignFromModule({
        modulePack: MODULE_ORPHEUS_ZERO_SECOND,
        mode: 'human_gm',
        directorEnabled: true,
        deductionDifficulty: 'classic_mystery'
      });
      const room = repo.getCampaignRoom(camp.id)!;
      const seats = repo.getSeats(camp.id);
      const gmSeat = seats.find((s) => s.role === 'gm')!;
      const p2Seat = seats.find((s) => s.actorId === 'inv_orp_coroner')!;
      const p3Seat = seats.find((s) => s.actorId === 'inv_orp_crypto')!;
      const p4Seat = seats.find((s) => s.actorId === 'inv_orp_passenger')!;

      const join2 = repo.joinRoom({ roomCode: room.roomCode, seatId: p2Seat.id, playerName: '同学乙' });
      const join3 = repo.joinRoom({ roomCode: room.roomCode, seatId: p3Seat.id, playerName: '同学丙' });
      const join4 = repo.joinRoom({ roomCode: room.roomCode, seatId: p4Seat.id, playerName: '同学丁' });

      const branch = () => repo.getBranch(camp.activeBranchId)!;

      // Split tracks: host/P2 on loop_N, P3/P4 on loop_N_plus_1 -> auto disables soloPartner
      for (const [seatId, actorId, sliceId] of [
        [p2Seat.id, 'inv_orp_coroner', 'loop_N'],
        [p3Seat.id, 'inv_orp_crypto', 'loop_N_plus_1'],
        [p4Seat.id, 'inv_orp_passenger', 'loop_N_plus_1']
      ] as const) {
        const res = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${camp.id}/turns`,
          payload: {
            branchId: branch().id,
            expectedRevisionId: branch().headRevisionId,
            directCommand: {
              actionType: 'ASSIGN_LOOP_SLICE',
              seatRole: 'gm',
              payload: { seatId, actorId, sliceId }
            }
          }
        });
        expect(res.statusCode).toBe(200);
      }

      const postSplitGm = orchestrator.getCampaignView(camp.id, camp.activeBranchId, 'gm');
      expect(postSplitGm.projectedState.meta?.loopSlice?.soloPartner?.active).toBe(false);

      // Reveal loop_N_plus_1 clue -> must NOT appear in loop_N AI context
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: branch().id,
          expectedRevisionId: branch().headRevisionId,
          seatId: join3.seat.id,
          directCommand: {
            actionType: 'REVEAL_CLUE',
            seatRole: 'gm',
            payload: {
              clueId: 'clue_orp_tube_capsule',
              title: 'N+1 轨气动传输胶囊',
              summary: '只在次轮切片才能摸到的焊枪残油细节',
              loopSliceId: 'loop_N_plus_1'
            }
          }
        }
      });

      // One revision can carry a public physical audit alongside a track-local clue.
      const mixed = repo.commitCommandAtomic({
        commandId: 'mixed_audit', campaignId: camp.id, branchId: branch().id,
        expectedRevisionId: branch().headRevisionId, seatId: gmSeat.id, actionType: 'REVEAL_CLUE',
        payload: { clueId: 'clue_orp_autopsy_hand', title: '检验记录', summary: '局部记录', loopSliceId: 'loop_N_plus_1' }
      });
      expect(mixed.events.some(e => e.eventType === 'TRUTH_BREACH_DETECTED')).toBe(true);
      const narration = repo.saveInitialNarration({
        campaignId: camp.id, branchId: branch().id, revisionId: mixed.revision.id,
        content: 'ONLY_SECOND_TRACK_NARRATION', modelId: 'test'
      });
      const onTrack = (seatId: string) => orchestrator.getCampaignView(camp.id, branch().id, 'player', seatId)
        .timeline.find(row => row.revision.id === mixed.revision.id);
      expect(onTrack(p2Seat.id)?.events.map(e => e.eventType)).toContain('TRUTH_BREACH_DETECTED');
      expect.soft(onTrack(p2Seat.id)?.narrations).toHaveLength(0);
      expect(onTrack(p3Seat.id)?.activeNarration?.content).toBe(narration.content);

      const reveal = (clueId: string) => repo.commitCommandAtomic({
        commandId: 'reveal_' + clueId, campaignId: camp.id, branchId: branch().id,
        expectedRevisionId: branch().headRevisionId, seatId: gmSeat.id, actionType: 'REVEAL_CLUE',
        payload: { clueId, title: clueId, summary: '本轮公开线索' }
      });
      reveal('clue_orp_manifest_count');
      expect.soft(() => repo.commitCommandAtomic({
        commandId: 'cross_deduction', campaignId: camp.id, branchId: branch().id,
        expectedRevisionId: branch().headRevisionId, seatId: p2Seat.id, actionType: 'SUBMIT_DEDUCTION',
        payload: { actorId: p2Seat.actorId, clueIds: ['clue_orp_manifest_count', 'clue_orp_tube_capsule'] }
      })).toThrow('包含尚未发现的线索');

      const ancestry = repo.getRevisionAncestry(camp.id, branch().headRevisionId);
      const events = repo.getEventsForRevisions(ancestry.map((r) => r.id));
      const loopNCtx = assembleContext({
        campaign: camp,
        projectedState: postSplitGm.projectedState,
        revisionChain: ancestry,
        allAncestryEvents: events,
        activeNarrationsByRevision: { [mixed.revision.id]: narration },
        loreEntries: repo.getLoreEntries(camp.id),
        characterCard: repo.getCharacter(camp.characterId),
        audience: 'public_narrator',
        purpose: 'narrate',
        tokenLimit: 4096,
        maxOutputTokens: 256,
        asyncRollingSummary: 'CROSS_SLICE_CACHED_SECRET',
        activeLoopSliceId: 'loop_N'
      });
      const loopNText = (loopNCtx.messages as ChatMessage[]).map((m) => m.content).join('\n');
      expect(loopNText).not.toContain('只在次轮切片才能摸到的焊枪残油细节');
      expect(loopNText).not.toContain('CROSS_SLICE_CACHED_SECRET');
      expect.soft(loopNText.includes(narration.content)).toBe(false);

      // Fog-of-War check on guest view: hides gm_only clock, gmAgenda, and unpublished clueVersions
      const guestViewRes = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/state`,
        headers: { 'x-seat-token': join2.token }
      });
      expect(guestViewRes.statusCode).toBe(200);
      const guestBodyText = guestViewRes.body;
      expect(guestBodyText).not.toContain('clk_orp_delphi_purge');
      expect(guestBodyText).not.toContain('其实是被困闰秒锚点变老二十年的纪未明本人');
      expect(guestBodyText).not.toContain('betaSummary');
      const secret = '只在次轮切片才能摸到的焊枪残油细节';
      expect.soft(guestBodyText.includes(secret)).toBe(false);
      expect.soft(JSON.stringify(orchestrator.getCampaignView(camp.id, branch().id, 'player')).includes(secret)).toBe(false);
      expect(JSON.stringify(orchestrator.getCampaignView(camp.id, branch().id, 'player', p3Seat.id))).toContain(secret);
      for (const format of ['markdown', 'html'] as const) {
        expect(orchestrator.exportSessionLog(camp.id, branch().id, 'player', p2Seat.id, format).body).not.toContain(secret);
      }
      expect(join4.seat.actorId).toBe('inv_orp_passenger');
      expect(gmSeat.role).toBe('gm');

      // Archive export & restore parity check
      const archive = exportCampaignArchive(repo, camp.id);
      const imported = importCampaignArchive(repo, archive.bytes);
      const restoredGm = orchestrator.getCampaignView(imported.id, imported.activeBranchId, 'gm');
      expect(restoredGm.projectedState.meta?.loopSlice?.soloPartner?.active).toBe(false);
      expect(restoredGm.projectedState.meta?.blindZone?.sensorOfflineByLocation?.loc_orp_anchor_core).toBe(true);
      expect(Object.keys(restoredGm.projectedState.investigators)).toHaveLength(4);
      expect(JSON.stringify(orchestrator.getCampaignView(imported.id, imported.activeBranchId, 'player'))).not.toContain(secret);
      repo.releaseSeat(camp.id, p3Seat.id);
      const partnerActive = () => orchestrator.getCampaignView(camp.id, branch().id, 'gm').projectedState.meta?.loopSlice?.soloPartner?.active;
      expect(partnerActive()).toBe(false);
      repo.releaseSeat(camp.id, p4Seat.id);
      expect(partnerActive()).toBe(true);
    } finally {
      await app.close();
    }
  });
});
