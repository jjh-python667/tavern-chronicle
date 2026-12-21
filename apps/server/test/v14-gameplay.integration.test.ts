import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';
import { MockLlmAdapter } from '../src/llm/mock.js';

const SECRET_HINT = '旧录音带压在楼梯间第三级踏板下面。';
const SECRET_ANSWER = '周屿十点拿走备用钥匙';
const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function dbPath() {
  const dir = mkdtempSync(join(tmpdir(), 'v14-play-'));
  tempDirs.push(dir);
  return join(dir, 'test.db');
}

function frames(raw: string) {
  return raw.split(/\r?\n\r?\n/).filter((block) => block.trim()).map((block) => {
    let event = 'message';
    let data = '{}';
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      if (line.startsWith('data:')) data = line.slice(5).trim();
    }
    return { event, data: JSON.parse(data) as Record<string, unknown> };
  });
}

function connect(url: string) {
  const messages: Array<Record<string, unknown>> = [];
  const waiters = new Set<() => void>();
  const ws = new WebSocket(url);
  ws.addEventListener('message', (ev) => {
    messages.push(JSON.parse(String(ev.data)) as Record<string, unknown>);
    for (const wake of waiters) wake();
  });
  return new Promise<{ messages: Array<Record<string, unknown>>; waitFor: (pred: (msg: Record<string, unknown>) => boolean) => Promise<Record<string, unknown>>; close: () => void }>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`ws timeout ${url}`)), 8000);
    ws.addEventListener('open', () => {
      clearTimeout(timer);
      resolve({
        messages,
        waitFor: (pred) => new Promise((done, fail) => {
          const found = messages.find(pred);
          if (found) return done(found);
          const timeout = setTimeout(() => fail(new Error('ws message timeout')), 8000);
          const check = () => {
            const hit = messages.find(pred);
            if (!hit) return;
            clearTimeout(timeout);
            waiters.delete(check);
            done(hit);
          };
          waiters.add(check);
        }),
        close: () => ws.close()
      });
    });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('ws error'));
    });
  });
}

describe('v1.4 item and deduction idempotency, fork, and fog of war', () => {
  it('does not double-spend an item or a deduction when the same action id is repeated or reused in another room', async () => {
    const { app, repo } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ notationTotals: [2, 2, 2, 2], d100Results: [30] })
    });
    try {
      const campA = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm', name: '房间甲' });
      const campB = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm', name: '房间乙' });
      const actorA = repo.getSeats(campA.id).find((seat) => seat.role === 'player')!.actorId!;
      const actorB = repo.getSeats(campB.id).find((seat) => seat.role === 'player')!.actorId!;
      const bandage = (id: string) => repo.reconstructStateAtRevision(repo.getCampaign(id)!, repo.getBranch(repo.getCampaign(id)!.activeBranchId)!.headRevisionId).state.investigators[id === campA.id ? actorA : actorB].gear?.find((item) => item.name === '急救绷带');

      const use = (campId: string, actorId: string, actionId: string, expectedRevisionId: string) => app.inject({
        method: 'POST',
        url: `/api/campaigns/${campId}/turns`,
        payload: {
          branchId: repo.getCampaign(campId)!.activeBranchId,
          expectedRevisionId,
          action_id: actionId,
          directCommand: { actionType: 'USE_ITEM', payload: { actorId, itemName: '急救绷带', targetActorId: actorId } }
        }
      });

      const wound = async (campId: string, actorId: string) => {
        const camp = repo.getCampaign(campId)!;
        const branch = repo.getBranch(camp.activeBranchId)!;
        const hurt = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campId}/turns`,
          payload: {
            branchId: branch.id,
            expectedRevisionId: branch.headRevisionId,
            directCommand: { actionType: 'ADJUST_STAT', seatRole: 'gm', payload: { actorId, stat: 'hp', delta: -3, reason: '先受伤再包扎' } }
          }
        });
        expect(hurt.statusCode, hurt.body).toBe(200);
      };
      await wound(campA.id, actorA);
      await wound(campB.id, actorB);
      const headA = repo.getBranch(campA.activeBranchId)!.headRevisionId;
      const first = await use(campA.id, actorA, 'same-item', headA);
      const second = await use(campA.id, actorA, 'same-item', headA);
      expect(first.statusCode, first.body).toBe(200);
      expect(second.statusCode, second.body).toBe(200);
      const rev1 = frames(first.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const rev2 = frames(second.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      expect(rev2.id).toBe(rev1.id);
      expect(bandage(campA.id)?.uses).toBe(1);

      const headB = repo.getBranch(campB.activeBranchId)!.headRevisionId;
      const other = await use(campB.id, actorB, 'same-item', headB);
      expect(other.statusCode, other.body).toBe(200);
      expect(bandage(campB.id)?.uses).toBe(1);

      const reveal = async (clueId: string, title: string) => app.inject({
        method: 'POST',
        url: `/api/campaigns/${campA.id}/turns`,
        payload: {
          branchId: campA.activeBranchId,
          expectedRevisionId: repo.getBranch(campA.activeBranchId)!.headRevisionId,
          directCommand: { actionType: 'REVEAL_CLUE', seatRole: 'gm', payload: { clueId, title, summary: '已经摆在桌上的记录' } }
        }
      });
      expect((await reveal('clue_guard_log', '登记簿')).statusCode).toBe(200);
      expect((await reveal('clue_tape_warning', '封条')).statusCode).toBe(200);
      const dedHead = repo.getBranch(campA.activeBranchId)!.headRevisionId;
      const body = {
        branchId: campA.activeBranchId,
        expectedRevisionId: dedHead,
        action_id: 'same-deduction',
        directCommand: { actionType: 'SUBMIT_DEDUCTION', payload: { actorId: actorA, clueIds: ['clue_tape_warning', 'clue_guard_log'], guess: '同一晚' } }
      };
      const solved = await app.inject({ method: 'POST', url: `/api/campaigns/${campA.id}/turns`, payload: body });
      const solvedAgain = await app.inject({ method: 'POST', url: `/api/campaigns/${campA.id}/turns`, payload: body });
      expect(solved.statusCode, solved.body).toBe(200);
      expect(solvedAgain.statusCode, solvedAgain.body).toBe(200);
      const dedRev = frames(solved.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const dedRev2 = frames(solvedAgain.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      expect(dedRev2.id).toBe(dedRev.id);
      const after = repo.reconstructStateAtRevision(repo.getCampaign(campA.id)!, dedRev.id).state;
      expect(after.momentum).toBe(1);
      expect(after.solvedDeductionIds).toEqual(['ded_midnight_key']);
    } finally {
      await app.close();
    }
  });

  it('keeps a swipe from re-spending items or re-judging a deduction, and lets a fork choose another route', async () => {
    const narrator = new MockLlmAdapter();
    const { app, repo } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ notationTotals: [2, 2], d100Results: [25] }),
      adapterOverride: { narrator, gmIntent: narrator }
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const actorId = repo.getSeats(camp.id).find((seat) => seat.role === 'player')!.actorId!;
      const branchId = camp.activeBranchId;
      const wound = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: { actionType: 'ADJUST_STAT', seatRole: 'gm', payload: { actorId, stat: 'hp', delta: -3, reason: '先受伤再包扎' } }
        }
      });
      expect(wound.statusCode, wound.body).toBe(200);
      const before = repo.getBranch(branchId)!.headRevisionId;
      const used = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: before,
          directCommand: { actionType: 'USE_ITEM', payload: { actorId, itemName: '急救绷带', targetActorId: actorId } }
        }
      });
      expect(used.statusCode, used.body).toBe(200);
      const itemRev = frames(used.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const swiped = await app.inject({ method: 'POST', url: `/api/campaigns/${camp.id}/revisions/${itemRev.id}/swipe`, payload: { branchId } });
      expect(swiped.statusCode, swiped.body).toBe(200);
      const events = repo.getEventsForRevisions([itemRev.id]);
      expect(events.filter((event) => event.eventType === 'ITEM_USED')).toHaveLength(1);
      expect(repo.reconstructStateAtRevision(camp, itemRev.id).state.investigators[actorId].gear?.find((item) => item.name === '急救绷带')?.uses).toBe(1);

      const fork = repo.forkBranch({ campaignId: camp.id, sourceBranchId: branchId, fromRevisionId: before, name: '另一条路' });
      const forkState = repo.reconstructStateAtRevision(camp, fork.headRevisionId).state;
      expect(forkState.investigators[actorId].gear?.find((item) => item.name === '急救绷带')?.uses).toBe(2);
      const otherItem = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: fork.id,
          expectedRevisionId: fork.headRevisionId,
          directCommand: { actionType: 'USE_ITEM', payload: { actorId, itemName: '强光手电', targetActorId: actorId } }
        }
      });
      expect(otherItem.statusCode, otherItem.body).toBe(200);
      expect(repo.reconstructStateAtRevision(camp, itemRev.id).state.investigators[actorId].gear?.find((item) => item.name === '强光手电')?.uses).toBe(3);
      const forkHead = repo.getBranch(fork.id)!.headRevisionId;
      expect(repo.reconstructStateAtRevision(camp, forkHead).state.investigators[actorId].gear?.find((item) => item.name === '强光手电')?.uses).toBe(2);
      expect(repo.reconstructStateAtRevision(camp, forkHead).state.solvedDeductionIds ?? []).toEqual([]);
    } finally {
      await app.close();
    }
  });

  it('keeps unsolved answers and wary npc secrets out of the guest frames, replay, snapshot, recap, and archive', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ d100Results: [40], notationTotals: [1] })
    });
    let guest: Awaited<ReturnType<typeof connect>> | undefined;
    let guestAgain: Awaited<ReturnType<typeof connect>> | undefined;
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const room = repo.getCampaignRoom(camp.id);
      const seat = repo.getSeats(camp.id).find((item) => item.role === 'player' && !item.claimedBy)!;
      const joined = await app.inject({ method: 'POST', url: '/api/rooms/join', payload: { roomCode: room.roomCode, playerName: '同学', seatId: seat.id } });
      const token = joined.json().token as string;
      const address = await app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/, 'ws');
      guest = await connect(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${token}`);
      const hello = await guest.waitFor((msg) => msg.type === 'sync_hello');
      const seen = Number(hello.room_seq);
      const epoch = String(hello.room_epoch);
      const spoken = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: repo.getBranch(camp.activeBranchId)!.headRevisionId,
          directCommand: { actionType: 'SPEAK', payload: { actorId: seat.actorId, text: '我先看登记簿。' } }
        }
      });
      expect(spoken.statusCode, spoken.body).toBe(200);
      await guest.waitFor((msg) => msg.type === 'turn_adjudicated' || msg.type === 'head_updated');
      expect(JSON.stringify(guest.messages)).not.toContain(SECRET_HINT);
      expect(JSON.stringify(guest.messages)).not.toContain(SECRET_ANSWER);
      guest.close();
      guestAgain = await connect(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${token}&last_seen_seq=${seen}&room_epoch=${epoch}`);
      await guestAgain.waitFor((msg) => msg.type === 'sync_caught_up');
      expect(JSON.stringify(guestAgain.messages)).not.toContain(SECRET_HINT);
      expect(JSON.stringify(guestAgain.messages)).not.toContain(SECRET_ANSWER);

      const playerState = await app.inject({ url: `/api/campaigns/${camp.id}/state?audience=player`, headers: { 'x-seat-token': token } });
      expect(playerState.body).not.toContain(SECRET_HINT);
      expect(playerState.body).not.toContain(SECRET_ANSWER);
      const gmState = await app.inject({ url: `/api/campaigns/${camp.id}/state?audience=gm` });
      expect(gmState.body).toContain(SECRET_HINT);
      expect(gmState.body).toContain(SECRET_ANSWER);

      const report = await app.inject({ url: `/api/campaigns/${camp.id}/export-log?format=markdown&audience=player`, headers: { 'x-seat-token': token } });
      expect(report.body).not.toContain(SECRET_HINT);
      expect(report.body).not.toContain(SECRET_ANSWER);

      const restored = importCampaignArchive(repo, exportCampaignArchive(repo, camp.id).bytes);
      const restoredSeat = repo.getSeats(restored.id).find((item) => item.role === 'player')!;
      const restoredPlayer = JSON.stringify(orchestrator.getCampaignView(restored.id, undefined, 'player', restoredSeat.id));
      expect(restoredPlayer).not.toContain(SECRET_HINT);
      expect(restoredPlayer).not.toContain(SECRET_ANSWER);
      expect(JSON.stringify(orchestrator.getCampaignView(restored.id, undefined, 'gm'))).toContain(SECRET_HINT);
    } finally {
      guest?.close();
      guestAgain?.close();
      await app.close();
    }
  });

  it('loads a historical snapshot and archive that omit the v1.4 fields', async () => {
    const { app, repo } = await createServerApp({ dbPath: dbPath(), rng: new FixedDiceSource({ d100Results: [22] }) });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const root = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const state = repo.reconstructStateAtRevision(camp, root).state;
      delete state.deductions;
      delete state.solvedDeductionIds;
      delete state.illuminated;
      for (const row of Object.values(state.investigators)) {
        delete row.gear;
        delete row.pendingBonusDie;
      }
      repo.db.prepare('UPDATE snapshots SET state_json = ? WHERE revision_id = ?').run(JSON.stringify(state), root);
      const played = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: root,
          directCommand: { actionType: 'SPEAK', payload: { text: '旧档也能开口。' } }
        }
      });
      expect(played.statusCode, played.body).toBe(200);

      const archived = exportCampaignArchive(repo, camp.id);
      const envelope = JSON.parse(gunzipSync(archived.bytes).toString('utf8')) as { payloadJson: string; sha256: string };
      const payload = JSON.parse(envelope.payloadJson) as { snapshots: Array<{ state_json: string }> };
      for (const snap of payload.snapshots) {
        const parsed = JSON.parse(snap.state_json) as { deductions?: unknown; investigators?: Record<string, { gear?: unknown }> };
        delete parsed.deductions;
        for (const row of Object.values(parsed.investigators ?? {})) delete row.gear;
        snap.state_json = JSON.stringify(parsed);
      }
      const payloadJson = JSON.stringify(payload);
      envelope.payloadJson = payloadJson;
      envelope.sha256 = createHash('sha256').update(payloadJson).digest('hex');
      const imported = importCampaignArchive(repo, gzipSync(Buffer.from(JSON.stringify(envelope))));
      expect(repo.getCampaign(imported.id)?.name).toBeTruthy();
    } finally {
      await app.close();
    }
  });
});
