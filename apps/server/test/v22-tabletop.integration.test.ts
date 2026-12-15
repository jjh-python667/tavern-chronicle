import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { exportCampaignArchive, importCampaignArchive } from '../src/db/archive.js';

const openSockets: WebSocket[] = [];
afterEach(() => {
  while (openSockets.length > 0) {
    try {
      openSockets.pop()?.close();
    } catch {
      // ignore close failures
    }
  }
});

function connectWs(url: string): Promise<{ ws: WebSocket; messages: Array<Record<string, unknown>> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    openSockets.push(ws);
    const messages: Array<Record<string, unknown>> = [];
    ws.addEventListener('message', (ev) => {
      try {
        messages.push(JSON.parse(String(ev.data)) as Record<string, unknown>);
      } catch {
        // ignore invalid frames
      }
    });
    ws.addEventListener('open', () => resolve({ ws, messages }));
    ws.addEventListener('error', () => reject(new Error(`WS error: ${url}`)));
  });
}

async function waitForMsg(
  messages: Array<Record<string, unknown>>,
  predicate: (m: Record<string, unknown>) => boolean,
  timeoutMs = 3000
): Promise<Record<string, unknown>> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = messages.find(predicate);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timed out waiting for WS message; received: ${JSON.stringify(messages)}`);
}

describe('v2.2 ArcaneMap-inspired tabletop integration: public display, tactical V2 & archive parity', () => {
  it('isolates public theater display from GM secrets, private clues and hidden tokens while broadcasting public events', async () => {
    const { app, repo } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ d100Results: [25, 35], notationTotals: [2, 2] })
    });
    const baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });
    try {
      const launchRes = await app.inject({
        method: 'POST',
        url: '/api/modules/mod_celadon_pawnshop/launch',
        payload: { mode: 'human_gm', playStyle: 'classic' }
      });
      expect(launchRes.statusCode).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;
      const room = repo.getCampaignRoom(campaignId);

      // Join one real player seat
      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '顾同学' }
      });
      expect(joinRes.statusCode).toBe(200);
      const seatId = joinRes.json().seat.id as string;
      const seatToken = joinRes.json().token as string;

      // Setup tactical board with presetId, walls, lights, and both public PC + hidden monster
      const setupMapRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'SET_TACTICAL_MAP',
            seatRole: 'gm',
            payload: {
              assetId: null,
              presetId: 'map_celadon_pawnshop',
              width: 1280,
              height: 800,
              grid: { enabled: true, size: 64, unitLabel: '米', unitScale: 1.5, offsetX: 0, offsetY: 0 },
              walls: [{ id: 'w1', points: [{ x: 320, y: 120 }, { x: 320, y: 680 }] }],
              doors: [
                { id: 'd_pub', x1: 320, y1: 220, x2: 320, y2: 300, open: false, label: '前厅屏风门' },
                { id: 'd_lock', x1: 320, y1: 420, x2: 320, y2: 500, open: false, locked: true, label: '铜锁库门' },
                { id: 'd_sec', x1: 320, y1: 560, x2: 320, y2: 640, open: false, secret: true, label: 'SECRET_VAULT_DOOR' }
              ],
              lights: [{ id: 'l1', x: 180, y: 400, range: 280, color: '#fbbf24', intensity: 1.1 },
                { id: 'l_lock', x: 50, y: 80, range: 90, locked: true },
                { id: 'l_secret', x: 65, y: 70, range: 90, secret: true, label: 'PRIVATE_LAMP' }],
              dynamicVision: true,
              reset: true
            }
          }
        }
      });
      expect(setupMapRes.statusCode).toBe(200);

      const upsertRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'UPSERT_MAP_TOKEN',
            seatRole: 'gm',
            payload: {
              tokens: [
                { id: 'pc_1', label: '顾长风', kind: 'pc', x: 160, y: 360, size: 1, color: '#177969', hidden: false, locked: false },
                { id: 'npc_1', label: '许安澜', kind: 'pc', x: 224, y: 360, size: 1, color: '#3568af', hidden: false, locked: false },
                { id: 'mon_secret', label: 'HIDE_SHADOW_FIEND', kind: 'monster', x: 960, y: 400, size: 1, color: '#ad4840', hidden: true, locked: false }
              ]
            }
          }
        }
      });
      expect(upsertRes.statusCode).toBe(200);

      // Reveal a seat-scoped secret handout & a GM secret note & a hidden roll
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'GM_SECRET_NOTE',
            seatRole: 'gm',
            payload: { note: 'DISPLAY_MUST_NOT_SEE_GM_SECRET' }
          }
        }
      });
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'ROLL_DICE',
            seatRole: 'gm',
            payload: { notation: '1d100', reason: 'DISPLAY_MUST_NOT_SEE_HIDDEN_ROLL', secret: true }
          }
        }
      });

      // Public display room lookup works even if allow_join is locked
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/room/lock`,
        payload: { allowJoin: false }
      });
      const displayLookup = await app.inject({
        method: 'GET',
        url: `/api/rooms/display?code=${room.roomCode}`
      });
      expect(displayLookup.statusCode).toBe(200);
      expect(displayLookup.json().campaignId).toBe(campaignId);

      // Invalid code rejected
      const badLookup = await app.inject({ method: 'GET', url: '/api/rooms/display?code=ZZZZZZ' });
      expect(badLookup.statusCode).toBe(404);

      // State via displayCode uses strict public_narrator scope & rejects GM audience escalation
      const gmAttempt = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state?audience=gm&displayCode=${room.roomCode}`
      });
      expect(gmAttempt.statusCode).toBe(403);

      const badDisplayState = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state?displayCode=WRONG1`
      });
      expect(badDisplayState.statusCode).toBe(401);

      const displayStateRes = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state?displayCode=${room.roomCode}`
      });
      expect(displayStateRes.statusCode).toBe(200);
      const dsBody = displayStateRes.body;
      expect(dsBody).not.toContain('DISPLAY_MUST_NOT_SEE_GM_SECRET');
      expect(dsBody).not.toContain('DISPLAY_MUST_NOT_SEE_HIDDEN_ROLL');
      expect(dsBody).not.toContain('HIDE_SHADOW_FIEND');
      expect(dsBody).not.toContain('SECRET_VAULT_DOOR');
      expect(dsBody).not.toMatch(/PRIVATE_LAMP|l_secret/);
      expect(dsBody).not.toContain('SECRET_CP_');
      expect(dsBody).not.toContain('clk_cp_seven_boxes');
      expect(dsBody).toContain('map_celadon_pawnshop');
      const displayMap = displayStateRes.json().projectedState.tacticalMap;
      expect(displayMap.doors.map((d: { id: string }) => d.id)).toEqual(['d_pub', 'd_lock']);
      expect(displayMap.walls.some((w: { id: string }) => w.id === 'sec_wall_0')).toBe(true);

      // Remote mutating route cannot abuse x-display-code
      const displayMutateRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        remoteAddress: '203.0.113.10',
        headers: { 'x-display-code': room.roomCode },
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          input: '试图用公共屏代码发言'
        }
      });
      expect(displayMutateRes.statusCode).toBe(401);

      // Connect real player WS + Public Display WS
      const wsBase = baseUrl.replace(/^http/, 'ws');
      const playerWs = await connectWs(`${wsBase}/api/campaigns/${campaignId}/ws?token=${seatToken}`);
      await waitForMsg(playerWs.messages, (m) => m.type === 'sync_hello');

      const displayWs = await connectWs(
        `${wsBase}/api/campaigns/${campaignId}/ws?audience=public_narrator&displayCode=${room.roomCode}`
      );
      await waitForMsg(displayWs.messages, (m) => m.type === 'sync_hello');

      // Display connection must NOT appear in onlineMembers / presence
      expect(playerWs.messages.some((m) => m.type === 'presence' && JSON.stringify(m).includes('__display__'))).toBe(false);

      // Seat-scoped whisper + GM secret must NOT appear on displayWs, while public batch MOVE_MAP_TOKEN arrives cleanly
      await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'WHISPER',
            seatRole: 'gm',
            payload: { targetSeatId: seatId, message: 'PRIVATE_SEAT_WHISPER_TOKEN' }
          }
        }
      });

      const batchMoveRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'MOVE_MAP_TOKEN',
            seatRole: 'gm',
            payload: {
              moves: [
                { id: 'pc_1', x: 288, y: 360 },
                { id: 'npc_1', x: 352, y: 360 }
              ]
            }
          }
        }
      });
      expect(batchMoveRes.statusCode).toBe(200);

      const mapFrame = await waitForMsg(
        displayWs.messages,
        (m) => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('288')
      );
      expect(JSON.stringify(mapFrame)).not.toContain('HIDE_SHADOW_FIEND');
      expect(JSON.stringify(displayWs.messages)).not.toContain('PRIVATE_SEAT_WHISPER_TOKEN');
      expect(JSON.stringify(displayWs.messages)).not.toContain('DISPLAY_MUST_NOT_SEE_GM_SECRET');

      // Display WS ignores mutating messages (e.g. ooc_chat / ready / map_ping)
      displayWs.ws.send(JSON.stringify({ type: 'ooc_chat', text: 'DISPLAY_CANNOT_CHAT' }));
      await new Promise((r) => setTimeout(r, 80));
      expect(JSON.stringify(playerWs.messages)).not.toContain('DISPLAY_CANNOT_CHAT');

      // Player toggles unlocked public door (200), but gets 403 on locked/secret doors or lock/secret edits
      const playerOpenRes = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaignId}/turns`,
        headers: { 'x-seat-token': seatToken },
        payload: {
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          directCommand: {
            actionType: 'TOGGLE_MAP_DOOR',
            seatRole: 'player',
            payload: { id: 'd_pub', open: true }
          }
        }
      });
      expect(playerOpenRes.statusCode).toBe(200);
      expect(playerOpenRes.body).toContain('"d_pub"');

      for (const badDoorPayload of [{ id: 'd_lock', open: true }, { id: 'd_sec', open: true }, { id: 'd_lock', locked: false }]) {
        const denyRes = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campaignId}/turns`,
          headers: { 'x-seat-token': seatToken },
          payload: {
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            directCommand: {
              actionType: 'TOGGLE_MAP_DOOR',
              seatRole: 'player',
              payload: badDoorPayload
            }
          }
        });
        expect(denyRes.statusCode).toBe(403);
      }

      const head = () => repo.getBranch(branchId)!.headRevisionId;
      const doorTurn = (id: string, token: string, action_id?: string, expectedRevisionId = head()) => app.inject({
        method: 'POST', remoteAddress: '203.0.113.10', url: '/api/campaigns/' + campaignId + '/turns',
        headers: token ? { 'x-seat-token': token } : {},
        payload: { branchId, expectedRevisionId, action_id, directCommand: { actionType: 'TOGGLE_MAP_DOOR', payload: { id } } }
      });
      const before = head();
      const fake = await app.inject({
        method: 'POST', url: '/api/campaigns/' + campaignId + '/turns',
        headers: { 'x-seat-token': seatToken },
        payload: { branchId, expectedRevisionId: before, seatId: 'forged-gm',
          directCommand: { actionType: 'TOGGLE_MAP_DOOR', payload: { id: 'd_lock' } } }
      });
      expect(fake.statusCode).toBe(403);
      const missing = await doorTurn('d_missing', seatToken);
      const hidden = await doorTurn('d_sec', seatToken);
      expect.soft([missing.statusCode, missing.body]).toEqual([hidden.statusCode, hidden.body]);
      for (const token of ['', 'invalid-seat-token']) {
        expect.soft((await doorTurn('d_lock', token)).statusCode).toBe(403);
      }
      expect(head()).toBe(before);
      for (const action of ['flip-closed', 'flip-open']) {
        const base = head();
        const first = await doorTurn('d_pub', seatToken, action, base);
        expect(first.statusCode).toBe(200);
        const changed = head();
        expect(changed).not.toBe(base);
        const retry = await doorTurn('d_pub', seatToken, action, base);
        expect(retry.statusCode).toBe(200);
        expect(head()).toBe(changed);
        const live = repo.reconstructStateAtRevision(repo.getCampaign(campaignId)!, changed);
        expect(live.state.tacticalMap?.doors?.find(d => d.id === 'd_pub')?.open).toBe(action === 'flip-open');
      }

      const checkpoint = await waitForMsg(playerWs.messages, m =>
        m.type === 'turn_adjudicated' && (m.revision as { id: string }).id === head());
      const lightBase = head();
      const switchLight = (id: string) => app.inject({
        method: 'POST', remoteAddress: '203.0.113.10', url: '/api/campaigns/' + campaignId + '/turns',
        headers: { 'x-seat-token': seatToken },
        payload: { branchId, expectedRevisionId: lightBase, action_id: 'switch-' + id,
          directCommand: { actionType: 'TOGGLE_MAP_LIGHT', payload: { id } } }
      });
      const unknown = await switchLight('missing');
      expect(unknown.statusCode).toBe(403);
      for (const id of ['l_secret', 'l_lock', 'invalid.id']) {
        const res = await switchLight(id);
        expect([res.statusCode, res.body]).toEqual([403, unknown.body]);
      }
      expect((await switchLight('l1')).statusCode).toBe(200);
      const lightHead = head();
      expect((await switchLight('l1')).statusCode).toBe(200);
      expect(head()).toBe(lightHead);
      for (const open of [true, false]) {
        const res = await app.inject({
          method: 'POST', url: '/api/campaigns/' + campaignId + '/turns',
          payload: { branchId, expectedRevisionId: head(),
            directCommand: { actionType: 'TOGGLE_MAP_DOOR', seatRole: 'gm', payload: { id: 'd_sec', open } } }
        });
        expect(res.statusCode).toBe(200);
        for (const client of [playerWs, displayWs]) {
          const frame = await waitForMsg(client.messages, m =>
            m.type === 'turn_adjudicated' && (m.revision as { id: string }).id === head());
          expect(JSON.stringify(frame)).not.toMatch(/PRIVATE_LAMP|l_secret/);
          expect(frame.events).toEqual([]);
          expect(JSON.stringify(frame).includes('SECRET_VAULT_DOOR')).toBe(open);
        }
      }
      for (const query of ['token=' + seatToken, 'displayCode=' + room.roomCode]) {
        const resumed = await connectWs(wsBase + '/api/campaigns/' + campaignId + '/ws?' + query +
          '&last_seen_seq=' + checkpoint.room_seq + '&room_epoch=' + checkpoint.room_epoch);
        await waitForMsg(resumed.messages, m => m.type === 'sync_caught_up');
        const frames = resumed.messages.filter(m => m.type === 'turn_adjudicated' && m.replay);
        expect(JSON.stringify(frames)).not.toMatch(/PRIVATE_LAMP|l_secret/);
        expect(frames.length).toBeGreaterThanOrEqual(2);
        expect.soft(JSON.stringify(frames).includes('SECRET_VAULT_DOOR')).toBe(false);
        expect(JSON.stringify(frames.at(-1))).toContain('sec_wall_0');
      }

      // Archive export/import preserves walls, doors, lights, presetId, dynamicVision and batch moves
      const exported = exportCampaignArchive(repo, campaignId);
      const restored = importCampaignArchive(repo, exported.bytes, 'RESTORED-V22');
      const restoredState = repo.reconstructStateAtRevision(
        restored,
        repo.getBranch(restored.activeBranchId)!.headRevisionId
      ).state;
      expect(restoredState.tacticalMap?.presetId).toBe('map_celadon_pawnshop');
      expect(restoredState.tacticalMap?.walls).toHaveLength(1);
      expect(restoredState.tacticalMap?.doors?.find((d) => d.id === 'd_pub')?.open).toBe(true);
      expect(restoredState.tacticalMap?.lights).toHaveLength(3);
      expect(restoredState.tacticalMap?.lights?.[0].enabled).toBe(false);
      expect(restoredState.tacticalMap?.lights?.[2].secret).toBe(true);
      expect(restoredState.tacticalMap?.dynamicVision).toBe(true);
      expect(restoredState.tacticalMap?.tokens.find((t) => t.id === 'pc_1')?.x).toBe(288);
    } finally {
      await app.close();
    }
  });
});
