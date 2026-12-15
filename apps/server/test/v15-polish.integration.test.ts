import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function dbPath() {
  const dir = mkdtempSync(join(tmpdir(), 'v15-polish-'));
  tempDirs.push(dir);
  return join(dir, 'test.db');
}

describe('v1.5 server darkness, NPC social unlock, pace settings, and archive parity', () => {
  it('runs darkness -> flashlight clear and NPC social unlock with guest fog isolation & archive round-trip', async () => {
    const rng = new FixedDiceSource({ d100Results: [20, 15, 25], notationTotals: [1, 1, 1] });
    const { app, repo } = await createServerApp({ dbPath: dbPath(), rng });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const branchId = camp.activeBranchId;
      const room = repo.getCampaignRoom(camp.id);
      const roomCode = room.roomCode;
      const seats = repo.getSeats(camp.id);
      const playerSeat = seats.find((s) => s.role === 'player' && s.actorId && !s.claimedBy)!;
      const joined = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, seatId: playerSeat.id, playerName: '阿默' }
      });
      expect(joined.statusCode).toBe(200);
      const token = (joined.json() as { token: string }).token;

      // Before social breakthrough, guest cannot see Su Qing's secretHint
      const beforeView = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/state`,
        headers: { 'x-seat-token': token }
      });
      expect(beforeView.statusCode).toBe(200);
      expect(beforeView.body).not.toContain('第三级踏板');

      // GM triggers powercut destiny -> sceneDarkness becomes true
      const cut = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'DRAW_DESTINY',
            seatRole: 'gm',
            payload: { actorId: playerSeat.actorId, cardId: 'coc_dest_powercut' }
          }
        }
      });
      expect(cut.statusCode, cut.body).toBe(200);
      const darkState = repo.reconstructStateAtRevision(camp, repo.getBranch(branchId)!.headRevisionId).state;
      expect(darkState.sceneDarkness).toBe(true);

      // Player uses flashlight item -> clears darkness & gains momentum
      const lightGear = darkState.investigators[playerSeat.actorId!].gear?.find((g) => g.effect.type === 'clear_darkness');
      expect(lightGear).toBeTruthy();
      const lit = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        headers: { 'x-seat-token': token },
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          action_id: 'v15-light-once',
          directCommand: {
            actionType: 'USE_ITEM',
            payload: { actorId: playerSeat.actorId, itemId: lightGear!.id }
          }
        }
      });
      expect(lit.statusCode, lit.body).toBe(200);
      const afterLight = repo.reconstructStateAtRevision(camp, repo.getBranch(branchId)!.headRevisionId).state;
      expect(afterLight.sceneDarkness).toBe(false);
      expect(afterLight.illuminated).toBe(true);

      // Two hard successes against Su Qing promote wary -> neutral -> friendly and unlock secretHint for guest!
      for (let step = 0; step < 2; step++) {
        const talk = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${camp.id}/turns`,
          headers: { 'x-seat-token': token },
          payload: {
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            directCommand: {
              actionType: 'ATTEMPT_CHECK',
              payload: { actorId: playerSeat.actorId, skillName: '侦查', npcId: 'npc_suqing', reason: '观察苏晴微表情并安抚' }
            }
          }
        });
        expect(talk.statusCode, talk.body).toBe(200);
      }

      const afterView = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/state`,
        headers: { 'x-seat-token': token }
      });
      expect(afterView.statusCode).toBe(200);
      expect(afterView.body).toContain('第三级踏板');
      expect(afterView.body).not.toContain('隐瞒自己曾参与');

      // Narration pace/tone settings persist cleanly
      const savedSettings = await app.inject({
        method: 'PUT',
        url: '/api/settings',
        payload: {
          ...repo.getSettings(),
          narrationLength: 'concise',
          narrationTone: 'lighthearted'
        }
      });
      expect(savedSettings.statusCode, savedSettings.body).toBe(200);
      expect(repo.getSettings().narrationLength).toBe('concise');
      expect(repo.getSettings().narrationTone).toBe('lighthearted');

      // Full .trpgarchive export & restore preserves new WorldState fields cleanly
      const archive = exportCampaignArchive(repo, camp.id);
      const restored = importCampaignArchive(repo, archive.bytes);
      const restoredBranch = repo.getBranch(restored.activeBranchId)!;
      const restoredState = repo.reconstructStateAtRevision(restored, restoredBranch.headRevisionId).state;
      expect(restoredState.npcTracks?.find((n) => n.id === 'npc_suqing')?.attitude).toBe('friendly');
      expect(restoredState.npcTrustAdvances?.npc_suqing).toBe(2);
      expect(restoredState.illuminated).toBe(true);
    } finally {
      await app.close();
    }
  });
});
