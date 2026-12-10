import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource } from '@tavern/core';
import { createServerApp } from '../src/app.js';

interface RecordedWs {
  ws: WebSocket;
  messages: Array<Record<string, unknown>>;
  waitFor: (predicate: (msg: Record<string, unknown>) => boolean, timeoutMs?: number) => Promise<Record<string, unknown>>;
  close: () => void;
}

async function connectWs(url: string): Promise<RecordedWs> {
  const messages: Array<Record<string, unknown>> = [];
  const listeners = new Set<() => void>();

  const ws = new WebSocket(url);
  ws.addEventListener('message', (ev) => {
    try {
      const parsed = JSON.parse(String(ev.data)) as Record<string, unknown>;
      messages.push(parsed);
      for (const notify of listeners) notify();
    } catch {
      // ignore non-json frames
    }
  });

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`WebSocket open timeout: ${url}`)), 3000);
    ws.addEventListener('open', () => {
      clearTimeout(timer);
      resolve();
    });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error(`WebSocket connection error: ${url}`));
    });
  });

  const waitFor = async (
    predicate: (msg: Record<string, unknown>) => boolean,
    timeoutMs = 3000
  ): Promise<Record<string, unknown>> => {
    const existing = messages.find(predicate);
    if (existing) return existing;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        listeners.delete(check);
        reject(new Error(`Timed out waiting for matching WS message. Received: ${JSON.stringify(messages)}`));
      }, timeoutMs);

      const check = () => {
        const hit = messages.find(predicate);
        if (hit) {
          clearTimeout(timer);
          listeners.delete(check);
          resolve(hit);
        }
      };

      listeners.add(check);
      check();
    });
  };

  return {
    ws,
    messages,
    waitFor,
    close: () => {
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
    }
  };
}

describe('Phase 2 Multiplayer, Auth Isolation, Modules & Human GM Integration', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTempDb(): string {
    const dir = mkdtempSync(join(tmpdir(), 'tavern-mp-test-'));
    tempDirs.push(dir);
    return join(dir, 'test.db');
  }

  it('lists preset modules, imports Markdown scenarios with secrets, launches campaigns, and exports modules', async () => {
    const dbPath = makeTempDb();
    const srv = await createServerApp({ dbPath, rng: new FixedDiceSource({ d100Results: [20] }) });

    try {
      const listRes = await srv.app.inject({ method: 'GET', url: '/api/modules' });
      expect(listRes.statusCode).toBe(200);
      const modules = listRes.json().modules as Array<{ id: string; title: string }>;
      expect(modules.length).toBeGreaterThanOrEqual(3);
      expect(modules.some((m) => m.id === 'mod_midnight_dorm_404')).toBe(true);

      const importRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: {
          kind: 'markdown',
          titleHint: '宿舍停电夜',
          payload: '# 宿舍停电夜\n## 公开场景\n一楼大厅停电。\n## GM秘密\n秘密内容 SECRET_MD_TRUTH'
        }
      });
      expect(importRes.statusCode).toBe(200);
      const imported = importRes.json().module as {
        id: string;
        title: string;
        loreEntries: Array<{ visibility: string; unlockClueId: string | null; content: string }>;
      };
      expect(imported.title).toContain('宿舍停电夜');
      const secretLore = imported.loreEntries.find((l) => l.visibility === 'gm_secret');
      expect(secretLore).toBeTruthy();
      expect(secretLore!.unlockClueId).toBeTruthy();
      expect(secretLore!.content).toContain('SECRET_MD_TRUTH');

      const launchRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_midnight_dorm_404/launch',
        payload: { mode: 'human_gm' }
      });
      expect(launchRes.statusCode).toBe(200);
      const campaign = launchRes.json().campaign as { id: string; mode: string; activeBranchId: string };
      expect(campaign.mode).toBe('human_gm');

      const stateRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/state?audience=gm`
      });
      expect(stateRes.statusCode).toBe(200);
      const gmState = stateRes.json() as {
        seats: Array<{ id: string; role: string; name: string }>;
        projectedState: { investigators: Record<string, unknown> };
      };
      expect(Object.keys(gmState.projectedState.investigators)).toEqual(
        expect.arrayContaining(['inv_dorm_chenmo', 'inv_dorm_linxia', 'inv_dorm_gulan', 'inv_dorm_zhao'])
      );
      expect(gmState.seats.some((s) => s.role === 'ai_npc' && s.name.includes('苏晴'))).toBe(true);

      const roomRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/room`
      });
      expect(roomRes.statusCode).toBe(200);
      expect(roomRes.json().roomCode).toMatch(/^[A-Z0-9]{6}$/);

      const exportRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/export-module`
      });
      expect(exportRes.statusCode).toBe(200);
      const exported = exportRes.json().module as {
        id: string;
        presetInvestigators: unknown[];
      };
      expect(exported.presetInvestigators).toHaveLength(4);
    } finally {
      await srv.app.close();
    }
  });

  it('enforces LAN room joining, 401/403 isolation, live WebSocket per-seat Fog-of-War, Human GM Co-Pilot & AI-NPC', async () => {
    const dbPath = makeTempDb();
    const srv = await createServerApp({ dbPath, rng: new FixedDiceSource({ d100Results: [25, 40] }) });
    const sockets: RecordedWs[] = [];

    try {
      const address = await srv.app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/i, 'ws');

      const launchRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_midnight_dorm_404/launch',
        payload: { mode: 'human_gm' }
      });
      expect(launchRes.statusCode).toBe(200);
      const campaign = launchRes.json().campaign as { id: string; activeBranchId: string };

      const roomRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/room`
      });
      expect(roomRes.statusCode).toBe(200);
      const { roomCode, seats } = roomRes.json() as {
        roomCode: string;
        seats: Array<{ id: string; role: string; name: string; actorId?: string }>;
      };
      const gmSeat = seats.find((s) => s.role === 'gm')!;
      const linxiaSeat = seats.find((s) => s.actorId === 'inv_dorm_linxia')!;
      const npcSeat = seats.find((s) => s.role === 'ai_npc')!;
      expect(gmSeat).toBeTruthy();
      expect(linxiaSeat).toBeTruthy();
      expect(npcSeat).toBeTruthy();

      const previewRes = await srv.app.inject({
        method: 'GET',
        url: `/api/rooms/preview?code=${roomCode}`
      });
      expect(previewRes.statusCode).toBe(200);
      expect(previewRes.json().campaignId).toBe(campaign.id);
      expect(previewRes.json().seats.length).toBeGreaterThanOrEqual(4);

      const joinARes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '阿哲', seatId: linxiaSeat.id }
      });
      expect(joinARes.statusCode).toBe(200);
      const playerA = joinARes.json() as { token: string; seat: { id: string; actorId: string } };
      expect(playerA.token).toBeTruthy();
      expect(playerA.seat.actorId).toBe('inv_dorm_linxia');

      // Reclaiming an already occupied seat (even with identical nickname) MUST be rejected!
      const reclaimAttempt = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '阿哲', seatId: linxiaSeat.id }
      });
      expect(reclaimAttempt.statusCode).toBe(409);

      const joinBRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '小雨', occupation: '计算机系研一' }
      });
      expect(joinBRes.statusCode).toBe(200);
      const playerB = joinBRes.json() as { token: string; seat: { id: string; actorId: string } };
      expect(playerB.token).toBeTruthy();
      expect(playerB.seat.id).not.toBe(playerA.seat.id);

      // Auth isolation checks
      const remoteUnauth = await srv.app.inject({
        method: 'GET',
        url: '/api/campaigns',
        remoteAddress: '10.0.0.42'
      });
      expect(remoteUnauth.statusCode).toBe(401);

      // Proxy/tunnel header spoof check even over loopback
      const forwardedSpoof = await srv.app.inject({
        method: 'GET',
        url: '/api/campaigns',
        headers: { 'x-forwarded-for': '203.0.113.9' }
      });
      expect(forwardedSpoof.statusCode).toBe(401);

      const playerAModules = await srv.app.inject({
        method: 'GET',
        url: '/api/modules',
        headers: { 'x-seat-token': playerA.token }
      });
      expect(playerAModules.statusCode).toBe(403);

      const playerAGmView = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/state?audience=gm`,
        headers: { 'x-seat-token': playerA.token }
      });
      expect(playerAGmView.statusCode).toBe(403);

      const playerAStateCheck = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/state?audience=player`,
        headers: { 'x-seat-token': playerA.token }
      });
      expect(playerAStateCheck.statusCode).toBe(200);
      expect(playerAStateCheck.json().character?.rawExtensions).toBeUndefined();

      const playerAGmAssist = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/gm/assist`,
        headers: { 'x-seat-token': playerA.token },
        payload: { branchId: campaign.activeBranchId, instruction: 'test' }
      });
      expect(playerAGmAssist.statusCode).toBe(403);

      const playerAFork = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/fork`,
        headers: { 'x-seat-token': playerA.token },
        payload: {
          sourceBranchId: campaign.activeBranchId,
          fromRevisionId: playerAStateCheck.json().activeBranch.headRevisionId
        }
      });
      expect(playerAFork.statusCode).toBe(403);

      const playerALore = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/lore`,
        headers: { 'x-seat-token': playerA.token },
        payload: { title: 'x', keys: ['x'], content: 'x', visibility: 'public' }
      });
      expect(playerALore.statusCode).toBe(403);

      const playerAAddInv = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        headers: { 'x-seat-token': playerA.token },
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: playerAStateCheck.json().activeBranch.headRevisionId,
          directCommand: { actionType: 'ADD_INVESTIGATOR', payload: {} }
        }
      });
      expect(playerAAddInv.statusCode).toBe(403);

      // Player cannot impersonate another actorId when adjusting stats
      const impersonateRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        headers: { 'x-seat-token': playerA.token },
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: playerAStateCheck.json().activeBranch.headRevisionId,
          commandId: 'cmd_impersonate_check',
          directCommand: {
            actionType: 'ADJUST_STAT',
            payload: { actorId: 'inv_dorm_chenmo', stat: 'hp', delta: -3, reason: 'spoof' }
          }
        }
      });
      expect(impersonateRes.statusCode).toBe(200);
      const impAdj = impersonateRes.body
        .split(/\r?\n\r?\n/)
        .filter((b) => b.includes('event: adjudicated'))
        .map((b) => JSON.parse(b.split(/\r?\n/).find((l) => l.startsWith('data:'))!.slice(5)) as {
          events: Array<{ payload: { actorId: string } }>;
          state: { investigators: Record<string, { hp: number }> };
        })[0];
      expect(impAdj.events[0].payload.actorId).toBe('inv_dorm_linxia');
      expect(impAdj.state.investigators.inv_dorm_chenmo.hp).toBe(11);
      expect(impAdj.state.investigators.inv_dorm_linxia.hp).toBe(7);

      const playerARoom = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/room`,
        headers: { 'x-seat-token': playerA.token }
      });
      expect(playerARoom.statusCode).toBe(403);

      const playerAExport = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/export-module`,
        headers: { 'x-seat-token': playerA.token }
      });
      expect(playerAExport.statusCode).toBe(403);

      // Connect 3 live WebSockets (GM, Player A, Player B)
      const wsGm = await connectWs(`${wsBase}/api/campaigns/${campaign.id}/ws?audience=gm`);
      const wsA = await connectWs(`${wsBase}/api/campaigns/${campaign.id}/ws?audience=player&token=${playerA.token}`);
      const wsB = await connectWs(`${wsBase}/api/campaigns/${campaign.id}/ws?audience=player&token=${playerB.token}`);
      sockets.push(wsGm, wsA, wsB);

      await wsGm.waitFor((m) => m.type === 'presence' && Array.isArray(m.members) && m.members.length === 3);

      const getHeadRev = async (): Promise<string> => {
        const res = await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${campaign.id}/state?audience=gm`
        });
        expect(res.statusCode).toBe(200);
        return (res.json() as { activeBranch: { headRevisionId: string } }).activeBranch.headRevisionId;
      };

      // 1. Whisper Isolation: Player A -> GM (Player B must NOT receive it via WS or HTTP state)
      const headBeforeWhisper = await getHeadRev();
      const whisperRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        headers: { 'x-seat-token': playerA.token },
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: headBeforeWhisper,
          commandId: 'cmd_whisper_a_gm',
          directCommand: {
            actionType: 'WHISPER',
            payload: {
              senderSeatId: 'self',
              senderName: 'self',
              targetSeatId: gmSeat.id,
              targetName: gmSeat.name,
              text: 'SECRET_WHISPER_FROM_A'
            }
          }
        }
      });
      expect(whisperRes.statusCode).toBe(200);

      await Promise.all([
        wsGm.waitFor((m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('SECRET_WHISPER_FROM_A')),
        wsA.waitFor((m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('SECRET_WHISPER_FROM_A')),
        wsB.waitFor((m) => m.type === 'head_updated')
      ]);
      await new Promise((r) => setTimeout(r, 150));
      expect(wsB.messages.some((m) => JSON.stringify(m).includes('SECRET_WHISPER_FROM_A'))).toBe(false);

      const stateA1 = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/state?audience=player`,
        headers: { 'x-seat-token': playerA.token }
      });
      const stateB1 = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/state?audience=player`,
        headers: { 'x-seat-token': playerB.token }
      });
      expect(JSON.stringify(stateA1.json().timeline)).toContain('SECRET_WHISPER_FROM_A');
      expect(JSON.stringify(stateB1.json().timeline)).not.toContain('SECRET_WHISPER_FROM_A');

      // 2. Seat-Scoped Clue Unlock Isolation: reveal clue ONLY to Player A
      const headBeforeClue = await getHeadRev();
      const revealRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: headBeforeClue,
          commandId: 'cmd_reveal_a_only',
          directCommand: {
            actionType: 'REVEAL_CLUE',
            seatRole: 'gm',
            payload: {
              clueId: 'clue_guard_log',
              title: '撕碎的值班登记压痕',
              summary: '周屿拿走了404钥匙',
              targetSeatId: playerA.seat.id
            }
          }
        }
      });
      expect(revealRes.statusCode).toBe(200);

      await Promise.all([
        wsGm.waitFor((m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('clue_guard_log')),
        wsA.waitFor((m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('clue_guard_log'))
      ]);
      await new Promise((r) => setTimeout(r, 150));
      expect(wsB.messages.some((m) => JSON.stringify(m).includes('clue_guard_log'))).toBe(false);

      const stateA2 = (
        await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${campaign.id}/state?audience=player`,
          headers: { 'x-seat-token': playerA.token }
        })
      ).json();
      const stateB2 = (
        await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${campaign.id}/state?audience=player`,
          headers: { 'x-seat-token': playerB.token }
        })
      ).json();

      expect(JSON.stringify(stateA2.loreEntries)).toContain('SECRET_GUARD_LOG');
      expect(JSON.stringify(stateA2.projectedState.discoveredClues)).toContain('clue_guard_log');
      expect(JSON.stringify(stateB2.loreEntries)).not.toContain('SECRET_GUARD_LOG');
      expect(JSON.stringify(stateB2.projectedState.discoveredClues)).not.toContain('clue_guard_log');

      // 3. Human GM Co-Pilot draft & publish
      const assistRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/gm/assist`,
        payload: {
          branchId: campaign.activeBranchId,
          instruction: '描写四楼异响并建议检定',
          includeSecrets: true
        }
      });
      expect(assistRes.statusCode).toBe(200);
      const assistJson = assistRes.json() as { draftText: string; suggestedChecks: string[] };
      expect(assistJson.draftText.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(assistJson.suggestedChecks)).toBe(true);
      expect(assistJson.suggestedChecks.length).toBeGreaterThan(0);

      const headBeforePublish = await getHeadRev();
      const publishRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/gm/publish`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: headBeforePublish,
          text: '四楼走廊尽头传来一阵低沉的蜂鸣声。',
          targetSeatId: null
        }
      });
      expect(publishRes.statusCode).toBe(200);

      await Promise.all([
        wsA.waitFor((m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('GM_NARRATION_PUBLISHED')),
        wsB.waitFor((m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('GM_NARRATION_PUBLISHED'))
      ]);

      // 4. AI-NPC Companion Action
      const headBeforeNpc = await getHeadRev();
      const npcRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/ai-npc/act`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: headBeforeNpc,
          npcSeatId: npcSeat.id,
          prompt: '提醒大家注意安全'
        }
      });
      expect(npcRes.statusCode).toBe(200);
      const npcEvents = npcRes.json().events as Array<{ eventType: string; payload: Record<string, unknown> }>;
      expect(npcEvents.some((e) => e.eventType === 'DIALOGUE_SPOKEN' && e.payload.actorName === npcSeat.name)).toBe(true);

      // 5. LogPainter-style projected HTML recap export isolates Player A's whispers & clues from Player B
      const exportB = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/export-log?format=html&audience=player`,
        headers: { 'x-seat-token': playerB.token }
      });
      expect(exportB.statusCode).toBe(200);
      expect(exportB.headers['content-type']).toContain('text/html');
      expect(exportB.body).toContain('四楼走廊尽头传来一阵低沉的蜂鸣声。');
      expect(exportB.body).not.toContain('SECRET_WHISPER_FROM_A');
      expect(exportB.body).not.toContain('SECRET_GUARD_LOG');

      // 6. Releasing Player A's seat revokes their token & disconnects their live WebSocket
      const wsAClosePromise = new Promise<void>((resolve) => {
        if (wsA.ws.readyState >= WebSocket.CLOSING) resolve();
        else wsA.ws.addEventListener('close', () => resolve(), { once: true });
      });
      const releaseRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/seats/${playerA.seat.id}/release`,
        payload: {}
      });
      expect(releaseRes.statusCode).toBe(200);
      await wsAClosePromise;

      const revokedPlayerACall = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaign.id}/state?audience=player`,
        headers: { 'x-seat-token': playerA.token }
      });
      expect(revokedPlayerACall.statusCode).toBe(401);
    } finally {
      for (const s of sockets) s.close();
      await srv.app.close();
    }
  });
});
