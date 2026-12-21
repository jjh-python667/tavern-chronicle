import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';

const SECRET = '旧录音带压在楼梯间第三级踏板下面。';
const dirs: string[] = [];
afterEach(() => { while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true }); });
const dbPath = () => {
  const dir = mkdtempSync(join(tmpdir(), 'v15-'));
  dirs.push(dir);
  return join(dir, 't.db');
};

function frames(raw: string) {
  return raw.split(/\r?\n\r?\n/).filter((block) => block.trim()).map((block) => {
    let event = 'message';
    let data = '{}';
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      if (line.startsWith('data:')) data = line.slice(5).trim();
    }
    return { event, data: JSON.parse(data) as { revision?: { id: string } } };
  });
}

describe('v1.5 darkness, negotiation, and archive compatibility', () => {
  it('penalizes sight in the dark, then clears it with a light, and keeps an untrusted secret hidden', async () => {
    const { app, repo } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ d100Results: [20, 20, 20, 20], notationTotals: [2, 2] })
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const actorId = repo.getSeats(camp.id).find((seat) => seat.role === 'player')!.actorId!;
      const turn = async (actionType: string, payload: Record<string, unknown>, seatRole?: 'gm') => {
        const branch = repo.getBranch(camp.activeBranchId)!;
        const res = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${camp.id}/turns`,
          payload: { branchId: branch.id, expectedRevisionId: branch.headRevisionId, directCommand: { actionType, ...(seatRole ? { seatRole } : {}), payload } }
        });
        expect(res.statusCode, res.body).toBe(200);
        return res;
      };
      await turn('DRAW_DESTINY', { actorId, cardId: 'coc_dest_powercut' }, 'gm');
      const dark = await turn('ATTEMPT_CHECK', { actorId, skillName: '侦查', reason: '在黑里找路' });
      const darkEvents = repo.getEventsForRevisions([frames(dark.body).find((frame) => frame.event === 'adjudicated')!.data.revision!.id]);
      expect(darkEvents.some((event) => event.eventType === 'SKILL_CHECK_RESOLVED' && event.payload.darknessPenalty === true)).toBe(true);
      await turn('USE_ITEM', { actorId, itemName: '强光手电', targetActorId: actorId });
      const lit = repo.reconstructStateAtRevision(camp, repo.getBranch(camp.activeBranchId)!.headRevisionId).state;
      expect(lit.sceneDarkness).toBe(false);
      expect(lit.illuminated).toBe(true);
      const room = repo.getCampaignRoom(camp.id);
      const seat = repo.getSeats(camp.id).find((item) => item.role === 'player' && !item.claimedBy)!;
      const joined = await app.inject({ method: 'POST', url: '/api/rooms/join', payload: { roomCode: room.roomCode, playerName: '同学', seatId: seat.id } });
      const token = joined.json().token as string;
      const before = await app.inject({ url: `/api/campaigns/${camp.id}/state?audience=player`, headers: { 'x-seat-token': token } });
      expect(before.body).not.toContain(SECRET);
      await turn('ATTEMPT_CHECK', { actorId, skillName: '侦查', npcId: 'npc_suqing', reason: '向苏晴问一句' });
      await turn('ATTEMPT_CHECK', { actorId, skillName: '侦查', npcId: 'npc_suqing', reason: '再问一句' });
      const mid = await app.inject({ url: `/api/campaigns/${camp.id}/state?audience=player`, headers: { 'x-seat-token': token } });
      expect(mid.body).not.toContain(SECRET);
      await turn('ATTEMPT_CHECK', { actorId, skillName: '侦查', npcId: 'npc_suqing', reason: '第三次把话说明白' });
      const after = await app.inject({ url: `/api/campaigns/${camp.id}/state?audience=player`, headers: { 'x-seat-token': token } });
      expect(after.body).toContain(SECRET);
      const head = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const beforeSwipe = repo.getEventsForRevisions([head]).map((event) => event.eventType);
      const swipe = await app.inject({ method: 'POST', url: `/api/campaigns/${camp.id}/revisions/${head}/swipe`, payload: { branchId: camp.activeBranchId } });
      expect(swipe.statusCode, swipe.body).toBe(200);
      expect(repo.getEventsForRevisions([head]).map((event) => event.eventType)).toEqual(beforeSwipe);
      const still = repo.reconstructStateAtRevision(camp, head).state;
      expect(still.npcTracks?.find((npc) => npc.id === 'npc_suqing')?.attitude).toBe('friendly');

      const branchId = camp.activeBranchId;
      const forkFrom = repo.getBranch(branchId)!.headRevisionId;
      const fork = repo.forkBranch({ campaignId: camp.id, sourceBranchId: branchId, fromRevisionId: forkFrom, name: '另一条交涉' });
      const forkState = repo.reconstructStateAtRevision(camp, fork.headRevisionId).state;
      expect(forkState.npcTracks?.find((npc) => npc.id === 'npc_suqing')?.attitude).toBe('friendly');
      expect(forkState.sceneDarkness).toBe(false);

      const root = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const archived = exportCampaignArchive(repo, camp.id);
      const envelope = JSON.parse(gunzipSync(archived.bytes).toString('utf8')) as { payloadJson: string; sha256: string };
      const payload = JSON.parse(envelope.payloadJson) as { snapshots: Array<{ state_json: string }> };
      for (const snap of payload.snapshots) {
        const parsed = JSON.parse(snap.state_json) as { sceneDarkness?: unknown; failureStreak?: unknown };
        delete parsed.sceneDarkness;
        delete parsed.failureStreak;
        snap.state_json = JSON.stringify(parsed);
      }
      const payloadJson = JSON.stringify(payload);
      envelope.payloadJson = payloadJson;
      envelope.sha256 = createHash('sha256').update(payloadJson).digest('hex');
      const imported = importCampaignArchive(repo, gzipSync(Buffer.from(JSON.stringify(envelope))));
      expect(imported.id).not.toBe(camp.id);
      const spoken = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${imported.id}/turns`,
        payload: {
          branchId: repo.getCampaign(imported.id)!.activeBranchId,
          expectedRevisionId: repo.getBranch(repo.getCampaign(imported.id)!.activeBranchId)!.headRevisionId,
          directCommand: { actionType: 'SPEAK', payload: { text: '旧档还能说话。' } }
        }
      });
      expect(spoken.statusCode, spoken.body).toBe(200);
      expect(root).toBeTruthy();
    } finally {
      await app.close();
    }
  });
});
