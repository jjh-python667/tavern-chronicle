import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404, formatAuthoritativeStateLedger } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';
import { MockLlmAdapter } from '../src/llm/mock.js';

const SECRET = '镜里多了一张脸';
const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function dbPath() {
  const dir = mkdtempSync(join(tmpdir(), 'v13-destiny-'));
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

interface SocketLog {
  messages: Array<Record<string, unknown>>;
  waitFor: (pred: (msg: Record<string, unknown>) => boolean) => Promise<Record<string, unknown>>;
  close: () => void;
}

function connect(url: string): Promise<SocketLog> {
  const messages: Array<Record<string, unknown>> = [];
  const waiters = new Set<() => void>();
  const ws = new WebSocket(url);
  ws.addEventListener('message', (ev) => {
    messages.push(JSON.parse(String(ev.data)) as Record<string, unknown>);
    for (const wake of waiters) wake();
  });
  return new Promise((resolve, reject) => {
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

describe('v1.3 server destiny idempotency, swipe, fork, and gm_only isolation', () => {
  it('keeps action_id idempotent inside a room and independent across rooms', async () => {
    const rng = new FixedDiceSource({ notationTotals: [1, 1, 1, 1], d100Results: [15] });
    const { app, repo } = await createServerApp({ dbPath: dbPath(), rng });
    try {
      const campA = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm', name: '房间甲' });
      const campB = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm', name: '房间乙' });
      const actorA = repo.getSeats(campA.id).find((seat) => seat.role === 'player')!.actorId!;
      const actorB = repo.getSeats(campB.id).find((seat) => seat.role === 'player')!.actorId!;

      const spend = async (campId: string, actorId: string, actionId: string, expectedRevisionId?: string) => {
        const camp = repo.getCampaign(campId)!;
        const branch = repo.getBranch(camp.activeBranchId)!;
        return app.inject({
          method: 'POST',
          url: `/api/campaigns/${campId}/turns`,
          payload: {
            branchId: branch.id,
            expectedRevisionId: expectedRevisionId ?? branch.headRevisionId,
            action_id: actionId,
            directCommand: {
              actionType: 'SPEND_MOMENTUM',
              payload: { actorId, purpose: '下一次检定获得奖励骰' }
            }
          }
        });
      };

      for (const [camp, actorId] of [[campA, actorA], [campB, actorB]] as const) {
        const granted = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${camp.id}/turns`,
          payload: {
            branchId: camp.activeBranchId,
            expectedRevisionId: repo.getBranch(camp.activeBranchId)!.headRevisionId,
            directCommand: { actionType: 'DRAW_DESTINY', seatRole: 'gm', payload: { actorId, cardId: 'coc_dest_insight' } }
          }
        });
        expect(granted.statusCode, granted.body).toBe(200);
      }

      const headA = repo.getBranch(repo.getCampaign(campA.id)!.activeBranchId)!.headRevisionId;
      const first = await spend(campA.id, actorA, 'same-spend', headA);
      const second = await spend(campA.id, actorA, 'same-spend', headA);
      expect(first.statusCode, first.body).toBe(200);
      expect(second.statusCode, second.body).toBe(200);
      const rev1 = frames(first.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const rev2 = frames(second.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      expect(rev2.id).toBe(rev1.id);
      expect(repo.reconstructStateAtRevision(repo.getCampaign(campA.id)!, rev1.id).state.momentum).toBe(0);

      const other = await spend(campB.id, actorB, 'same-spend');
      expect(other.statusCode, other.body).toBe(200);
      expect(repo.reconstructStateAtRevision(repo.getCampaign(campB.id)!, repo.getBranch(repo.getCampaign(campB.id)!.activeBranchId)!.headRevisionId).state.momentum).toBe(0);

      const luckHead = repo.getBranch(repo.getCampaign(campA.id)!.activeBranchId)!.headRevisionId;
      const drawn = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campA.id}/turns`,
        payload: {
          branchId: repo.getCampaign(campA.id)!.activeBranchId,
          expectedRevisionId: luckHead,
          directCommand: { actionType: 'DRAW_DESTINY', seatRole: 'gm', payload: { actorId: actorA, cardId: 'coc_dest_hearth' } }
        }
      });
      expect(drawn.statusCode, drawn.body).toBe(200);
      const beforeLuck = repo.reconstructStateAtRevision(repo.getCampaign(campA.id)!, repo.getBranch(repo.getCampaign(campA.id)!.activeBranchId)!.headRevisionId).state.investigators[actorA].luck;
      const openHead = repo.getBranch(repo.getCampaign(campA.id)!.activeBranchId)!.headRevisionId;
      const body = {
        branchId: repo.getCampaign(campA.id)!.activeBranchId,
        expectedRevisionId: openHead,
        action_id: 'redraw-once',
        directCommand: { actionType: 'INTERVENE_DESTINY', payload: { payWith: 'luck', actorId: actorA } }
      };
      const redraw = await app.inject({ method: 'POST', url: `/api/campaigns/${campA.id}/turns`, payload: body });
      const redrawAgain = await app.inject({ method: 'POST', url: `/api/campaigns/${campA.id}/turns`, payload: body });
      expect(redraw.statusCode, redraw.body).toBe(200);
      expect(redrawAgain.statusCode, redrawAgain.body).toBe(200);
      const luckRev = frames(redraw.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const luckRev2 = frames(redrawAgain.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      expect(luckRev2.id).toBe(luckRev.id);
      expect(repo.reconstructStateAtRevision(repo.getCampaign(campA.id)!, luckRev.id).state.investigators[actorA].luck).toBe(beforeLuck - 5);
    } finally {
      await app.close();
    }
  });

  it('locks dice faces and the destiny card across Swipe, and lets Fork pick another resolution', async () => {
    const { app, repo } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ d100Results: [42, 42], notationTotals: [3, 1] })
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const actorId = repo.getSeats(camp.id).find((seat) => seat.role === 'player')!.actorId!;
      const branchId = camp.activeBranchId;
      const checked = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: { actionType: 'ATTEMPT_CHECK', payload: { actorId, skillName: '侦查', reason: '调查门锁' } }
        }
      });
      expect(checked.statusCode, checked.body).toBe(200);
      const checkRev = frames(checked.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const rollBefore = repo.getEventsForRevisions([checkRev.id])[0].payload.roll;
      const swiped = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/revisions/${checkRev.id}/swipe`,
        payload: { branchId }
      });
      expect(swiped.statusCode, swiped.body).toBe(200);
      expect(repo.getEventsForRevisions([checkRev.id])[0].payload.roll).toBe(rollBefore);
      expect(repo.getNarrationsForRevision(checkRev.id).length).toBeGreaterThan(1);

      const drawn = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: { actionType: 'DRAW_DESTINY', seatRole: 'gm', payload: { actorId, cardId: 'coc_dest_hearth' } }
        }
      });
      const drawRev = frames(drawn.body).find((frame) => frame.event === 'adjudicated')!.data.revision as { id: string };
      const cardBefore = repo.getEventsForRevisions([drawRev.id]).find((event) => event.eventType === 'DESTINY_CARD_DRAWN')!.payload.cardId;
      const cardSwipe = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/revisions/${drawRev.id}/swipe`,
        payload: { branchId }
      });
      expect(cardSwipe.statusCode, cardSwipe.body).toBe(200);
      expect(repo.getEventsForRevisions([drawRev.id]).find((event) => event.eventType === 'DESTINY_CARD_DRAWN')!.payload.cardId).toBe(cardBefore);

      const parent = repo.getRevision(drawRev.id)!.parentRevisionId!;
      const fork = repo.forkBranch({ campaignId: camp.id, sourceBranchId: branchId, fromRevisionId: drawRev.id, name: '另一条选择' });
      const secret = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: fork.id,
          expectedRevisionId: fork.headRevisionId,
          directCommand: { actionType: 'RESOLVE_DESTINY_CHOICE', payload: { choiceId: 'share_secret', actorId } }
        }
      });
      expect(secret.statusCode, secret.body).toBe(200);
      repo.switchBranch(camp.id, branchId);
      const wound = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: { actionType: 'RESOLVE_DESTINY_CHOICE', payload: { choiceId: 'share_wound', actorId } }
        }
      });
      expect(wound.statusCode, wound.body).toBe(200);
      const mainChoice = repo.getEventsForRevisions([repo.getBranch(branchId)!.headRevisionId]).find((event) => event.eventType === 'DESTINY_CHOICE_RESOLVED')!;
      const forkChoice = repo.getEventsForRevisions([repo.getBranch(fork.id)!.headRevisionId]).find((event) => event.eventType === 'DESTINY_CHOICE_RESOLVED')!;
      expect(mainChoice.payload.choiceId).toBe('share_wound');
      expect(forkChoice.payload.choiceId).toBe('share_secret');
      expect(repo.reconstructStateAtRevision(repo.getCampaign(camp.id)!, repo.getBranch(branchId)!.headRevisionId).state.openDestiny).toBeNull();
      expect(repo.getRevision(drawRev.id)!.parentRevisionId).toBe(parent);
    } finally {
      await app.close();
    }
  });

  it('keeps a gm_only destiny card out of live frames, catch-up, snapshots, the public ledger, the battle report, and player archive restore', async () => {
    const narrator = new MockLlmAdapter();
    const narration = vi.spyOn(narrator, 'streamNarration');
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ d100Results: [37], notationTotals: [1, 1] }),
      adapterOverride: { narrator, gmIntent: narrator }
    });
    let guest: SocketLog | undefined;
    let guestAgain: SocketLog | undefined;
    let host: SocketLog | undefined;
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const room = repo.getCampaignRoom(camp.id);
      const seat = repo.getSeats(camp.id).find((item) => item.role === 'player' && !item.claimedBy)!;
      const joined = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '同学', seatId: seat.id }
      });
      const token = joined.json().token as string;
      const address = await app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/, 'ws');
      host = await connect(`${wsBase}/api/campaigns/${camp.id}/ws?audience=gm`);
      guest = await connect(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${token}`);
      const hello = await guest.waitFor((msg) => msg.type === 'sync_hello');
      const seen = Number(hello.room_seq);
      const epoch = String(hello.room_epoch);

      const hidden = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: repo.getBranch(camp.activeBranchId)!.headRevisionId,
          directCommand: { actionType: 'DRAW_DESTINY', seatRole: 'gm', payload: { actorId: seat.actorId, cardId: 'coc_dest_mirror', visibility: 'gm_only' } }
        }
      });
      expect(hidden.statusCode, hidden.body).toBe(200);
      await host.waitFor((msg) => msg.type === 'turn_adjudicated' && JSON.stringify(msg).includes(SECRET));
      await guest.waitFor((msg) => msg.type === 'turn_adjudicated' || msg.type === 'head_updated');
      expect(JSON.stringify(guest.messages)).not.toContain(SECRET);
      expect(JSON.stringify(guest.messages)).not.toContain('coc_dest_mirror');

      guest.close();
      guestAgain = await connect(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${token}&last_seen_seq=${seen}&room_epoch=${epoch}`);
      await guestAgain.waitFor((msg) => msg.type === 'sync_caught_up');
      expect(JSON.stringify(guestAgain.messages.filter((msg) => msg.replay === true))).not.toContain(SECRET);

      const playerState = await app.inject({
        url: `/api/campaigns/${camp.id}/state?audience=player`,
        headers: { 'x-seat-token': token }
      });
      expect(playerState.body).not.toContain(SECRET);
      expect(playerState.body).not.toContain('穿衣镜');
      const gmState = await app.inject({ url: `/api/campaigns/${camp.id}/state?audience=gm` });
      expect(gmState.body).toContain(SECRET);

      const follow = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        headers: { 'x-seat-token': token },
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: repo.getBranch(camp.activeBranchId)!.headRevisionId,
          input: '/rc 侦查'
        }
      });
      expect(follow.statusCode, follow.body).toBe(200);
      const prompt = JSON.stringify(narration.mock.calls.at(-1)?.[0]);
      expect(prompt).not.toContain(SECRET);
      const projected = orchestrator.getCampaignView(camp.id, undefined, 'player', seat.id).projectedState;
      expect(formatAuthoritativeStateLedger(projected, 'public_narrator', seat.id)).not.toContain(SECRET);

      const report = await app.inject({
        url: `/api/campaigns/${camp.id}/export-log?format=markdown&audience=player`,
        headers: { 'x-seat-token': token }
      });
      expect(report.statusCode).toBe(200);
      expect(report.body).not.toContain(SECRET);
      const gmReport = await app.inject({ url: `/api/campaigns/${camp.id}/export-log?format=html&audience=gm` });
      expect(gmReport.body).toContain(SECRET);

      const denied = await app.inject({ url: `/api/campaigns/${camp.id}/archive`, headers: { 'x-seat-token': token } });
      expect(denied.statusCode).toBe(403);
      const restored = importCampaignArchive(repo, exportCampaignArchive(repo, camp.id).bytes);
      const restoredPlayer = JSON.stringify(orchestrator.getCampaignView(restored.id, undefined, 'player', repo.getSeats(restored.id).find((item) => item.role === 'player')!.id));
      expect(restoredPlayer).not.toContain(SECRET);
      expect(JSON.stringify(orchestrator.getCampaignView(restored.id, undefined, 'gm'))).toContain(SECRET);
    } finally {
      guest?.close();
      guestAgain?.close();
      host?.close();
      await app.close();
    }
  });

  it('loads a historical snapshot and archive that omit the new v1.3 fields', async () => {
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: dbPath(),
      rng: new FixedDiceSource({ d100Results: [22] })
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'human_gm' });
      const root = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const state = repo.reconstructStateAtRevision(camp, root).state;
      delete state.omenTension;
      delete state.partyBond;
      delete state.openDestiny;
      delete state.recentDestinyIds;
      delete state.recentFlavorLineIds;
      delete state.moduleDestinyEvents;
      delete state.lastRollDrama;
      repo.db.prepare('UPDATE snapshots SET state_json = ? WHERE revision_id = ?').run(JSON.stringify(state), root);
      const played = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: root,
          directCommand: { actionType: 'ATTEMPT_CHECK', payload: { actorId: Object.keys(state.investigators)[0], skillName: '侦查' } }
        }
      });
      expect(played.statusCode, played.body).toBe(200);
      const envelope = JSON.parse(gunzipSync(exportCampaignArchive(repo, camp.id).bytes).toString()) as { payloadJson: string; sha256: string };
      const payload = JSON.parse(envelope.payloadJson) as { snapshots: Array<{ state_json: string }> };
      for (const snap of payload.snapshots) {
        const parsed = JSON.parse(snap.state_json) as Record<string, unknown>;
        delete parsed.omenTension;
        delete parsed.partyBond;
        delete parsed.openDestiny;
        delete parsed.recentDestinyIds;
        delete parsed.recentFlavorLineIds;
        delete parsed.moduleDestinyEvents;
        delete parsed.lastRollDrama;
        snap.state_json = JSON.stringify(parsed);
      }
      const payloadJson = JSON.stringify(payload);
      envelope.payloadJson = payloadJson;
      envelope.sha256 = createHash('sha256').update(payloadJson).digest('hex');
      const restored = importCampaignArchive(repo, gzipSync(Buffer.from(JSON.stringify(envelope))));
      const view = orchestrator.getCampaignView(restored.id, undefined, 'gm');
      expect(view.projectedState.investigators).toBeTruthy();
      expect(view.timeline.some((turn) => turn.events.some((event) => event.eventType === 'SKILL_CHECK_RESOLVED'))).toBe(true);
    } finally {
      await app.close();
    }
  });
});
