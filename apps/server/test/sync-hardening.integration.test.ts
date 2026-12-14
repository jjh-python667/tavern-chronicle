import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { afterEach, describe, expect, it } from 'vitest';
import { QuickTunnelManager } from '../src/realtime/tunnel.js';
import { createServerApp } from '../src/app.js';
import { MockLlmAdapter } from '../src/llm/mock.js';

function parseSseFrames(raw: string): Array<{ event: string; data: Record<string, unknown> }> {
  const frames: Array<{ event: string; data: Record<string, unknown> }> = [];
  for (const block of raw.split(/\r?\n\r?\n/)) {
    if (!block.trim()) continue;
    let event = 'message';
    let dataStr = '';
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
    }
    if (dataStr) {
      frames.push({ event, data: JSON.parse(dataStr) as Record<string, unknown> });
    }
  }
  return frames;
}

interface TestWsClient {
  ws: WebSocket;
  messages: Array<Record<string, unknown>>;
  waitFor: (predicate: (msg: Record<string, unknown>) => boolean, timeoutMs?: number) => Promise<Record<string, unknown>>;
  close: () => Promise<void>;
}

function connectWsClient(url: string): Promise<TestWsClient> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages: Array<Record<string, unknown>> = [];
    const waiters: Array<{
      predicate: (msg: Record<string, unknown>) => boolean;
      resolve: (msg: Record<string, unknown>) => void;
    }> = [];

    ws.addEventListener('message', (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
        messages.push(parsed);
        for (let i = waiters.length - 1; i >= 0; i--) {
          if (waiters[i].predicate(parsed)) {
            const w = waiters.splice(i, 1)[0];
            w.resolve(parsed);
          }
        }
      } catch {
        // ignore non-json
      }
    });

    const waitFor = (predicate: (msg: Record<string, unknown>) => boolean, timeoutMs = 4000) => {
      const existing = messages.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise<Record<string, unknown>>((res, rej) => {
        const timer = setTimeout(() => {
          const idx = waiters.findIndex((w) => w.resolve === wrappedResolve);
          if (idx >= 0) waiters.splice(idx, 1);
          rej(new Error(`Timed out waiting for WS message. Received: ${JSON.stringify(messages.map((m) => m.type))}`));
        }, timeoutMs);
        const wrappedResolve = (msg: Record<string, unknown>) => {
          clearTimeout(timer);
          res(msg);
        };
        waiters.push({ predicate, resolve: wrappedResolve });
      });
    };

    const close = () =>
      new Promise<void>((res) => {
        if (ws.readyState === WebSocket.CLOSED) return res();
        ws.addEventListener('close', () => res(), { once: true });
        ws.close();
      });

    ws.addEventListener('open', () => resolve({ ws, messages, waitFor, close }), { once: true });
    ws.addEventListener('error', () => reject(new Error(`WebSocket connection error: ${url}`)), { once: true });
  });
}

describe('Phase 1: Sync Replay Buffer, Action Idempotency, Heartbeat & Fog-of-War Hardening', () => {
  const dirs: string[] = [];

  function makeTempDb(): string {
    const dir = mkdtempSync(join(tmpdir(), 'tavern-sync-p1-'));
    dirs.push(dir);
    return join(dir, 'test.db');
  }

  afterEach(() => {
    while (dirs.length > 0) {
      rmSync(dirs.pop()!, { recursive: true, force: true });
    }
  });

  it('settles both coalesced startup requests when a tunnel is stopped immediately', async () => {
    const tunnel = new QuickTunnelManager(tmpdir());
    // Local Node exits on the unsupported tunnel flags. Never connect to a tunnel service.
    Object.defineProperty(tunnel, 'detectBinaryPath', { value: () => process.execPath });
    const first = tunnel.start(3456);
    const second = tunnel.start(3456);
    tunnel.stop();
    expect((await first).state).toBe('idle');
    expect((await second).state).toBe('idle');
  });

  it('isolates identical action IDs across rooms and reserves internal command IDs', async () => {
    const { app, repo } = await createServerApp({ dbPath: makeTempDb() });
    try {
      for (let i = 0; i < 2; i++) {
        const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
        const branchId = camp.activeBranchId;
        const payload = { branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '你好' };
        const url = '/api/campaigns/' + camp.id + '/turns';
        const res = await app.inject({ method: 'POST', url, payload: { ...payload, action_id: 'same' } });
        const adj = parseSseFrames(res.body).find(f => f.event === 'adjudicated')!;
        expect(adj.data.idempotentHit).toBe(false);
        const commandId = (adj.data.revision as { commandId: string }).commandId;
        expect((await app.inject({ method: 'POST', url, payload: { ...payload, commandId } })).statusCode).toBe(400);
      }
    } finally {
      await app.close();
    }
  });

  it('replays exactly 200 entries, rejects invalid cursors and falls back after entry 201', async () => {
    const { app, repo, hub } = await createServerApp({ dbPath: makeTempDb() });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const base = (await app.listen({ host: '127.0.0.1', port: 0 })).replace(/^http/, 'ws');
      const epoch = hub.getRoomSyncMeta(camp.id).room_epoch;
      const connect = (seq: string) => connectWsClient(
        base + '/api/campaigns/' + camp.id + '/ws?room_epoch=' + epoch + '&last_seen_seq=' + seq
      );
      for (let i = 0; i < 200; i++) hub.broadcastStageStatus(camp.id, camp.activeBranchId, 'judging');
      const full = await connect('0');
      try {
        expect((await full.waitFor(m => m.type === 'sync_caught_up')).replayedCount).toBe(200);
      } finally { await full.close(); }
      hub.broadcastStageStatus(camp.id, camp.activeBranchId, 'idle');
      for (const [seq, reason] of [['0', 'buffer_overflow'], ['-1', 'invalid_seq'], ['202', 'seq_ahead']]) {
        const client = await connect(seq);
        try {
          expect((await client.waitFor(m => m.type === 'sync_resync_required')).reason).toBe(reason);
        } finally { await client.close(); }
      }
    } finally { await app.close(); }
  });

  it('replays missed events in strict room_seq order without drops or duplicates, and falls back to snapshot on buffer overflow or epoch mismatch', async () => {
    const { app, repo, hub } = await createServerApp({
      dbPath: makeTempDb(),
      hubOptions: { maxBufferSize: 5, heartbeatIntervalMs: 0 }
    });
    let hostWs: TestWsClient | null = null;
    let guestWs1: TestWsClient | null = null;
    let guestWs2: TestWsClient | null = null;
    let guestWsOverflow: TestWsClient | null = null;
    let guestWsEpoch: TestWsClient | null = null;

    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const room = repo.getCampaignRoom(camp.id);
      const seats = repo.getSeats(camp.id).filter((s) => s.role === 'player' && !s.claimedBy);
      const joinedA = repo.joinRoom({ roomCode: room.roomCode, playerName: '房主', seatId: seats[0]?.id });
      const address = await app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/, 'ws');

      hostWs = await connectWsClient(`${wsBase}/api/campaigns/${camp.id}/ws?audience=gm`);
      const hostHello = await hostWs.waitFor((m) => m.type === 'sync_hello');
      const roomEpoch = String(hostHello.room_epoch);
      expect(roomEpoch).toMatch(/^ep_/);

      guestWs1 = await connectWsClient(
        `${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${joinedA.token}`
      );
      const guestHello = await guestWs1.waitFor((m) => m.type === 'sync_hello');
      const seqBeforeDrop = Number(guestHello.room_seq);
      expect(guestHello.room_epoch).toBe(roomEpoch);

      hub.broadcastNarrationDelta(camp.id, camp.activeBranchId, 'rev', '流片');
      guestWs1.ws.send(JSON.stringify({ type: 'sync_resume', last_seen_seq: seqBeforeDrop, room_epoch: roomEpoch }));
      expect((await guestWs1.waitFor(m => m.type === 'sync_caught_up')).replayedCount).toBe(0);

      // Disconnect guest A to simulate phone screen-lock / brief network drop
      await guestWs1.close();
      guestWs1 = null;

      // Host emits 3 ordered events while guest A is offline (within maxBufferSize=5)
      hostWs.ws.send(JSON.stringify({ type: 'ooc_chat', action_id: 'ooc-1', text: '第一条桌外消息' }));
      await hostWs.waitFor((m) => m.type === 'action_ack' && m.action_id === 'ooc-1');
      hostWs.ws.send(
        JSON.stringify({ type: 'poll_create', action_id: 'poll-1', question: '先去哪？', options: ['值班室', '四楼'] })
      );
      await hostWs.waitFor((m) => m.type === 'action_ack' && m.action_id === 'poll-1');
      hostWs.ws.send(
        JSON.stringify({
          type: 'turn_spotlight',
          action_id: 'spot-1',
          targetSeatId: seats[0].id,
          targetName: '同学A',
          note: '轮到你侦查'
        })
      );
      await hostWs.waitFor((m) => m.type === 'action_ack' && m.action_id === 'spot-1');

      // Reconnect guest A with last_seen_seq & room_epoch -> exact ordered incremental replay
      guestWs2 = await connectWsClient(
        `${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${joinedA.token}&last_seen_seq=${seqBeforeDrop}&room_epoch=${roomEpoch}`
      );
      const caughtUp = await guestWs2.waitFor((m) => m.type === 'sync_caught_up');
      expect(caughtUp.replayedCount).toBe(3);

      const replayed = guestWs2.messages.filter((m) => m.replay === true);
      expect(replayed.map((m) => m.type)).toEqual(['ooc_message', 'poll_updated', 'turn_spotlight']);
      const replayedSeqs = replayed.map((m) => Number(m.room_seq));
      expect(replayedSeqs).toEqual([seqBeforeDrop + 1, seqBeforeDrop + 2, seqBeforeDrop + 3]);
      expect(new Set(replayedSeqs).size).toBe(3);

      guestWs2.ws.send(JSON.stringify({ type: 'poll_close' }));
      guestWs2.ws.send(JSON.stringify({ type: 'ping', ts: 99 }));
      await guestWs2.waitFor(m => m.type === 'pong' && m.ts === 99);
      expect(hub.getPoll(camp.id, camp.activeBranchId)).toBeTruthy();

      const seqAfterCatchup = Number(caughtUp.room_seq);
      await guestWs2.close();
      guestWs2 = null;

      // Now overflow the ring buffer (maxBufferSize = 5) by pushing 7 more events
      for (let i = 1; i <= 7; i++) {
        hub.broadcastStageStatus(camp.id, camp.activeBranchId, 'judging', `stage-${i}`);
      }

      // Reconnecting from seqBeforeDrop (now evicted) triggers automatic snapshot fallback signal
      guestWsOverflow = await connectWsClient(
        `${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${joinedA.token}&last_seen_seq=${seqBeforeDrop}&room_epoch=${roomEpoch}`
      );
      const resyncOverflow = await guestWsOverflow.waitFor((m) => m.type === 'sync_resync_required');
      expect(resyncOverflow.reason).toBe('buffer_overflow');
      expect(Number(resyncOverflow.room_seq)).toBe(seqAfterCatchup + 7);
      await guestWsOverflow.close();
      guestWsOverflow = null;

      // Reconnecting with mismatched epoch triggers epoch_mismatch fallback
      guestWsEpoch = await connectWsClient(
        `${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${joinedA.token}&last_seen_seq=${seqAfterCatchup}&room_epoch=ep_oldserver`
      );
      const resyncEpoch = await guestWsEpoch.waitFor((m) => m.type === 'sync_resync_required');
      expect(resyncEpoch.reason).toBe('epoch_mismatch');
    } finally {
      await hostWs?.close();
      await guestWs1?.close();
      await guestWs2?.close();
      await guestWsOverflow?.close();
      await guestWsEpoch?.close();
      await app.close();
    }
  });

  it('deduplicates repeated action_id across HTTP turns, HTTP JSON writes, and WS actions without double resource deduction or double AI calls', async () => {
    const adapter = new MockLlmAdapter();
    let intentCalls = 0;
    let narrateCalls = 0;
    const origIntent = adapter.proposeIntent.bind(adapter);
    const origNarrate = adapter.streamNarration.bind(adapter);

    adapter.proposeIntent = async (input) => {
      intentCalls += 1;
      await new Promise((r) => setTimeout(r, 45));
      return origIntent(input);
    };
    adapter.streamNarration = async (input, onDelta) => {
      narrateCalls += 1;
      return origNarrate(input, onDelta);
    };

    const { app, repo, hub } = await createServerApp({
      dbPath: makeTempDb(),
      rng: new FixedDiceSource({ d100Results: [25] }),
      adapterOverride: { narrator: adapter, gmIntent: adapter },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
    const branchId = camp.activeBranchId;
    const initHead = repo.getBranch(branchId)!.headRevisionId;
    const heroId = Object.keys(
      repo.reconstructStateAtRevision(camp, initHead).state.investigators
    )[0];
    const initialLuck = repo.reconstructStateAtRevision(camp, initHead).state.investigators[heroId].luck;

    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const wsBase = address.replace(/^http/, 'ws');
    let hostWs: TestWsClient | null = null;

    try {
      // 1. Concurrent duplicate action_id on natural-language AI turn -> intent & narrator called ONLY ONCE
      const dupActionId = '11111111-1111-4111-8111-111111111111';
      const [turnA, turnB] = await Promise.all([
        app.inject({
          method: 'POST',
          url: `/api/campaigns/${camp.id}/turns`,
          payload: {
            branchId,
            expectedRevisionId: initHead,
            action_id: dupActionId,
            input: '仔细观察门卫室桌子'
          }
        }),
        app.inject({
          method: 'POST',
          url: `/api/campaigns/${camp.id}/turns`,
          payload: {
            branchId,
            expectedRevisionId: initHead,
            action_id: dupActionId,
            input: '仔细观察门卫室桌子'
          }
        })
      ]);

      expect(intentCalls).toBe(1);
      expect(narrateCalls).toBe(1);
      const revA = (parseSseFrames(turnA.body).find((f) => f.event === 'done')!.data.revision as { id: string }).id;
      const revB = (parseSseFrames(turnB.body).find((f) => f.event === 'done')!.data.revision as { id: string }).id;
      expect(revB).toBe(revA);

      // 2. Resource-mutating BURN_LUCK retried with same action_id (even after head moves!) deducts luck ONLY ONCE
      const luckActionId = '22222222-2222-4222-8222-222222222222';
      const luck1 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: revA,
          action_id: luckActionId,
          directCommand: {
            actionType: 'BURN_LUCK',
            payload: { actorId: heroId, amount: 7, skillName: '侦查' }
          }
        }
      });
      const luckRev = (parseSseFrames(luck1.body).find((f) => f.event === 'done')!.data.revision as { id: string }).id;

      // Retry same action_id even with updated expectedRevisionId (flaky mobile retry after state refresh)
      const luck2 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: luckRev,
          action_id: luckActionId,
          directCommand: {
            actionType: 'BURN_LUCK',
            payload: { actorId: heroId, amount: 7, skillName: '侦查' }
          }
        }
      });
      const luck2Adj = parseSseFrames(luck2.body).find((f) => f.event === 'adjudicated')!;
      expect(luck2Adj.data.idempotentHit).toBe(true);
      expect((luck2Adj.data.revision as { id: string }).id).toBe(luckRev);

      const stateAfterLuck = repo.reconstructStateAtRevision(camp, repo.getBranch(branchId)!.headRevisionId).state;
      expect(stateAfterLuck.investigators[heroId].luck).toBe(initialLuck - 7);

      // 3. HTTP JSON write endpoint idempotency (fork with same action_id)
      const forkActionId = '33333333-3333-4333-8333-333333333333';
      const fork1 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/fork`,
        payload: { action_id: forkActionId, sourceBranchId: branchId, fromRevisionId: luckRev, name: '幂等分支' }
      });
      const fork2 = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/fork`,
        payload: { action_id: forkActionId, sourceBranchId: branchId, fromRevisionId: luckRev, name: '幂等分支' }
      });
      expect(fork1.statusCode).toBe(200);
      expect(fork2.statusCode).toBe(200);
      expect(fork2.headers['x-idempotent-replay']).toBe('true');
      expect(fork2.json().branch.id).toBe(fork1.json().branch.id);

      // 4. WS write idempotency (duplicate ooc_chat & poll_create with same action_id)
      hostWs = await connectWsClient(`${wsBase}/api/campaigns/${camp.id}/ws?audience=gm`);
      await hostWs.waitFor((m) => m.type === 'sync_hello');

      hostWs.ws.send(JSON.stringify({ type: 'ooc_chat', action_id: 'ws-ooc-dup', text: '绝不发两遍' }));
      const ack1 = await hostWs.waitFor((m) => m.type === 'action_ack' && m.action_id === 'ws-ooc-dup');
      expect(ack1.deduplicated).toBe(false);

      hostWs.ws.send(JSON.stringify({ type: 'ooc_chat', action_id: 'ws-ooc-dup', text: '绝不发两遍' }));
      const ack2 = await hostWs.waitFor(
        (m) => m.type === 'action_ack' && m.action_id === 'ws-ooc-dup' && m.deduplicated === true
      );
      expect(ack2.room_seq).toBe(ack1.room_seq);
      expect(hub.getOocMessages(camp.id).filter((m) => m.text === '绝不发两遍')).toHaveLength(1);
    } finally {
      await hostWs?.close();
      await app.close();
    }
  });

  it('strictly isolates GM secrets, hidden /rh rolls, and other players private whispers across both incremental replay and snapshot fallback', async () => {
    const { app, repo, hub } = await createServerApp({
      dbPath: makeTempDb(),
      rng: new FixedDiceSource({ d100Results: [42] }),
      hubOptions: { maxBufferSize: 40, heartbeatIntervalMs: 0 }
    });
    let wsA1: TestWsClient | null = null;
    let wsA2: TestWsClient | null = null;
    let wsGmReplay: TestWsClient | null = null;

    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const room = repo.getCampaignRoom(camp.id);
      const playerSeats = repo.getSeats(camp.id).filter((s) => s.role === 'player' && !s.claimedBy);
      const seatA = repo.joinRoom({ roomCode: room.roomCode, playerName: '玩家甲', seatId: playerSeats[0]?.id });
      const seatB = repo.joinRoom({ roomCode: room.roomCode, playerName: '玩家乙', seatId: playerSeats[1]?.id });

      const address = await app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/, 'ws');

      wsA1 = await connectWsClient(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${seatA.token}`);
      const helloA = await wsA1.waitFor((m) => m.type === 'sync_hello');
      const seqBefore = Number(helloA.room_seq);
      const epoch = String(helloA.room_epoch);
      await wsA1.close();
      wsA1 = null;

      // While Player A is offline, execute:
      // (1) GM hidden dice roll /rh (gm_only)
      // (2) GM secret note (gm_only)
      // (3) Private whisper strictly to Player B (seat_scoped -> seatB)
      // (4) Public player B turn (public)
      const head0 = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head0,
          input: '/rh 1d100 SECRET_HIDDEN_ROLL_999'
        }
      });

      const head1 = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head1,
          directCommand: {
            actionType: 'GM_SECRET_NOTE',
            seatRole: 'gm',
            payload: { title: 'SECRET_NOTE_TITLE', content: 'SECRET_NOTE_BODY_XYZ' }
          }
        }
      });

      const head2 = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head2,
          directCommand: {
            actionType: 'WHISPER',
            seatRole: 'gm',
            payload: { targetSeatId: seatB.seat.id, text: 'ONLY_FOR_SEAT_B_SECRET_MSG' }
          }
        }
      });

      const head3 = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        headers: { 'x-seat-token': seatB.token },
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head3,
          input: 'PUBLIC_VISIBLE_ACTION_FROM_B'
        }
      });

      // Player A reconnects for incremental replay: must see public action, NEVER any GM secret or Seat B whisper
      wsA2 = await connectWsClient(
        `${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${seatA.token}&last_seen_seq=${seqBefore}&room_epoch=${epoch}`
      );
      await wsA2.waitFor((m) => m.type === 'sync_caught_up');
      const rawReplayForA = JSON.stringify(wsA2.messages);
      expect(rawReplayForA).toContain('PUBLIC_VISIBLE_ACTION_FROM_B');
      expect(rawReplayForA).not.toContain('SECRET_HIDDEN_ROLL_999');
      expect(rawReplayForA).not.toContain('SECRET_NOTE_TITLE');
      expect(rawReplayForA).not.toContain('SECRET_NOTE_BODY_XYZ');
      expect(rawReplayForA).not.toContain('ONLY_FOR_SEAT_B_SECRET_MSG');
      expect(rawReplayForA).not.toContain('clk_campus_patrol');
      expect(rawReplayForA).not.toContain('隐瞒自己曾参与五年前失败声学实验');

      // GM reconnecting with audience=gm DOES receive the GM secret events in replay
      wsGmReplay = await connectWsClient(
        `${wsBase}/api/campaigns/${camp.id}/ws?audience=gm&last_seen_seq=${seqBefore}&room_epoch=${epoch}`
      );
      await wsGmReplay.waitFor((m) => m.type === 'sync_caught_up');
      const rawReplayForGm = JSON.stringify(wsGmReplay.messages);
      expect(rawReplayForGm).toContain('SECRET_HIDDEN_ROLL_999');
      expect(rawReplayForGm).toContain('SECRET_NOTE_BODY_XYZ');

      // Snapshot fallback (GET /state as Player A) also leaks ZERO secrets
      hub.resetRoomEpoch(camp.id);
      const snapshotRes = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/state?audience=player`,
        headers: { 'x-seat-token': seatA.token }
      });
      expect(snapshotRes.statusCode).toBe(200);
      const rawSnapshot = snapshotRes.body;
      expect(rawSnapshot).toContain('PUBLIC_VISIBLE_ACTION_FROM_B');
      expect(rawSnapshot).not.toContain('SECRET_HIDDEN_ROLL_999');
      expect(rawSnapshot).not.toContain('SECRET_NOTE_TITLE');
      expect(rawSnapshot).not.toContain('SECRET_NOTE_BODY_XYZ');
      expect(rawSnapshot).not.toContain('ONLY_FOR_SEAT_B_SECRET_MSG');
      expect(rawSnapshot).not.toContain('clk_campus_patrol');
      expect(rawSnapshot).not.toContain('gm_secret');
      expect(rawSnapshot).not.toContain('隐瞒自己曾参与五年前失败声学实验');
    } finally {
      await wsA1?.close();
      await wsA2?.close();
      await wsGmReplay?.close();
      await app.close();
    }
  });

  it('evicts silently dead WebSocket connections via server heartbeat timeout', async () => {
    const { app, repo, hub } = await createServerApp({
      dbPath: makeTempDb(),
      hubOptions: { heartbeatIntervalMs: 60, clientTimeoutMs: 140 }
    });
    const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const parsedUrl = new URL(address);
    const port = Number(parsedUrl.port);
    const path = `/api/campaigns/${camp.id}/ws?audience=player`;

    // Complete a real RFC 6455 WebSocket upgrade over raw TCP and then remain 100% silent
    // (no protocol pong, no app pong) — exact simulation of a half-open dead mobile socket.
    const rawSocket = createConnection({ host: '127.0.0.1', port });

    try {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Raw WS handshake timed out')), 2000);
        let headerBuf = '';
        rawSocket.once('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
        rawSocket.once('connect', () => {
          const key = randomBytes(16).toString('base64');
          rawSocket.write(
            `GET ${path} HTTP/1.1\r\n` +
              `Host: 127.0.0.1:${port}\r\n` +
              `Upgrade: websocket\r\n` +
              `Connection: Upgrade\r\n` +
              `Sec-WebSocket-Key: ${key}\r\n` +
              `Sec-WebSocket-Version: 13\r\n\r\n`
          );
        });
        const onData = (chunk: Buffer) => {
          headerBuf += chunk.toString('latin1');
          if (headerBuf.includes('\r\n\r\n')) {
            rawSocket.off('data', onData);
            clearTimeout(timer);
            if (!headerBuf.startsWith('HTTP/1.1 101')) {
              reject(new Error(`Unexpected handshake response: ${headerBuf.slice(0, 120)}`));
              return;
            }
            resolve();
          }
        };
        rawSocket.on('data', onData);
      });

      // Give Fastify/WS a tick to register the upgraded connection in RealtimeHub
      await new Promise((r) => setTimeout(r, 25));
      expect(hub.getOnlineMembers(camp.id).length).toBe(1);

      // Wait for heartbeat sweep to evict & terminate the silent socket
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Expected silent dead socket to be evicted')), 2000);
        rawSocket.once('close', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      expect(hub.getOnlineMembers(camp.id).length).toBe(0);
    } finally {
      rawSocket.destroy();
      await app.close();
    }
  });
});
