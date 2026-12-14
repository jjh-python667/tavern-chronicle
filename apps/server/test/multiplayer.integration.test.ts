import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { estimateTokens, FixedDiceSource, MODULE_BLACKWOOD_MANOR, MODULE_MIDNIGHT_DORM_404, MODULE_GREYSTONE_RUINS } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { extractJsonObject, type LlmAdapter, type StreamNarrationInput } from '../src/llm/adapter.js';
import { AnthropicAdapter } from '../src/llm/anthropic.js';
import { MockLlmAdapter } from '../src/llm/mock.js';
import { OpenAiCompatAdapter } from '../src/llm/openai-compat.js';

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

  it('keeps assets scoped and syncs projected maps, including hide-after-move, forks and restart', async () => {
    const dbPath = makeTempDb();
    const adapter = new MockLlmAdapter();
    const narration = vi.spyOn(adapter, 'streamNarration');
    const { app, repo, orchestrator } = await createServerApp({ dbPath, adapterOverride: { narrator: adapter, gmIntent: adapter } });
    const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
    const campaignId = camp.id;
    const branchId = camp.activeBranchId;
    const root = repo.getBranch(branchId)!.headRevisionId;
    const url = '/api/campaigns/' + campaignId;
    const seats = repo.getSeats(campaignId).filter(s => s.role === 'player' && !s.claimedBy);
    const roomCode = repo.getCampaignRoom(campaignId).roomCode;
    const seat = repo.joinRoom({ roomCode, playerName: '阿岚', seatId: seats[0].id });
    const guest = { 'x-seat-token': seat.token };
    const other = repo.listCampaigns().find(c => c.id !== campaignId)!;
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const ws = await connectWs(address.replace('http', 'ws') + url + '/ws?token=' + seat.token);
    const post = (actionType: string, payload: object, asGuest = false) => app.inject({
      method: 'POST', url: url + '/turns', headers: asGuest ? guest : {}, payload: {
        branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, directCommand: { actionType, payload }
      }
    });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    const upload = (mime: string, payload = png, headers = {}) => app.inject({
      method: 'POST', url: url + '/assets', headers: { 'content-type': mime, ...headers }, payload
    });
    const gmMap = () => orchestrator.getCampaignView(campaignId, branchId, 'gm').projectedState.tacticalMap!;
    let finalMap;
    let forkId = '';
    try {
      expect((await upload('image/png', png, guest)).statusCode).toBe(403);
      expect((await upload('image/jpeg')).statusCode).toBe(400);
      expect((await upload('image/svg+xml')).statusCode).toBe(415);
      expect((await upload('image/png', Buffer.alloc(6 * 1024 * 1024 + 1))).statusCode).toBe(413);
      const asset = (await upload('image/png')).json();
      expect(asset).toMatchObject({ mimeType: 'image/png', byteSize: png.length });
      const path = '/assets/' + asset.assetId;
      const get = await app.inject({ method: 'GET', url: url + path, headers: guest });
      expect(get.rawPayload).toEqual(png);
      expect((await app.inject({ method: 'GET', url: url + path, headers: { ...guest, 'if-none-match': String(get.headers.etag) } })).statusCode).toBe(304);
      for (const headers of [guest, {}]) {
        expect((await app.inject({ method: 'GET', url: '/api/campaigns/' + other.id + path, headers })).statusCode).toBe(403);
      }
      const board = { assetId: asset.assetId, width: 800, height: 600, grid: { size: 50 } };
      expect((await app.inject({ method: 'POST', url: '/api/campaigns/' + other.id + '/turns',
        payload: { branchId: other.activeBranchId, expectedRevisionId: repo.getBranch(other.activeBranchId)!.headRevisionId,
          directCommand: { actionType: 'SET_TACTICAL_MAP', payload: board } } })).statusCode).toBe(403);
      for (const action of ['SET_TACTICAL_MAP','UPSERT_MAP_TOKEN','REMOVE_MAP_TOKEN','UPDATE_MAP_FOG']) {
        expect((await post(action, board, true)).statusCode).toBe(403);
      }
      expect((await post('SET_TACTICAL_MAP', board)).body).toContain('event: done');
      const pc = { id: 'hero', label: '调查员', actorId: seat.seat.actorId, kind: 'pc', x: 10, y: 20 };
      const enemy = { id: 'invisible', label: '暗处的客人', kind: 'monster', x: 60, y: 30, hidden: true };
      await post('UPSERT_MAP_TOKEN', { tokens: [pc, enemy, { ...pc, id: 'other', actorId: seats[1].actorId }] });
      const move = { id: 'hero', x: 135, y: 230 };
      for (const id of ['other', 'invisible', 'absent']) {
        expect((await post('MOVE_MAP_TOKEN', { ...move, id }, true)).statusCode).toBe(403);
      }
      await post('UPSERT_MAP_TOKEN', { ...pc, locked: true });
      expect((await post('MOVE_MAP_TOKEN', move, true)).statusCode).toBe(403);
      await post('UPSERT_MAP_TOKEN', pc);
      const res = await post('MOVE_MAP_TOKEN', move, true);
      expect(res.body).toContain('event: done');
      expect(res.body).not.toMatch(/invisible|暗处的客人/);
      const anchor = repo.getBranch(branchId)!.headRevisionId;
      const packet = await ws.waitFor(m => m.type === 'turn_adjudicated' && JSON.stringify(m).includes(anchor));
      expect(packet).toMatchObject({ mapOnly: true, state: { tacticalMap: { tokens: [expect.objectContaining(move), expect.anything()] } } });
      expect(JSON.stringify(ws.messages)).not.toMatch(/invisible|暗处的客人/);
      await post('UPSERT_MAP_TOKEN', { ...pc, ...move, hidden: true });
      const hiddenRev = repo.getBranch(branchId)!.headRevisionId;
      const hidden = await ws.waitFor(m => m.type === 'turn_adjudicated' && JSON.stringify(m).includes(hiddenRev));
      expect(JSON.stringify(hidden)).not.toContain('"hero"');
      expect((await post('MOVE_MAP_TOKEN', move, true)).statusCode).toBe(403);
      const player = await app.inject({ method: 'GET', url: url + '/state', headers: guest });
      expect(player.body).not.toMatch(/invisible|暗处的客人|"hero"/);
      const fog = { enabled: true, shapes: [{ id: 'veil', mode: 'cover', points: [{ x: 0, y: 0 }, { x: 700, y: 0 }, { x: 0, y: 500 }] }] };
      await post('UPDATE_MAP_FOG', fog);
      await post('REMOVE_MAP_TOKEN', { id: 'other' });
      finalMap = gmMap();
      expect(finalMap.fog).toEqual(fog);
      expect(finalMap.tokens).toHaveLength(2);
      expect(narration).not.toHaveBeenCalled();
      const state = orchestrator.getCampaignView(campaignId, branchId, 'gm').projectedState;
      expect(state.round).toBe(0);
      const { allEvents } = repo.reconstructStateAtRevision(camp, repo.getBranch(branchId)!.headRevisionId);
      expect(JSON.stringify(allEvents)).not.toContain('iVBOR');
      expect(allEvents).toHaveLength(8);
      const fork = repo.forkBranch({ campaignId, sourceBranchId: branchId, fromRevisionId: anchor });
      forkId = fork.id;
      const before = orchestrator.getCampaignView(campaignId, forkId, 'gm').projectedState.tacticalMap!;
      expect(before.fog.enabled).toBe(false);
      expect(before.tokens[0]).toMatchObject({ ...move, hidden: false });
      await orchestrator.executeTurn({ campaignId, branchId: forkId, expectedRevisionId: anchor, isGmAuthorized: true,
        directCommand: { actionType: 'SET_TACTICAL_MAP', payload: { ...board, assetId: null } } }, () => {});
      expect(gmMap()).toEqual(finalMap);
      await expect(orchestrator.swipeRevision({ campaignId, branchId, revisionId: anchor }, () => {})).rejects.toThrow();
      expect(gmMap()).toEqual(finalMap);
      expect(narration).not.toHaveBeenCalled();
      expect(repo.reconstructStateAtRevision(camp, root).state.tacticalMap).toBeUndefined();
    } finally { ws.close(); await app.close(); }
    const restart = await createServerApp({ dbPath });
    try {
      expect(restart.orchestrator.getCampaignView(campaignId, branchId, 'gm').projectedState.tacticalMap).toEqual(finalMap);
      expect(restart.orchestrator.getCampaignView(campaignId, forkId).projectedState.tacticalMap?.tokens).toEqual([]);
      expect(restart.repo.getAsset(campaignId, finalMap!.assetId!).bytes).toEqual(png);
    } finally { await restart.app.close(); }
  });

  it('scopes ephemeral pings to campaign and branch, authenticates names, limits bursts and ignores invalid points', async () => {
    const { app, repo } = await createServerApp({ dbPath: makeTempDb() });
    const sockets: RecordedWs[] = [];
    try {
      const [a, b] = repo.listCampaigns();
      const main = repo.getBranch(a.activeBranchId)!;
      const fork = repo.forkBranch({ campaignId: a.id, sourceBranchId: main.id, fromRevisionId: main.headRevisionId });
      const before = repo.getAllCampaignRevisionsCount(a.id);
      const base = (await app.listen({ host: '127.0.0.1', port: 0 })).replace('http', 'ws');
      for (const [camp, branch] of [[a.id, fork.id], [a.id, fork.id], [a.id, main.id], [b.id, b.activeBranchId]]) {
        sockets.push(await connectWs(base + '/api/campaigns/' + camp + '/ws?branchId=' + branch));
      }
      const send = (x: number, branchId = fork.id) => sockets[0].ws.send(JSON.stringify({
        type: 'map_ping', x, y: 20, branchId, playerName: '冒名', color: '#998877'
      }));
      send(-100); send(100, main.id); send(55); send(99);
      const ping = await sockets[1].waitFor(m => m.type === 'map_ping');
      expect(ping).toMatchObject({ x: 55, y: 20, playerName: '房主', color: '#998877', branchId: fork.id });
      sockets[0].ws.send(JSON.stringify({ type: 'ping' }));
      await sockets[0].waitFor(m => m.type === 'pong');
      expect(sockets.map(s => s.messages.filter(m => m.type === 'map_ping').length)).toEqual([1, 1, 0, 0]);
      expect(repo.getAllCampaignRevisionsCount(a.id)).toBe(before);
    } finally { for (const s of sockets) s.close(); await app.close(); }
  });

  it('plays 404 to its ending with atomic checks, WS projection, retries, Swipe and restart', async () => {
    const dbPath = makeTempDb();
    const rng = new FixedDiceSource({ d100Results: [97, 14, 12, 19, 100, 20], notationTotals: [3] });
    const { app, repo, orchestrator } = await createServerApp({ dbPath, rng });
    const campaign = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
    const id = campaign.id;
    const branchId = campaign.activeBranchId;
    const root = repo.getBranch(branchId)!.headRevisionId;
    const view = () => orchestrator.getCampaignView(id, branchId);
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const room = repo.getCampaignRoom(id);
    const joined = await app.inject({ method: 'POST', url: '/api/rooms/join', payload: {
      roomCode: room.roomCode, playerName: '夏', seatId: repo.getSeats(id).find(s => s.actorId === 'inv_dorm_linxia')!.id
    } });
    const token = joined.json().token;
    const ws = await connectWs(address.replace(/^http/, 'ws') + '/api/campaigns/' + id + '/ws?audience=player&token=' + token);
    const turn = async (input: string, expectedRevisionId = view().activeBranch.headRevisionId) => {
      const res = await app.inject({ method: 'POST', url: '/api/campaigns/' + id + '/turns',
        headers: { 'x-seat-token': token }, payload: { input, branchId, expectedRevisionId, commandId: 'try-' + expectedRevisionId } });
      expect(res.body).not.toContain('event: error');
      expect(res.body).toContain('"telemetry":null');
      return view().timeline.at(-1)!;
    };
    let finalState;
    try {
      const fail = await turn('走进值班室检查登记簿');
      expect(fail.events.map(e => e.eventType)).toEqual(['SKILL_CHECK_RESOLVED']);
      expect(view().projectedState.scene.location).toContain('门厅');
      const success = await turn('走进值班室检查登记簿');
      expect(success.events.map(e => e.eventType)).toEqual(['SKILL_CHECK_RESOLVED', 'CLUE_REVEALED', 'SCENE_CHANGED']);
      expect(success.activeNarration?.content).toContain('404 备用钥匙');
      const packet = await ws.waitFor(m => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('clue_guard_log'));
      expect(packet.events).toEqual(success.events);
      expect(JSON.stringify(packet)).not.toMatch(/SECRET_|317Hz|gmNotes/);
      expect((await turn('走进值班室检查登记簿', fail.revision.id)).revision.id).toBe(success.revision.id);
      await turn('检查三楼储物柜');
      await turn('进入404实验室');
      expect((await turn('翻阅实验日志')).activeNarration?.content).toContain('317Hz');
      const failure = await turn('把示波器调到317Hz');
      expect(failure.events).toHaveLength(1);
      expect(failure.events[0].payload).toMatchObject({ success: false, sanLoss: 3, lossNotation: '1d4' });
      const end = await turn('把示波器调到317Hz');
      expect(end.events.map(e => e.eventType)).toEqual(['SAN_CHECK_RESOLVED', 'CLUE_REVEALED']);
      expect(end.activeNarration?.content).toContain('周屿恢复意识');
      finalState = view().projectedState;
      expect(finalState.discoveredClues).toHaveLength(4);
      await orchestrator.swipeRevision({ campaignId: id, branchId, revisionId: success.revision.id }, () => {});
      const fork = orchestrator.getCampaignView(id);
      expect(fork.activeBranch.id).not.toBe(branchId);
      for (const path of ['state', 'export-log']) {
        const other = await app.inject({ method: 'GET', headers: { 'x-seat-token': token },
          url: '/api/campaigns/' + id + '/' + path + '?branchId=' + branchId });
        expect(other.statusCode).toBe(403);
      }
      expect(fork.projectedState.discoveredClues).toHaveLength(1);
      expect(fork.timeline.at(-1)?.events).toEqual(success.events);
      expect(JSON.stringify(fork)).not.toContain('317Hz');
      expect(view().projectedState).toEqual(finalState);
      const rewind = repo.forkBranch({ campaignId: id, sourceBranchId: branchId, fromRevisionId: root });
      expect(orchestrator.getCampaignView(id, rewind.id).projectedState.discoveredClues).toEqual([]);
    } finally {
      ws.close();
      await app.close();
    }
    const restarted = await createServerApp({ dbPath });
    try {
      expect(restarted.orchestrator.getCampaignView(id, branchId).projectedState).toEqual(finalState);
    } finally { await restarted.app.close(); }
  });

  it('keeps public state through 36 turns in a 4K window, including an automatic summary without private events', async () => {
    const prompts: string[] = [];
    const adapter = new MockLlmAdapter();
    adapter.streamNarration = async input => {
      const prompt = input.messages.map(m => m.content).join('\n');
      expect(estimateTokens(prompt) + input.maxTokens).toBeLessThanOrEqual(4096);
      prompts.push(prompt);
      return '叙事正文'.repeat(600);
    };
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(), rng: new FixedDiceSource({ d100Results: [20] }),
      adapterOverride: { narrator: adapter, gmIntent: adapter }
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const campaignId = camp.id;
      const branchId = camp.activeBranchId;
      repo.saveSettings({ ...repo.getSettings(), contextWindowTokens: 4096, maxOutputTokens: 768,
        autoSummaryInterval: 12, customSystemPrompt: '风格'.repeat(2000) });
      const tick = (input: string) => orchestrator.executeTurn({ campaignId, branchId,
        expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input, isGmAuthorized: true }, () => {});
      await tick('走进值班室检查登记簿');
      await tick('/rh 1d6 机密暗骰');
      const seats = repo.getSeats(campaignId);
      await orchestrator.executeTurn({ campaignId, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
        directCommand: { actionType: 'WHISPER', payload: { targetSeatId: seats.at(-1)!.id, text: '机密私聊' } } }, () => {});
      for (let i = 2; i <= 36; i++) await tick('记下门牌编号' + i);
      const view = orchestrator.getCampaignView(campaignId);
      expect(view.lastTelemetry).toBeNull();
      expect(view.projectedState.rollingSummary).toContain('门牌编号36');
      expect(view.timeline.flatMap(t => t.events).filter(e => e.eventType === 'SUMMARY_UPDATED')).toHaveLength(3);
      expect(prompts).toHaveLength(36);
      expect(prompts.join('')).not.toMatch(/机密私聊|机密暗骰|SECRET_TAPE|317Hz/);
      for (const text of ['一楼值班室', '撕碎的值班登记压痕', 'SAN ', '门牌编号35', '门牌编号36']) {
        expect(prompts.at(-1)).toContain(text);
      }
    } finally { await app.close(); }
  });

  it('rejects forged outcomes, invalid skills and unearned D&D clues, including direct-command payloads', async () => {
    const adapter = new MockLlmAdapter();
    adapter.streamNarration = async () => '继续';
    const rng = new FixedDiceSource({ notationTotals: [19] });
    const { app, repo, orchestrator } = await createServerApp({ dbPath: makeTempDb(), rng,
      adapterOverride: { narrator: adapter, gmIntent: adapter } });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_GREYSTONE_RUINS });
      const campaignId = camp.id;
      const branchId = camp.activeBranchId;
      const view = () => orchestrator.getCampaignView(campaignId);
      const params = () => ({ campaignId, branchId, expectedRevisionId: view().activeBranch.headRevisionId });
      const clueId = 'clue_goblin_trail';
      const payload = { actorId: 'forged', skillName: '察觉', roll: 1, onSuccess: { clueId } };
      await orchestrator.executeTurn({ ...params(), directCommand: { actionType: 'ATTEMPT_CHECK', payload: {
        ...payload, actorId: Object.keys(view().projectedState.investigators)[0] } } }, () => {});
      expect(view().projectedState.discoveredClues).toEqual([]);
      for (const actionType of ['SAN_CHECK', 'REVEAL_CLUE', 'ATTEMPT_CHECK'] as const) {
        adapter.proposeIntent = async () => ({ actionType, payload: { ...payload, clueId, skillName: '伪造' }, onSuccess: { clueId } });
        await orchestrator.executeTurn({ ...params(), input: '检查门楼' }, () => {});
        expect(view().timeline.at(-1)?.events.map(e => e.eventType)).toEqual(['DIALOGUE_SPOKEN']);
      }
      adapter.proposeIntent = async () => ({ actionType: 'ATTEMPT_CHECK', payload,
        onSuccess: { clueId, locationId: 'loc_rune_hall' } });
      await orchestrator.executeTurn({ ...params(), input: '查看营地' }, () => {});
      expect(view().projectedState.discoveredClues).toEqual([]);
      await orchestrator.executeTurn({ ...params(), input: '仔细检查门楼' }, () => {});
      const events = view().timeline.at(-1)!.events;
      expect(events.map(e => e.eventType)).toEqual(['SKILL_CHECK_RESOLVED', 'CLUE_REVEALED']);
      expect(events[0].payload).toMatchObject({ dieType: 'd20', roll: 19, reason: '仔细检查门楼' });
      expect(view().projectedState.scene.location).toBe(MODULE_GREYSTONE_RUINS.scene.location);
    } finally { await app.close(); }
  });

  it('keeps text corrections on their branch without modifying original records', async () => {
    const { repo, orchestrator, app } = await createServerApp({ dbPath: makeTempDb() });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_BLACKWOOD_MANOR, mode: 'human_gm' });
      const campaignId = camp.id;
      const sourceBranchId = camp.activeBranchId;
      await orchestrator.executeTurn({ campaignId, branchId: sourceBranchId,
        expectedRevisionId: repo.getBranch(sourceBranchId)!.headRevisionId, input: '原始发言' }, () => {});
      const view = () => orchestrator.getCampaignView(campaignId);
      const ev = view().timeline.at(-1)!.events[0];
      const opening = view().timeline[0].activeNarration!;
      const branch = repo.forkBranch({ campaignId, sourceBranchId, fromRevisionId: ev.revisionId });
      repo.updateDialogueEventText(campaignId, ev.id, '校对稿');
      repo.updateNarrationContent(campaignId, opening.id, '开场校对');
      expect(view().timeline.at(-1)?.events[0].payload.text).toBe('校对稿');
      expect(view().timeline[0].activeNarration?.content).toBe('开场校对');
      expect(repo.getEventsForRevisions([ev.revisionId])[0].payload.text).toBe('原始发言');
      expect(JSON.stringify(orchestrator.getCampaignView(campaignId, sourceBranchId))).not.toContain('校对');
      repo.forkBranch({ campaignId, sourceBranchId: branch.id, fromRevisionId: ev.revisionId });
      expect(view().timeline.at(-1)?.events[0].payload.text).toBe('校对稿');
    } finally { await app.close(); }
  });

  it('isolates the judge key and prompt from the narrator using actual OpenAI-compatible request bodies', async () => {
    const { repo, orchestrator, app } = await createServerApp({ dbPath: makeTempDb(), rng: new FixedDiceSource({ d100Results: [9] }) });
    const calls: Array<{ url: string; auth: string | null; body: string }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      calls.push({ url: String(url), auth: new Headers(init?.headers).get('authorization'), body: String(init?.body) });
      if (String(url).includes('127.0.0.1')) {
        return Response.json({ choices: [{ message: { content: JSON.stringify({
          actionType: 'ATTEMPT_CHECK', payload: { skillName: '侦查', difficulty: 'hard', roll: 99, bonusDice: 2 },
          onSuccess: { clueId: 'clue_cult_letter', title: '模型伪造内容' }
        }) } }] });
      }
      return new Response('data: {"choices":[{"delta":{"content":"你找到了信。"}}]}\n\ndata: [DONE]\n\n');
    });
    try {
      repo.saveSettings({ ...repo.getSettings(), provider: 'openai-compat', apiKey: 'narrator-key',
        baseUrl: 'https://example.invalid/v1', model: 'story', gmIntentBaseUrl: 'http://127.0.0.1:11434/v1', gmIntentModel: 'fast' });
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_BLACKWOOD_MANOR, mode: 'ai_gm' });
      const branchId = camp.activeBranchId;
      await orchestrator.executeTurn({ campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
        input: '搜查书桌暗格' }, () => {});
      expect(calls).toHaveLength(2);
      expect(calls[0].auth).toBeNull();
      expect(calls[0].body).toContain('onSuccess');
      expect(calls[1].auth).toBe('Bearer narrator-key');
      expect(calls[1].body).toContain('搜查书桌暗格');
      expect(calls[1].body).toContain('献祭名单');
      expect(calls[1].body).not.toMatch(/模型伪造内容|SECRET_GHOUL|候选线索/);
      const result = orchestrator.getCampaignView(camp.id).timeline.at(-1)!;
      expect(result.events[0].payload).toMatchObject({ roll: 9, bonusDice: 0 });
      expect(result.activeNarration?.content).toBe('你找到了信。');
    } finally { fetchSpy.mockRestore(); await app.close(); }
  });

  it('aborts before committing an intent and keeps a retryable revision if narration fails after commit', async () => {
    const adapter = new MockLlmAdapter();
    const abort = new AbortController();
    const { app, repo, orchestrator } = await createServerApp({ dbPath: makeTempDb(),
      adapterOverride: { gmIntent: adapter, narrator: adapter } });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;
      const expectedRevisionId = repo.getBranch(branchId)!.headRevisionId;
      const params = { campaignId: camp.id, branchId, expectedRevisionId };
      adapter.proposeIntent = async input => {
        expect(input.signal?.aborted).toBe(false);
        abort.abort();
        expect(input.signal?.aborted).toBe(true);
        return { actionType: 'SPEAK', payload: {} };
      };
      await expect(orchestrator.executeTurn({ ...params, input: '行动', signal: abort.signal }, () => {})).rejects.toThrow();
      expect(repo.getBranch(branchId)!.headRevisionId).toBe(expectedRevisionId);
      adapter.streamNarration = async () => { throw new Error('upstream-private-debug'); };
      await orchestrator.executeTurn({ ...params, input: '/rc 侦查' }, () => {});
      const view = () => orchestrator.getCampaignView(camp.id);
      const turn = view().timeline.at(-1)!;
      expect(turn.activeNarration?.content).toContain('无需再次投骰');
      expect(JSON.stringify(view())).not.toContain('upstream-private-debug');
      adapter.streamNarration = async () => '重新叙事';
      await orchestrator.swipeRevision({ ...params, revisionId: turn.revision.id }, () => {});
      expect(view().timeline.at(-1)?.events).toEqual(turn.events);
      expect(view().timeline.at(-1)?.activeNarration?.content).toBe('重新叙事');
    } finally { await app.close(); }
  });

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

  it('binds an editable starting character when a script has no preset cards', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:' });
    try {
      for (const module of [MODULE_MIDNIGHT_DORM_404, MODULE_GREYSTONE_RUINS]) {
        const campaign = repo.createCampaignFromModule({ modulePack: { ...module, presetInvestigators: [] } });
        const seat = repo.getSeats(campaign.id).find(s => s.role === 'player')!;
        const head = repo.getBranch(campaign.activeBranchId)!.headRevisionId;
        const read = () => repo.reconstructStateAtRevision(campaign, head).state.investigators[seat.actorId!];
        const actor = read();
        expect(actor.id).toBe(seat.actorId);
        expect(actor.skills).toHaveProperty(module.rulesetPackId === 'dnd5e-subset' ? '近战攻击' : '格斗');
        expect(read()).toEqual(actor);
      }
    } finally {
      await app.close();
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

  it('supports v0.3 chargen, D&D 5e ruleset, point-to-roll, seat-scoped handouts, scene/initiative/sheet updates, inline edits, rolling summary, and docx import', async () => {
    function crc32(buf: Buffer): number {
      let crc = 0xffffffff;
      for (let i = 0; i < buf.length; i++) {
        crc ^= buf[i];
        for (let b = 0; b < 8; b++) {
          crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
      }
      return (crc ^ 0xffffffff) >>> 0;
    }

    function buildMinimalDocxBase64(files: Array<{ name: string; content: string }>): string {
      const localParts: Buffer[] = [];
      const centralParts: Buffer[] = [];
      let offset = 0;

      for (const file of files) {
        const nameBuf = Buffer.from(file.name, 'utf8');
        const dataBuf = Buffer.from(file.content, 'utf8');
        const crc = crc32(dataBuf);

        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034b50, 0);
        localHeader.writeUInt16LE(20, 4);
        localHeader.writeUInt16LE(0x0800, 6);
        localHeader.writeUInt16LE(0, 8);
        localHeader.writeUInt16LE(0, 10);
        localHeader.writeUInt16LE(0, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(dataBuf.length, 18);
        localHeader.writeUInt32LE(dataBuf.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28);
        localParts.push(localHeader, nameBuf, dataBuf);

        const cdHeader = Buffer.alloc(46);
        cdHeader.writeUInt32LE(0x02014b50, 0);
        cdHeader.writeUInt16LE(20, 4);
        cdHeader.writeUInt16LE(20, 6);
        cdHeader.writeUInt16LE(0x0800, 8);
        cdHeader.writeUInt16LE(0, 10);
        cdHeader.writeUInt16LE(0, 12);
        cdHeader.writeUInt16LE(0, 14);
        cdHeader.writeUInt32LE(crc, 16);
        cdHeader.writeUInt32LE(dataBuf.length, 20);
        cdHeader.writeUInt32LE(dataBuf.length, 24);
        cdHeader.writeUInt16LE(nameBuf.length, 28);
        cdHeader.writeUInt16LE(0, 30);
        cdHeader.writeUInt16LE(0, 32);
        cdHeader.writeUInt16LE(0, 34);
        cdHeader.writeUInt16LE(0, 36);
        cdHeader.writeUInt32LE(0, 38);
        cdHeader.writeUInt32LE(offset, 42);
        centralParts.push(cdHeader, nameBuf);

        offset += 30 + nameBuf.length + dataBuf.length;
      }

      const cdBuf = Buffer.concat(centralParts);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(0, 4);
      eocd.writeUInt16LE(0, 6);
      eocd.writeUInt16LE(files.length, 8);
      eocd.writeUInt16LE(files.length, 10);
      eocd.writeUInt32LE(cdBuf.length, 12);
      eocd.writeUInt32LE(offset, 16);
      eocd.writeUInt16LE(0, 20);

      return Buffer.concat([...localParts, cdBuf, eocd]).toString('base64');
    }

    const dbPath = makeTempDb();
    const srv = await createServerApp({
      dbPath,
      rng: new FixedDiceSource({ notationTotals: [12, 11, 13, 10, 12, 9, 14, 11, 10, 15, 14, 13, 10, 12, 8, 6, 17] })
    });

    try {
      // 1. Chargen API for CoC 7e & D&D 5e
      const cocGen = await srv.app.inject({
        method: 'POST',
        url: '/api/chargen',
        payload: { rulesetPackId: 'coc7e-subset', name: '陆遥', occupation: '民俗学者' }
      });
      expect(cocGen.statusCode).toBe(200);
      expect(cocGen.json().investigator.name).toBe('陆遥');
      expect(cocGen.json().investigator.attributes).toBeTruthy();

      const dndGen = await srv.app.inject({
        method: 'POST',
        url: '/api/chargen',
        payload: { rulesetPackId: 'dnd5e-subset', name: '艾拉', occupation: '精灵游侠' }
      });
      expect(dndGen.statusCode).toBe(200);
      expect(dndGen.json().investigator.ac).toBeGreaterThanOrEqual(10);

      // 2. Launch D&D 5e Greystone Ruins module in human_gm mode
      const launchRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_greystone_ruins/launch',
        payload: { mode: 'human_gm' }
      });
      expect(launchRes.statusCode).toBe(200);
      const campaign = launchRes.json().campaign as { id: string; rulesetPackId: string; activeBranchId: string };
      expect(campaign.rulesetPackId).toBe('dnd5e-subset');

      const roomRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${campaign.id}/room` });
      const roomCode = roomRes.json().roomCode as string;
      const preview = (await srv.app.inject({ method: 'GET', url: `/api/rooms/preview?code=${roomCode}` })).json() as {
        seats: Array<{ id: string; name: string; role: string; claimedBy?: string | null }>;
      };
      const unclaimed = preview.seats.filter((s) => s.role === 'player' && !s.claimedBy);
      expect(unclaimed.length).toBeGreaterThanOrEqual(1);

      const joinARes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '同学甲', seatId: unclaimed[0].id }
      });
      expect(joinARes.statusCode).toBe(200);
      const pA = joinARes.json() as { token: string; seat: { id: string; actorId: string } };

      const joinBRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '同学乙', occupation: '半身人游荡者' }
      });
      expect(joinBRes.statusCode).toBe(200);
      const pB = joinBRes.json() as { token: string; seat: { id: string; actorId: string } };

      const getHead = async (): Promise<string> => {
        const st = (await srv.app.inject({ method: 'GET', url: `/api/campaigns/${campaign.id}/state?audience=gm` })).json();
        return (st as { activeBranch: { headRevisionId: string } }).activeBranch.headRevisionId;
      };

      // 3. Seat-scoped handout, scene change, initiative, request check
      const h1 = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_handout_scoped',
          directCommand: {
            actionType: 'SHARE_HANDOUT',
            seatRole: 'gm',
            payload: {
              handoutId: 'handout_rune',
              title: '哥布林符文石板',
              caption: '仅给同学甲看到的秘密密文',
              targetSeatId: pA.seat.id
            }
          }
        }
      });
      expect(h1.statusCode).toBe(200);

      const stateA = (
        await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${campaign.id}/state?audience=player`,
          headers: { 'x-seat-token': pA.token }
        })
      ).json() as { projectedState: { handouts?: unknown[] } };
      const stateB = (
        await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${campaign.id}/state?audience=player`,
          headers: { 'x-seat-token': pB.token }
        })
      ).json() as { projectedState: { handouts?: unknown[] } };
      expect(stateA.projectedState.handouts).toHaveLength(1);
      expect(stateB.projectedState.handouts ?? []).toHaveLength(0);

      // 4. Scene, Initiative & Investigator update
      await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_scene_dnd',
          directCommand: {
            actionType: 'CHANGE_SCENE',
            seatRole: 'gm',
            payload: { location: '坍塌祭坛大厅', time: '午夜', tension: '紧绷' }
          }
        }
      });
      await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_init_dnd',
          directCommand: {
            actionType: 'SET_INITIATIVE',
            seatRole: 'gm',
            payload: {
              active: true,
              round: 1,
              turnIndex: 0,
              entries: [
                { actorId: pA.seat.actorId, name: '角色A', score: 18 },
                { actorId: 'goblin_chief', name: '哥布林酋长', score: 12, isNpc: true }
              ]
            }
          }
        }
      });
      await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_req_dnd',
          directCommand: {
            actionType: 'REQUEST_CHECK',
            seatRole: 'gm',
            payload: { targetSeatId: pA.seat.id, skillName: '察觉', difficulty: 'regular', reason: '留意伏兵' }
          }
        }
      });

      const updInvRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        headers: { 'x-seat-token': pA.token },
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_upd_inv',
          directCommand: {
            actionType: 'UPDATE_INVESTIGATOR',
            payload: {
              actorId: pA.seat.actorId,
              inventory: ['长剑', '哥布林钥匙'],
              notes: '刚击败斥候'
            }
          }
        }
      });
      expect(updInvRes.statusCode).toBe(200);

      // Player A performs D&D advantage check + speech
      const rollRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        headers: { 'x-seat-token': pA.token },
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_dnd_roll',
          input: '/rc 察觉 优势'
        }
      });
      expect(rollRes.statusCode).toBe(200);

      await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/turns`,
        headers: { 'x-seat-token': pA.token },
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          commandId: 'cmd_speak_edit',
          input: '小心石柱后面有动静！'
        }
      });

      // Publish GM narration then inline-edit both event dialogue & narration
      await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/gm/publish`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead(),
          text: '火光摇曳间，两名哥布林弓手现出身影。',
          targetSeatId: null
        }
      });

      const timelineRes = (
        await srv.app.inject({ method: 'GET', url: `/api/campaigns/${campaign.id}/state?audience=gm` })
      ).json() as {
        projectedState: {
          scene: { location: string };
          initiative?: { active: boolean };
          investigators: Record<string, { inventory: string[]; notes?: string }>;
        };
        timeline: Array<{
          events: Array<{ id: string; eventType: string }>;
          activeNarration: { id: string } | null;
        }>;
      };
      expect(timelineRes.projectedState.scene.location).toBe('坍塌祭坛大厅');
      expect(timelineRes.projectedState.initiative?.active).toBe(true);
      expect(timelineRes.projectedState.investigators[pA.seat.actorId].inventory).toEqual(['长剑', '哥布林钥匙']);
      expect(timelineRes.projectedState.investigators[pA.seat.actorId].notes).toBe('刚击败斥候');

      const dialogueEv = timelineRes.timeline.flatMap((t) => t.events).find((e) => e.eventType === 'DIALOGUE_SPOKEN');
      const openNarration = timelineRes.timeline.find((t) => t.activeNarration)?.activeNarration;
      expect(dialogueEv).toBeTruthy();
      expect(openNarration).toBeTruthy();

      const patchEvRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaign.id}/events/${dialogueEv!.id}`,
        payload: { text: '【已校对】大家注意左侧石柱！' }
      });
      expect(patchEvRes.statusCode).toBe(200);

      const patchNarRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaign.id}/narrations/${openNarration!.id}`,
        payload: { content: '【已校对开场】寒风吹过灰岩酒馆木门。' }
      });
      expect(patchNarRes.statusCode).toBe(200);

      // 5. Rolling Summary API
      const sumRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${campaign.id}/summary`,
        payload: {
          branchId: campaign.activeBranchId,
          expectedRevisionId: await getHead()
        }
      });
      expect(sumRes.statusCode).toBe(200);
      expect(String(sumRes.json().summary).length).toBeGreaterThan(5);

      const afterCheckState = (
        await srv.app.inject({ method: 'GET', url: `/api/campaigns/${campaign.id}/state?audience=gm` })
      ).json() as {
        projectedState: { rollingSummary?: string };
        timeline: Array<{
          events: Array<{ id: string; payload: { text?: string } }>;
          activeNarration: { id: string; content: string } | null;
        }>;
      };
      expect(afterCheckState.projectedState.rollingSummary).toBeTruthy();
      expect(JSON.stringify(afterCheckState.timeline)).toContain('【已校对】大家注意左侧石柱！');
      expect(JSON.stringify(afterCheckState.timeline)).toContain('【已校对开场】寒风吹过灰岩酒馆木门。');

      // 6. Real .docx upload -> Heading-to-Markdown -> GM secret lock extraction
      const docxBase64 = buildMinimalDocxBase64([
        {
          name: '[Content_Types].xml',
          content:
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
            '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
            '</Types>'
        },
        {
          name: '_rels/.rels',
          content:
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
            '</Relationships>'
        },
        {
          name: 'word/_rels/document.xml.rels',
          content:
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
            '</Relationships>'
        },
        {
          name: 'word/styles.xml',
          content:
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
            '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>' +
            '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/></w:style>' +
            '</w:styles>'
        },
        {
          name: 'word/document.xml',
          content:
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
            '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>黑山羊古宅</w:t></w:r></w:p>' +
            '<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>公开大厅</w:t></w:r></w:p>' +
            '<w:p><w:r><w:t>门口积满落叶。</w:t></w:r></w:p>' +
            '<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>【GM秘密】地下祭坛真相</w:t></w:r></w:p>' +
            '<w:p><w:r><w:t>DOCX_SECRET_CULT_RITUAL</w:t></w:r></w:p>' +
            '</w:body></w:document>'
        }
      ]);

      const docxImportRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/import',
        payload: {
          kind: 'docx_base64',
          payload: docxBase64,
          titleHint: '黑山羊古宅'
        }
      });
      expect(docxImportRes.statusCode).toBe(200);
      const docxMod = docxImportRes.json().module as {
        title: string;
        loreEntries: Array<{ visibility: string; unlockClueId: string | null; content: string }>;
      };
      expect(docxMod.title).toContain('黑山羊古宅');
      const docxSecret = docxMod.loreEntries.find((l) => l.visibility === 'gm_secret');
      expect(docxSecret).toBeTruthy();
      expect(docxSecret!.unlockClueId).toBeTruthy();
      expect(docxSecret!.content).toContain('DOCX_SECRET_CULT_RITUAL');

      // 7. Local AI runtime auto-discovery endpoint (Host allowed, guest player forbidden)
      const hostLocalRes = await srv.app.inject({
        method: 'GET',
        url: '/api/settings/local-models'
      });
      expect(hostLocalRes.statusCode).toBe(200);
      const localJson = hostLocalRes.json() as {
        runtimes: Array<{ id: string; status: string; models: string[] }>;
      };
      expect(localJson.runtimes.map((r) => r.id)).toEqual(['ollama', 'lmstudio', 'koboldcpp']);

      const guestLocalRes = await srv.app.inject({
        method: 'GET',
        url: '/api/settings/local-models',
        headers: { 'x-seat-token': pA.token }
      });
      expect(guestLocalRes.statusCode).toBe(403);
    } finally {
      await srv.app.close();
    }
  });

  it('v0.4: strips <think> tags, persists sampling/persona settings, patches campaign/card, and imports alternate greetings', async () => {
    const parsed = extractJsonObject(
      '<think>思考草稿里的干扰JSON {"bad": true}</think>\n```json\n{"ok": true, "n": 42}\n```'
    );
    expect(parsed).toEqual({ ok: true, n: 42 });

    const srv = await createServerApp({ dbPath: makeTempDb() });
    try {
      const saveSettingsRes = await srv.app.inject({
        method: 'PUT',
        url: '/api/settings',
        payload: {
          provider: 'mock',
          baseUrl: 'https://api.openai.com/v1',
          apiKey: '',
          model: 'local-mock-chronicle-v1',
          contextWindowTokens: 32768,
          maxOutputTokens: 1024,
          temperature: 0.72,
          topP: 0.91,
          frequencyPenalty: 0.2,
          presencePenalty: 0.15,
          userPersonaName: '艾伦',
          userPersonaDesc: '携带黄铜怀表的民俗学者'
        }
      });
      expect(saveSettingsRes.statusCode).toBe(200);
      expect(saveSettingsRes.json().settings).toMatchObject({
        topP: 0.91,
        frequencyPenalty: 0.2,
        presencePenalty: 0.15,
        userPersonaName: '艾伦',
        userPersonaDesc: '携带黄铜怀表的民俗学者'
      });

      const importCardRes = await srv.app.inject({
        method: 'POST',
        url: '/api/cards/import',
        payload: {
          kind: 'card_json',
          createCampaign: true,
          payload: {
            data: {
              name: '薇薇安',
              description: '守望钟楼的机关师',
              personality: '敏锐',
              scenario: '暴雨夜',
              first_mes: '欢迎，{{user}}。我是{{char}}。',
              alternate_greetings: ['备选开场：{{char}}把伞递给{{user}}。']
            }
          }
        }
      });
      expect(importCardRes.statusCode).toBe(200);
      const campaignId = (importCardRes.json().campaign as { id: string }).id;
      expect(campaignId).toBeTruthy();

      const stateRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state`
      });
      expect(stateRes.statusCode).toBe(200);
      const stateJson = stateRes.json() as {
        timeline: Array<{ narrations: Array<{ content: string; isActive: boolean }> }>;
      };
      expect(stateJson.timeline[0].narrations.length).toBeGreaterThanOrEqual(2);
      expect(stateJson.timeline[0].narrations[0].content).toContain('欢迎，艾伦。我是薇薇安。');
      expect(stateJson.timeline[0].narrations[1].content).toContain('备选开场：薇薇安把伞递给艾伦。');

      const renameRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaignId}`,
        payload: { name: '钟楼暴雨夜·精修版' }
      });
      expect(renameRes.statusCode).toBe(200);

      const patchCharRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaignId}/character`,
        payload: {
          name: '薇薇安·改',
          description: '维修百年座钟的秘密学者',
          personality: '冷静且细心',
          scenario: '钟楼顶层齿轮室',
          narrativeGuidance: '保持第二人称沉浸叙事'
        }
      });
      expect(patchCharRes.statusCode).toBe(200);

      const listRes = await srv.app.inject({ method: 'GET', url: '/api/campaigns' });
      expect(listRes.statusCode).toBe(200);
      const campaigns = listRes.json().campaigns as Array<{ id: string; name: string }>;
      expect(campaigns.find((c) => c.id === campaignId)?.name).toBe('钟楼暴雨夜·精修版');

      const afterStateRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state`
      });
      expect(afterStateRes.statusCode).toBe(200);
      expect(afterStateRes.json().character).toMatchObject({
        name: '薇薇安·改',
        description: '维修百年座钟的秘密学者',
        personality: '冷静且细心',
        scenario: '钟楼顶层齿轮室',
        narrativeGuidance: '保持第二人称沉浸叙事'
      });
    } finally {
      await srv.app.close();
    }
  });

  it('v0.4 review fixes: CORS preflights, reasoning opt-in, Claude sampling, partial large card PATCH & reasoning-only export omission', async () => {
    // 1. OpenAI-compat reasoning opt-in vs default omission + Anthropic Claude sampling safety
    const openAiPayload = [
      'data: {"choices":[{"delta":{"reasoning_content":"私密推理过程"}}]}',
      'data: {"choices":[{"delta":{"content":"最终可见正文"}}]}',
      'data: [DONE]',
      ''
    ].join('\n\n');
    const anthropicPayload = [
      'data: {"type":"content_block_delta","delta":{"text":"Claude回复正文"}}',
      'data: {"type":"message_stop"}',
      ''
    ].join('\n\n');

    const capturedBodies: Array<Record<string, unknown>> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (init?.body) {
        capturedBodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
      }
      if (url.includes('/v1/messages')) {
        return new Response(anthropicPayload, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' }
        });
      }
      return new Response(openAiPayload, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' }
      });
    });

    try {
      const oai = new OpenAiCompatAdapter('https://api.example.com/v1', 'k', 'deepseek-reasoner');
      const draftNoThink = await oai.streamNarration(
        {
          messages: [{ role: 'user', content: 'hi' }],
          temperature: 0.7,
          maxTokens: 256,
          mode: 'human_gm'
        },
        () => {}
      );
      expect(draftNoThink).toBe('最终可见正文');
      expect(draftNoThink).not.toContain('私密推理过程');

      const withThink = await oai.streamNarration(
        {
          messages: [{ role: 'user', content: 'hi' }],
          temperature: 0.7,
          maxTokens: 256,
          includeReasoning: true,
          mode: 'tavern'
        },
        () => {}
      );
      expect(withThink).toContain('<think>\n私密推理过程\n</think>');
      expect(withThink).toContain('最终可见正文');

      const claude = new AnthropicAdapter('', 'ant-key', 'claude-sonnet-4-5');
      const claudeOut = await claude.streamNarration(
        {
          messages: [{ role: 'user', content: 'hi' }],
          temperature: 1.25,
          topP: 0.95,
          maxTokens: 256,
          mode: 'tavern'
        },
        () => {}
      );
      expect(claudeOut).toBe('Claude回复正文');
      const claudeReq = capturedBodies[capturedBodies.length - 1];
      expect(claudeReq.temperature).toBe(1);
      expect('top_p' in claudeReq).toBe(false);
    } finally {
      fetchSpy.mockRestore();
    }

    // 2. Server routes: CORS preflights, partial large card PATCH & reasoning-only log export omission
    const srv = await createServerApp({ dbPath: makeTempDb() });
    try {
      for (const method of ['PATCH', 'DELETE']) {
        const preflight = await srv.app.inject({
          method: 'OPTIONS',
          url: '/api/campaigns/camp_any',
          headers: {
            origin: 'http://tauri.localhost',
            'access-control-request-method': method,
            'access-control-request-headers': 'Content-Type'
          }
        });
        expect(preflight.statusCode).toBe(204);
        expect(String(preflight.headers['access-control-allow-methods'])).toContain(method);
      }

      const longDesc = '长设定文本'.repeat(2600); // > 12000 chars
      const importRes = await srv.app.inject({
        method: 'POST',
        url: '/api/cards/import',
        payload: {
          kind: 'card_json',
          createCampaign: true,
          payload: {
            data: {
              name: '长描述角色',
              description: longDesc,
              first_mes: '开场白内容'
            }
          }
        }
      });
      expect(importRes.statusCode).toBe(200);
      const campaignId = (importRes.json().campaign as { id: string }).id;

      // Rename only — must succeed even though untouched description exceeds 12,000 chars
      const partialPatchRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaignId}/character`,
        payload: { name: '长描述角色·新名字' }
      });
      expect(partialPatchRes.statusCode).toBe(200);
      expect(partialPatchRes.json().character.name).toBe('长描述角色·新名字');
      expect(partialPatchRes.json().character.description.length).toBe(longDesc.length);

      const stRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${campaignId}/state` });
      const narId = (stRes.json().timeline as Array<{ activeNarration: { id: string } }>)[0].activeNarration.id;

      const editNarRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${campaignId}/narrations/${narId}`,
        payload: { content: '<think>only secret reasoning</think>' }
      });
      expect(editNarRes.statusCode).toBe(200);

      for (const format of ['markdown', 'html']) {
        const exportRes = await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${campaignId}/export-log?format=${format}`
        });
        expect(exportRes.statusCode).toBe(200);
        expect(exportRes.body).not.toContain('only secret reasoning');
        expect(exportRes.body).not.toContain('<think>');
      }
    } finally {
      await srv.app.close();
    }
  });

  it('fetches remote relay models across openai-compat (/v1 fallback), anthropic, gemini, and rejects invalid URLs / guest tokens', async () => {
    const srv = await createServerApp({ dbPath: makeTempDb() });
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);

      if (url === 'https://relay.example.com/v1/models') {
        expect(headers.get('authorization')).toBe('Bearer sk-test-relay');
        return new Response(
          JSON.stringify({
            data: [{ id: 'gpt-4o' }, { id: 'deepseek-chat' }, { id: 'gpt-4o' }, { id: ' ' }]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === 'https://no-v1.example.com/models') {
        return new Response('Not Found', { status: 404 });
      }
      if (url === 'https://no-v1.example.com/v1/models') {
        return new Response(
          JSON.stringify({ data: [{ id: 'claude-3-7-sonnet' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === 'https://ant-relay.example.com/v1/models') {
        expect(headers.get('x-api-key')).toBe('ant-secret');
        expect(headers.get('anthropic-version')).toBe('2023-06-01');
        return new Response(
          JSON.stringify({ data: [{ id: 'claude-sonnet-4-20250514' }, { id: 'claude-opus-4-20250514' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.startsWith('https://gem-relay.example.com/v1beta/models?key=gem-secret')) {
        return new Response(
          JSON.stringify({
            models: [
              { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
              { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] },
              { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] }
            ]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Unexpected fetch URL: ' + url, { status: 500 });
    });

    try {
      const oaiRes = await srv.app.inject({
        method: 'POST',
        url: '/api/settings/fetch-models',
        payload: {
          provider: 'openai-compat',
          baseUrl: 'https://relay.example.com/v1/',
          apiKey: 'sk-test-relay'
        }
      });
      expect(oaiRes.statusCode).toBe(200);
      expect(oaiRes.json()).toMatchObject({
        ok: true,
        models: ['deepseek-chat', 'gpt-4o']
      });

      const fallbackRes = await srv.app.inject({
        method: 'POST',
        url: '/api/settings/fetch-models',
        payload: {
          provider: 'openai-compat',
          baseUrl: 'https://no-v1.example.com',
          apiKey: 'sk-test-relay'
        }
      });
      expect(fallbackRes.statusCode).toBe(200);
      expect(fallbackRes.json()).toMatchObject({
        ok: true,
        models: ['claude-3-7-sonnet'],
        suggestedBaseUrl: 'https://no-v1.example.com/v1'
      });

      const antRes = await srv.app.inject({
        method: 'POST',
        url: '/api/settings/fetch-models',
        payload: {
          provider: 'anthropic',
          baseUrl: 'https://ant-relay.example.com',
          apiKey: 'ant-secret'
        }
      });
      expect(antRes.statusCode).toBe(200);
      expect(antRes.json()).toMatchObject({
        ok: true,
        models: ['claude-opus-4-20250514', 'claude-sonnet-4-20250514']
      });

      const gemRes = await srv.app.inject({
        method: 'POST',
        url: '/api/settings/fetch-models',
        payload: {
          provider: 'gemini',
          baseUrl: 'https://gem-relay.example.com/v1beta',
          apiKey: 'gem-secret'
        }
      });
      expect(gemRes.statusCode).toBe(200);
      expect(gemRes.json()).toMatchObject({
        ok: true,
        models: ['gemini-2.5-flash', 'gemini-2.5-pro']
      });

      const invalidUrlRes = await srv.app.inject({
        method: 'POST',
        url: '/api/settings/fetch-models',
        payload: {
          provider: 'openai-compat',
          baseUrl: 'file:///etc/passwd',
          apiKey: ''
        }
      });
      expect(invalidUrlRes.statusCode).toBe(400);

      const campRes = await srv.app.inject({ method: 'GET', url: '/api/campaigns' });
      const seededId = (campRes.json().campaigns as Array<{ id: string }>)[0].id;
      const roomRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${seededId}/room` });
      const { roomCode } = roomRes.json() as { roomCode: string };
      const joinRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '访客玩家' }
      });
      const guestToken = (joinRes.json() as { token: string }).token;

      const guestRes = await srv.app.inject({
        method: 'POST',
        url: '/api/settings/fetch-models',
        headers: { 'x-seat-token': guestToken },
        payload: {
          provider: 'openai-compat',
          baseUrl: 'https://relay.example.com/v1',
          apiKey: 'sk-test'
        }
      });
      expect(guestRes.statusCode).toBe(403);
    } finally {
      fetchSpy.mockRestore();
      await srv.app.close();
    }
  });

  it('keeps real-TCP SSE signal alive after POST body is consumed while still aborting on genuine client disconnect', async () => {
    const mockBase = new MockLlmAdapter();
    let callIndex = 0;
    const signals: Array<AbortSignal | undefined> = [];

    const testNarrator: LlmAdapter = {
      modelId: 'tcp-sse-test-model',
      proposeIntent: (input) => mockBase.proposeIntent(input),
      testConnection: (settings) => mockBase.testConnection(settings),
      async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
        callIndex++;
        signals.push(input.signal);

        if (callIndex <= 2) {
          // Simulate network latency before real API response starts streaming
          await new Promise((resolve) => setTimeout(resolve, 40));
          if (input.signal?.aborted) {
            throw new DOMException('Aborted prematurely', 'AbortError');
          }
          const prose = callIndex === 1 ? '暴雨敲打窗棂，真实回合叙事完整输出。' : '重写后的第二版真实叙事完整输出。';
          onDelta(prose);
          return prose;
        }

        // Turn 3: wait until client genuinely aborts HTTP request
        onDelta('部分片段');
        await new Promise<void>((resolve) => {
          if (input.signal?.aborted) {
            resolve();
            return;
          }
          const timer = setTimeout(resolve, 2500);
          input.signal?.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
        return '部分片段';
      }
    };

    const srv = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: testNarrator, gmIntent: mockBase }
    });

    try {
      const baseUrl = await srv.app.listen({ host: '127.0.0.1', port: 0 });
      const listRes = await fetch(`${baseUrl}/api/campaigns`);
      expect(listRes.status).toBe(200);
      const campaigns = ((await listRes.json()) as { campaigns: Array<{ id: string; activeBranchId: string }> }).campaigns;
      const tavernCamp = campaigns[0];

      const stRes = await fetch(`${baseUrl}/api/campaigns/${tavernCamp.id}/state`);
      const stJson = (await stRes.json()) as { activeBranch: { id: string; headRevisionId: string } };

      // 1. Real HTTP POST SSE /turns must NOT receive an aborted signal after body parsing
      const turnRes = await fetch(`${baseUrl}/api/campaigns/${tavernCamp.id}/turns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: stJson.activeBranch.id,
          expectedRevisionId: stJson.activeBranch.headRevisionId,
          commandId: 'cmd_tcp_turn_1',
          input: '走近吧台点一杯热麦酒'
        })
      });
      expect(turnRes.status).toBe(200);
      const turnSse = await turnRes.text();
      expect(turnSse).toContain('暴雨敲打窗棂，真实回合叙事完整输出。');
      expect(turnSse).not.toContain('已手动中止生成');
      expect(signals[0]?.aborted).toBe(false);

      const stAfterTurnRes = await fetch(`${baseUrl}/api/campaigns/${tavernCamp.id}/state`);
      const stAfterTurn = (await stAfterTurnRes.json()) as {
        activeBranch: { id: string; headRevisionId: string };
        timeline: Array<{ revision: { id: string }; activeNarration: { content: string } | null }>;
      };
      const rev1Id = stAfterTurn.activeBranch.headRevisionId;
      expect(stAfterTurn.timeline.find((t) => t.revision.id === rev1Id)?.activeNarration?.content).toBe(
        '暴雨敲打窗棂，真实回合叙事完整输出。'
      );

      // 2. Real HTTP POST SSE /swipe must also keep signal alive
      const swipeRes = await fetch(`${baseUrl}/api/campaigns/${tavernCamp.id}/revisions/${rev1Id}/swipe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branchId: stAfterTurn.activeBranch.id })
      });
      expect(swipeRes.status).toBe(200);
      const swipeSse = await swipeRes.text();
      expect(swipeSse).toContain('重写后的第二版真实叙事完整输出。');
      expect(swipeSse).not.toContain('已手动中止生成');
      expect(signals[1]?.aborted).toBe(false);

      // 3. Genuine mid-stream client cancellation MUST still abort server signal
      const clientAbort = new AbortController();
      const slowRes = await fetch(`${baseUrl}/api/campaigns/${tavernCamp.id}/turns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: stAfterTurn.activeBranch.id,
          expectedRevisionId: rev1Id,
          commandId: 'cmd_tcp_turn_abort',
          input: '等待并在中途取消'
        }),
        signal: clientAbort.signal
      });
      const reader = slowRes.body!.getReader();
      await reader.read();
      clientAbort.abort();
      await reader.cancel().catch(() => {});

      const waitAbortUntil = Date.now() + 1500;
      while (!signals[2]?.aborted && Date.now() < waitAbortUntil) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      expect(signals[2]?.aborted).toBe(true);
    } finally {
      await srv.app.close();
    }
  });

  it('v0.5: passes lockedClues to ai_gm proposeIntent, unlocks revealed clues, and falls back cleanly on invalid intent JSON', async () => {
    const mockBase = new MockLlmAdapter();
    const seenLockedClues: Array<Array<{ clueId: string; title: string }>> = [];
    let intentCall = 0;

    const customAdapter: LlmAdapter = {
      modelId: 'v05-test-gm',
      testConnection: (s) => mockBase.testConnection(s),
      async proposeIntent(input) {
        intentCall++;
        seenLockedClues.push(input.lockedClues ?? []);
        if (intentCall === 1) {
          return {
            actionType: 'REVEAL_CLUE',
            payload: { clueId: 'clue_cult_letter' }
          };
        }
        throw new Error('模型未返回有效 JSON 对象');
      },
      async streamNarration(_input, onDelta) {
        const text = `第${intentCall}轮顺利完成叙事。`;
        onDelta(text);
        return text;
      }
    };

    const srv = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: customAdapter, gmIntent: customAdapter }
    });

    try {
      const campRes = await srv.app.inject({ method: 'GET', url: '/api/campaigns' });
      const campaigns = campRes.json().campaigns as Array<{ id: string; rulesetPackId: string }>;
      expect(campaigns.every((c) => c.rulesetPackId !== 'freeform-tavern')).toBe(true);
      const coc = campaigns.find((c) => c.rulesetPackId === 'coc7e-subset')!;

      const initRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${coc.id}/state` });
      const branchId = initRes.json().activeBranch.id as string;
      const rev0 = initRes.json().activeBranch.headRevisionId as string;

      // Turn 1: lockedClues should include clue_cult_letter & clue_ghoul_lair; REVEAL_CLUE unlocks clue_cult_letter
      const t1 = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${coc.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: rev0,
          commandId: 'cmd_v05_clue_unlock',
          input: '检查书桌夹层里的异常信件'
        }
      });
      expect(t1.statusCode).toBe(200);
      expect(seenLockedClues[0].map((c) => c.clueId)).toContain('clue_cult_letter');
      expect(t1.body).toContain('第1轮顺利完成叙事。');

      const after1Res = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${coc.id}/state` });
      const after1 = after1Res.json() as {
        activeBranch: { headRevisionId: string };
        projectedState: { discoveredClues: Array<{ id: string }> };
      };
      expect(after1.projectedState.discoveredClues.map((c) => c.id)).toContain('clue_cult_letter');

      // Turn 2: proposeIntent throws invalid JSON -> must gracefully fall back to SPEAK without error
      const t2 = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${coc.id}/turns`,
        payload: {
          branchId,
          expectedRevisionId: after1.activeBranch.headRevisionId,
          commandId: 'cmd_v05_intent_fallback',
          input: '我在客厅四处走动观察氛围'
        }
      });
      expect(t2.statusCode).toBe(200);
      expect(seenLockedClues[1].map((c) => c.clueId)).not.toContain('clue_cult_letter');
      expect(t2.body).toContain('DIALOGUE_SPOKEN');
      expect(t2.body).toContain('我在客厅四处走动观察氛围');
      expect(t2.body).toContain('第2轮顺利完成叙事。');
    } finally {
      await srv.app.close();
    }
  });

  it('executes v0.7 combat, saves, spell slots, rests, skill growth, ownership 403 and restart replay', async () => {
    const dbPath = makeTempDb();
    const rng = new FixedDiceSource({ d100Results: [20, 88, 30, 80], notationTotals: [20, 9, 15, 6] });
    const srv = await createServerApp({ dbPath, rng });
    try {
      const dnd = srv.repo.createCampaignFromModule({ modulePack: MODULE_GREYSTONE_RUINS, mode: 'human_gm' });
      const room = srv.repo.getCampaignRoom(dnd.id);
      const seats = srv.repo.getSeats(dnd.id);
      const kaelenSeat = seats.find((s) => s.actorId === 'hero_kaelen')!;
      const elricSeat = seats.find((s) => s.actorId === 'hero_elric')!;

      const joinElric = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '艾尔玩家', seatId: elricSeat.id }
      });
      expect(joinElric.statusCode).toBe(200);
      const tokenElric = (joinElric.json() as { token: string }).token;

      const head = () => srv.repo.getBranch(dnd.activeBranchId)!.headRevisionId;

      // Player Elric CANNOT cast spell on behalf of Kaelen -> 403 Forbidden inside SSE error
      const crossActorRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${dnd.id}/turns`,
        headers: { 'x-seat-token': tokenElric },
        payload: {
          branchId: dnd.activeBranchId,
          expectedRevisionId: head(),
          directCommand: {
            actionType: 'CAST_SPELL',
            payload: { actorId: kaelenSeat.actorId, spellName: '虔诚护盾', slotLevel: 1 }
          }
        }
      });
      expect(crossActorRes.body).toContain('"statusCode":403');

      // Elric casts own 1st-level spell with concentration, then attacks Kaelen with nat 20 crit
      const castRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${dnd.id}/turns`,
        headers: { 'x-seat-token': tokenElric },
        payload: {
          branchId: dnd.activeBranchId,
          expectedRevisionId: head(),
          action_id: 'elric-spell',
          input: '/cast 1 魔法飞弹 专注'
        }
      });
      expect(castRes.body).toContain('SPELL_CAST');
      const afterCast = head();
      const retryCast = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${dnd.id}/turns`,
        headers: { 'x-seat-token': tokenElric },
        payload: {
          branchId: dnd.activeBranchId, expectedRevisionId: afterCast,
          action_id: 'elric-spell', input: '/cast 1 魔法飞弹 专注'
        }
      });
      expect(retryCast.body).toContain('"idempotentHit":true');
      expect(head()).toBe(afterCast);

      const atkRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${dnd.id}/turns`,
        headers: { 'x-seat-token': tokenElric },
        payload: {
          branchId: dnd.activeBranchId,
          expectedRevisionId: head(),
          directCommand: {
            actionType: 'RESOLVE_DND_ATTACK',
            payload: {
              actorId: 'hero_elric',
              targetActorId: 'hero_kaelen',
              attackName: '奥术法杖',
              attackBonus: 5,
              damageNotation: '1d8+2'
            }
          }
        }
      });
      expect(atkRes.body).toContain('DND_ATTACK_RESOLVED');

      // Long rest restores Elric's spell slots
      const restRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${dnd.id}/turns`,
        headers: { 'x-seat-token': tokenElric },
        payload: {
          branchId: dnd.activeBranchId,
          expectedRevisionId: head(),
          input: '/rest long'
        }
      });
      expect(restRes.body).toContain('REST_TAKEN');
      const stateBeforeRestart = srv.orchestrator.getCampaignView(dnd.id).projectedState;
      expect(stateBeforeRestart.investigators['hero_elric'].spellSlots?.['1'].current).toBe(2);
      expect(stateBeforeRestart.investigators['hero_kaelen'].hp).toBe(3);

      await srv.app.close();
      const srv2 = await createServerApp({ dbPath });
      try {
        const replayed = srv2.orchestrator.getCampaignView(dnd.id).projectedState;
        expect(replayed).toEqual(stateBeforeRestart);
      } finally {
        await srv2.app.close();
      }
    } finally {
      await srv.app.close().catch(() => {});
    }
  });

  it('binds combat and progression to the authenticated actor and permits deliberate GM controls', async () => {
    const { app, repo, orchestrator } = await createServerApp({ dbPath: makeTempDb() });
    try {
      const fixtures = [
        {
          modulePack: MODULE_MIDNIGHT_DORM_404,
          actions: [
            ['RESOLVE_COC_COMBAT', {}],
            ['APPLY_HEALING', { mode: 'first_aid' }],
            ['GROW_SKILLS', {}]
          ] as const
        },
        {
          modulePack: MODULE_GREYSTONE_RUINS,
          actions: [
            ['RESOLVE_DND_ATTACK', {}],
            ['APPLY_HEALING', { mode: 'potion' }],
            ['SAVING_THROW', { ability: 'DEX' }],
            ['CAST_SPELL', { spellName: '光亮术' }],
            ['DEATH_SAVE', {}],
            ['TAKE_REST', { kind: 'short' }]
          ] as const
        }
      ];
      for (const { modulePack, actions } of fixtures) {
        const camp = repo.createCampaignFromModule({ modulePack, mode: 'human_gm' });
        const branchId = camp.activeBranchId;
        const url = `/api/campaigns/${camp.id}/turns`;
        const seats = repo.getSeats(camp.id).filter(seat => seat.role === 'player');
        const [owner, guestSeat] = seats;
        const guest = repo.joinRoom({ roomCode: repo.getCampaignRoom(camp.id).roomCode, playerName: '参团者', seatId: guestSeat.id });
        const headers = { 'x-seat-token': guest.token };
        const head = () => repo.getBranch(branchId)!.headRevisionId;
        const initialHead = head();
        const condition = { op: 'add', condition: '专注准备' };
        for (const [actionType, payload] of [...actions, ['UPDATE_CONDITION', condition] as const]) {
          const response = await app.inject({ method: 'POST', url, headers, payload: {
            branchId, expectedRevisionId: initialHead,
            directCommand: { actionType, payload: { actorId: owner.actorId, targetActorId: guestSeat.actorId, ...payload } }
          } });
          expect(response.body, actionType).toContain('"statusCode":403');
          expect(head()).toBe(initialHead);
        }

        const deniedRole = await app.inject({ method: 'POST', url, headers, payload: {
          branchId, expectedRevisionId: initialHead,
          directCommand: { actionType: 'UPDATE_CONDITION', seatRole: 'gm', payload: { actorId: owner.actorId, ...condition } }
        } });
        expect(deniedRole.statusCode).toBe(403);

        const gmAction = await app.inject({ method: 'POST', url, payload: {
          branchId, expectedRevisionId: initialHead,
          directCommand: { actionType: 'UPDATE_CONDITION', seatRole: 'gm', payload: { actorId: owner.actorId, ...condition } }
        } });
        expect(gmAction.body).toContain('CONDITION_UPDATED');
        expect(orchestrator.getCampaignView(camp.id).projectedState.investigators[owner.actorId!].conditions).toContain(condition.condition);

        // Legacy spectator seats can speak, while character checks require a bound actor.
        if (modulePack.rulesetPackId === 'coc7e-subset') {
          repo.db.prepare('UPDATE seats SET actor_id = NULL WHERE id = ?').run(guestSeat.id);
          const speech = await app.inject({ method: 'POST', url, headers, payload: {
            branchId, expectedRevisionId: head(), input: '我在旁边记录。'
          } });
          expect(speech.body).toContain('"actorId":"' + guestSeat.id + '"');
          const beforeCheck = head();
          const check = await app.inject({ method: 'POST', url, headers, payload: {
            branchId, expectedRevisionId: beforeCheck, input: '/rc 侦查'
          } });
          expect(check.body).toContain('"statusCode":400');
          expect(head()).toBe(beforeCheck);
        }
      }
    } finally {
      await app.close();
    }
  });

  it('applies successful clue, clock and scripted movement effects together after public prerequisites', async () => {
    const adapter = new MockLlmAdapter();
    adapter.proposeIntent = async ({ userInput }) => {
      if (userInput.includes('前往')) {
        return { actionType: 'SPEAK', payload: { locationId: userInput.includes('密室') ? 'cellar' : 'lobby' } };
      }
      const clueId = userInput.includes('异常') ? 'broken' : 'trigger';
      return { actionType: 'ATTEMPT_CHECK', payload: { actorId: 'inv_dorm_chenmo', skillName: '侦查' }, onSuccess: { clueId } };
    };
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(), rng: new FixedDiceSource({ d100Results: [10, 10, 99, 10] }),
      adapterOverride: { gmIntent: adapter, narrator: adapter }
    });
    try {
      const pack = structuredClone(MODULE_MIDNIGHT_DORM_404);
      pack.locations = [
        { id: 'lobby', name: '门厅', publicDescription: '大厅', gmNotes: '' },
        { id: 'cellar', name: '密室', publicDescription: '地窖', gmNotes: '', lockedByClueId: 'key-any', connectedTo: [] }
      ];
      pack.scene.location = '门厅';
      pack.clocks = [{ id: 'clock', title: '调查进度', current: 0, max: 4, visibility: 'public' }];
      pack.clues = [
        { id: 'key-all', title: '门牌', summary: '', triggerCondition: '' },
        { id: 'key-any', title: '钥匙', summary: '', triggerCondition: '' },
        { id: 'alternative', title: '门锁密码', summary: '', triggerCondition: '' },
        {
          id: 'trigger', title: '密室入口', summary: '入口显露', triggerCondition: '',
          check: {
            keywords: ['现场'], skills: ['侦查'], difficulty: 'regular',
            requiresAll: ['key-all'], requiresAny: ['key-any', 'alternative'],
            revealsLocationId: 'cellar', clockDelta: { clockId: 'clock', delta: 2 }
          }
        },
        {
          id: 'broken', title: '异常记录', summary: '', triggerCondition: '',
          check: { keywords: ['异常'], skills: ['侦查'], difficulty: 'regular', clockDelta: { clockId: 'missing', delta: 1 } }
        }
      ];
      pack.loreEntries = pack.clues.filter(clue => clue.check).map(clue => ({
        title: clue.title, keys: clue.check!.keywords, content: clue.summary || clue.title,
        visibility: 'gm_secret', unlockClueId: clue.id, enabled: true, priority: 100, constant: false
      }));
      pack.loreEntries.push({ ...pack.loreEntries[0], title: '入口补充说明' });
      // Simulate a campaign created before import validated dangling clock references.
      const camp = repo.createCampaignFromModule({ modulePack: pack });
      expect(repo.exportCampaignAsModule(camp.id).clues).toEqual(pack.clues);
      const branchId = camp.activeBranchId;
      const seat = repo.getSeats(camp.id).find(s => s.actorId === 'inv_dorm_linxia')!;
      const guest = repo.joinRoom({ roomCode: repo.getCampaignRoom(camp.id).roomCode, playerName: '参团者', seatId: seat.id });
      const post = (payload: object, asGuest: boolean) => app.inject({
        method: 'POST', url: `/api/campaigns/${camp.id}/turns`,
        headers: asGuest ? { 'x-seat-token': guest.token } : {},
        payload: { branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, ...payload }
      });
      const reveal = (clueId: string, targetSeatId?: string) => post({ directCommand: {
        actionType: 'REVEAL_CLUE', seatRole: 'gm', payload: { clueId, targetSeatId, title: clueId, summary: '公开线索登记' }
      } }, false);
      const check = (input = '调查现场') => post({ input }, true);
      const view = () => orchestrator.getCampaignView(camp.id, branchId, 'gm');
      const latestEvents = () => view().timeline.at(-1)!.events;

      expect((await reveal('key-all', seat.id)).body).toContain('event: done');
      expect((await reveal('key-any', seat.id)).body).toContain('event: done');
      await check('前往密室');
      expect(view().projectedState.scene.location).toBe('门厅');
      await check();
      expect(latestEvents().map(ev => ev.eventType)).toEqual(['SKILL_CHECK_RESOLVED']);
      expect((await reveal('key-all')).body).toContain('event: done');
      await check();
      expect(latestEvents().map(ev => ev.eventType)).toEqual(['SKILL_CHECK_RESOLVED']);
      expect((await reveal('key-any')).body).toContain('event: done');

      await check();
      expect(latestEvents().map(ev => ev.eventType)).toEqual(['SKILL_CHECK_RESOLVED']);
      expect(latestEvents()[0].payload.success).toBe(false);
      expect(view().projectedState.clocks?.[0].current).toBe(0);
      await check();
      const completed = latestEvents();
      expect(completed.map(ev => ev.eventType)).toEqual([
        'SKILL_CHECK_RESOLVED', 'CLUE_REVEALED', 'CLOCK_ADVANCED', 'SCENE_CHANGED'
      ]);
      expect(completed[0].payload.actorId).toBe(seat.actorId);
      expect(new Set(completed.map(ev => ev.revisionId)).size).toBe(1);
      expect(view().projectedState.clocks?.[0].current).toBe(2);
      expect(view().projectedState.scene.location).toBe('密室');

      await check('调查异常');
      expect(latestEvents().map(ev => ev.eventType)).toEqual(['SKILL_CHECK_RESOLVED']);
      await check('前往门厅');
      expect(view().projectedState.scene.location).toBe('密室');
      expect(view().projectedState.discoveredClues.find(clue => clue.id === 'broken')).toBeUndefined();
    } finally {
      await app.close();
    }
  });

  it('enforces v0.8 location locks, multi-prereq DAG, gm_only clock Fog-of-War, and module validate/MD endpoints', async () => {
    const dbPath = makeTempDb();
    const adapter = new MockLlmAdapter();
    const narration = vi.spyOn(adapter, 'streamNarration');
    const srv = await createServerApp({ dbPath, rng: new FixedDiceSource({ d100Results: [15] }),
      adapterOverride: { gmIntent: adapter, narrator: adapter } });
    let guestWs: RecordedWs | undefined;
    let gmWs: RecordedWs | undefined;
    try {
      const camp = srv.repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const room = srv.repo.getCampaignRoom(camp.id);
      const p2Seat = srv.repo.getSeats(camp.id).find((s) => s.role === 'player' && !s.claimedBy)!;
      const joined = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '同学B', seatId: p2Seat.id }
      });
      expect(joined.statusCode).toBe(200);
      const token = (joined.json() as { token: string }).token;
      const headers = { 'x-seat-token': token };
      const endpoint = `/api/campaigns/${camp.id}`;
      const address = (await srv.app.listen({ host: '127.0.0.1', port: 0 })).replace('http', 'ws');
      guestWs = await connectWs(`${address}${endpoint}/ws?token=${token}`);
      gmWs = await connectWs(`${address}${endpoint}/ws?audience=gm`);

      // Trying to enter locked 404 BEFORE unlocking clue_guard_log must stay in lobby!
      const blockedMove = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        headers: { 'x-seat-token': token },
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: srv.repo.getBranch(camp.activeBranchId)!.headRevisionId,
          input: '直接进入404实验室'
        }
      });
      expect(blockedMove.statusCode).toBe(200);
      expect(srv.orchestrator.getCampaignView(camp.id).projectedState.scene.location).not.toContain('404');

      // Guest player gets 403 on ADVANCE_CLOCK; GM advances gm_only clock and player view still never sees it
      const guestClk = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        headers: { 'x-seat-token': token },
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: srv.repo.getBranch(camp.activeBranchId)!.headRevisionId,
          directCommand: { actionType: 'ADVANCE_CLOCK', payload: { clockId: 'clk_campus_patrol', delta: 1 } }
        }
      });
      expect(guestClk.statusCode).toBe(403);

      const gmClk = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: srv.repo.getBranch(camp.activeBranchId)!.headRevisionId,
          directCommand: {
            actionType: 'ADVANCE_CLOCK',
            payload: { clockId: 'clk_campus_patrol', delta: 2, reason: 'CLOCK_GM_ONLY_FIXTURE' },
            seatRole: 'gm'
          }
        }
      });
      expect(gmClk.statusCode).toBe(200);
      const hiddenClockRevision = srv.repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const privateFrame = await gmWs.waitFor(m => m.type === 'turn_adjudicated' && JSON.stringify(m).includes('CLOCK_GM_ONLY_FIXTURE'));
      expect(JSON.stringify(privateFrame)).toContain('clk_campus_patrol');
      await guestWs.waitFor(m => m.type === 'head_updated' && m.headRevisionId === hiddenClockRevision);
      guestWs.ws.send(JSON.stringify({ type: 'ping' }));
      await guestWs.waitFor(m => m.type === 'pong');
      expect(JSON.stringify(guestWs.messages)).not.toMatch(/clk_campus_patrol|CLOCK_GM_ONLY_FIXTURE/);

      const playerStateRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/state?audience=player`,
        headers: { 'x-seat-token': token }
      });
      expect(playerStateRes.statusCode).toBe(200);
      const playerJson = JSON.stringify(playerStateRes.json());
      expect(playerJson).not.toContain('clk_campus_patrol');
      expect(playerJson).not.toContain('隐瞒自己曾参与五年前失败声学实验');
      expect(playerJson).toContain('clk_resonance');
      expect(playerJson).not.toContain('实验室回声实体化');
      expect(playerJson).not.toContain('roleHint');

      for (const format of ['markdown', 'html']) {
        const log = await srv.app.inject({ url: `${endpoint}/export-log?format=${format}`, headers });
        expect(log.statusCode).toBe(200);
        expect(log.body).not.toMatch(/clk_campus_patrol|CLOCK_GM_ONLY_FIXTURE|校警巡楼到达/);
      }
      narration.mockClear();
      await srv.app.inject({ method: 'POST', url: `${endpoint}/turns`, headers, payload: {
        branchId: camp.activeBranchId,
        expectedRevisionId: hiddenClockRevision,
        input: '/r 1d6'
      } });
      expect(narration).toHaveBeenCalledOnce();
      const prompt = JSON.stringify(narration.mock.calls[0][0].messages);
      expect(prompt).not.toMatch(/clk_campus_patrol|CLOCK_GM_ONLY_FIXTURE|校警巡楼到达|曾参与五年前失败声学实验/);
      expect(prompt).toContain('19Hz 共振临界倒计时');

      // Validate & Markdown roundtrip endpoints
      const valRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/validate',
        payload: MODULE_MIDNIGHT_DORM_404
      });
      expect(valRes.statusCode).toBe(200);
      expect((valRes.json() as { valid: boolean }).valid).toBe(true);

      const mdRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/serialize-markdown',
        payload: MODULE_MIDNIGHT_DORM_404
      });
      expect(mdRes.statusCode).toBe(200);
      expect((mdRes.json() as { markdown: string }).markdown).toContain('trpg-module-meta');
      const restored = await srv.app.inject({ method: 'POST', url: '/api/modules/import', payload: {
        kind: 'markdown', payload: mdRes.json().markdown
      } });
      expect(restored.statusCode).toBe(200);
      expect(restored.json().module.id).not.toBe(MODULE_MIDNIGHT_DORM_404.id);
      expect(srv.repo.getModulePack(restored.json().module.id)?.clues).toEqual(MODULE_MIDNIGHT_DORM_404.clues);
      const broken = structuredClone(MODULE_MIDNIGHT_DORM_404);
      broken.locations[0].connectedTo = ['missing'];
      const invalidPack = await srv.app.inject({ method: 'POST', url: '/api/modules/import', payload: {
        kind: 'module_json', payload: broken
      } });
      expect(invalidPack.statusCode).toBe(400);

      for (const url of ['/api/modules/validate', '/api/modules/serialize-markdown', '/api/campaigns/import-archive']) {
        const contentType = { 'content-type': 'application/json' };
        const invalidJson = 'INVALID_INPUT_FIXTURE';
        const denied = await srv.app.inject({ method: 'POST', url, headers: { ...headers, ...contentType }, payload: invalidJson });
        expect(denied.statusCode).toBe(403);
        const malformed = await srv.app.inject({ method: 'POST', url, headers: contentType, payload: invalidJson });
        expect(malformed.statusCode).toBe(400);
        expect(Object.keys(malformed.json())).toEqual(['error']);
        expect(malformed.body).not.toContain(invalidJson);
        const invalidBody = await srv.app.inject({ method: 'POST', url, payload: { missing: true } });
        expect(invalidBody.statusCode).toBe(400);
      }
      expect((await srv.app.inject({ url: `${endpoint}/archive`, headers })).statusCode).toBe(403);
    } finally {
      gmWs?.close();
      guestWs?.close();
      await srv.app.close();
    }
  });

  it('serves 5 built-in worlds, spoiler-free room preview casts, beginner narrator mode, and WS ready/typing sync', async () => {
    const narration = vi.fn().mockResolvedValue('雾气漫过车窗，你注意到桌上的怀表停在了 11:45。（建议：检查车票或询问列车长）');
    const adapterOverride = {
      narrator: { modelId: 'beginner-test', streamNarration: narration, proposeIntent: vi.fn() },
      gmIntent: {
        modelId: 'beginner-test',
        streamNarration: narration,
        proposeIntent: vi.fn().mockResolvedValue({ actionType: 'SPEAK', payload: {} })
      }
    };
    const dbPath = makeTempDb();
    const srv = await createServerApp({
      dbPath,
      rng: new FixedDiceSource({ d100Results: [22], d20Results: [16] }),
      adapterOverride
    });
    const sockets: RecordedWs[] = [];

    try {
      const address = await srv.app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/i, 'ws');

      // 1. All 5 built-in worlds with >= 3 preset characters each
      const listRes = await srv.app.inject({ method: 'GET', url: '/api/modules' });
      expect(listRes.statusCode).toBe(200);
      const mods = listRes.json().modules as Array<{ id: string; presetInvestigators: Array<{ notes?: string }> }>;
      expect(mods.length).toBeGreaterThanOrEqual(5);
      expect(mods.some((m) => m.id === 'mod_mist_harbor_express')).toBe(true);
      expect(mods.some((m) => m.id === 'mod_starfall_academy')).toBe(true);
      for (const m of mods) {
        expect(m.presetInvestigators.length).toBeGreaterThanOrEqual(3);
      }

      // 2. Launch both new worlds and verify spoiler-free room preview casts
      const trainLaunch = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_mist_harbor_express/launch',
        payload: { mode: 'ai_gm' }
      });
      expect(trainLaunch.statusCode).toBe(200);
      const trainCamp = trainLaunch.json().campaign as { id: string; activeBranchId: string };

      const academyLaunch = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_starfall_academy/launch',
        payload: { mode: 'ai_gm' }
      });
      expect(academyLaunch.statusCode).toBe(200);
      const academyCamp = academyLaunch.json().campaign as { id: string; activeBranchId: string };

      const trainRoomRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${trainCamp.id}/room` });
      expect(trainRoomRes.statusCode).toBe(200);
      const trainCode = (trainRoomRes.json() as { roomCode: string }).roomCode;

      const trainPreviewRes = await srv.app.inject({ method: 'GET', url: `/api/rooms/preview?code=${trainCode}` });
      expect(trainPreviewRes.statusCode).toBe(200);
      const trainPreview = trainPreviewRes.json() as {
        worldSynopsis: string;
        scene: { location: string; time: string; tension: string };
        seats: Array<{
          id: string;
          claimedBy: string | null;
          investigator?: { occupation: string; hp: number; maxHp: number; topSkills: unknown[]; notes?: string };
        }>;
      };
      expect(trainPreview.worldSynopsis).toContain('雾港');
      expect(trainPreview.scene.location).toContain('餐车');
      expect(trainPreview.seats).toHaveLength(4);
      for (const s of trainPreview.seats) {
        expect(s.investigator?.occupation).toBeTruthy();
        expect(s.investigator?.topSkills.length).toBeGreaterThan(0);
        expect(s.investigator?.notes).toBeTruthy();
      }
      // Strict Fog-of-War check: ZERO GM secrets / gmAgenda / hidden clocks in public preview
      const previewStr = JSON.stringify(trainPreview);
      expect(previewStr).not.toContain('gmAgenda');
      expect(previewStr).not.toContain('旧海祭司');
      expect(previewStr).not.toContain('1918 年沉船');
      expect(previewStr).not.toContain('clk_mist_arrival');

      // 3. Join second player & test WS ready + typing scoping (other campaign must NOT receive typing)
      const unclaimedSeat = trainPreview.seats.find((s) => !s.claimedBy)!;
      const joinRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: trainCode, playerName: '新手小周', seatId: unclaimedSeat.id }
      });
      expect(joinRes.statusCode).toBe(200);
      const guest = joinRes.json() as { token: string; seat: { id: string } };

      const wsHost = await connectWs(`${wsBase}/api/campaigns/${trainCamp.id}/ws?audience=player`);
      const wsGuest = await connectWs(`${wsBase}/api/campaigns/${trainCamp.id}/ws?audience=player&token=${guest.token}`);
      const wsOtherCamp = await connectWs(`${wsBase}/api/campaigns/${academyCamp.id}/ws?audience=player`);
      sockets.push(wsHost, wsGuest, wsOtherCamp);

      await wsHost.waitFor((m) => m.type === 'presence' && Array.isArray(m.members) && m.members.length === 2);

      wsGuest.ws.send(JSON.stringify({ type: 'set_ready', ready: true }));
      const readyPresence = await wsHost.waitFor(
        (m) =>
          m.type === 'presence' &&
          Array.isArray(m.members) &&
          (m.members as Array<{ seatId: string; ready?: boolean }>).some(
            (mem) => mem.seatId === guest.seat.id && mem.ready === true
          )
      );
      expect(readyPresence).toBeTruthy();

      wsGuest.ws.send(JSON.stringify({ type: 'typing', active: true }));
      const typingFrame = await wsHost.waitFor(
        (m) => m.type === 'member_typing' && m.seatId === guest.seat.id && m.active === true
      );
      expect(typingFrame.playerName).toBe('新手小周');
      wsOtherCamp.ws.send(JSON.stringify({ type: 'ping' }));
      await wsOtherCamp.waitFor((m) => m.type === 'pong');
      expect(wsOtherCamp.messages.some((m) => m.type === 'member_typing')).toBe(false);

      // 4. Beginner mode prompt guidance on /turns (and zero GM secret leakage)
      const headRev = srv.repo.getBranch(trainCamp.activeBranchId)!.headRevisionId;
      const turnRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${trainCamp.id}/turns`,
        headers: { 'x-seat-token': guest.token },
        payload: {
          branchId: trainCamp.activeBranchId,
          expectedRevisionId: headRev,
          beginnerMode: true,
          input: '/rc 侦查'
        }
      });
      expect(turnRes.statusCode).toBe(200);
      expect(narration).toHaveBeenCalledOnce();
      const narratorPrompt = JSON.stringify(narration.mock.calls[0][0].messages);
      expect(narratorPrompt).toContain('新手友好模式');
      expect(narratorPrompt).not.toContain('旧海祭司');
      expect(narratorPrompt).not.toContain('1918 年沉船');
    } finally {
      for (const s of sockets) s.close();
      await srv.app.close();
    }
  });

  it('serves spoiler-free explorationLocations, syncs WS polls & teammate assists, spawns bestiary enemies, and embeds awards in HTML log', async () => {
    const { createEnemyFromTemplate } = await import('@tavern/core');
    const dbPath = makeTempDb();
    const srv = await createServerApp({
      dbPath,
      rng: new FixedDiceSource({ d100Results: [1, 80], notationTotals: [5] })
    });
    const sockets: RecordedWs[] = [];

    try {
      const address = await srv.app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/i, 'ws');

      const launchRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_mist_harbor_express/launch',
        payload: { mode: 'human_gm' }
      });
      expect(launchRes.statusCode).toBe(200);
      const camp = launchRes.json().campaign as { id: string; activeBranchId: string };

      const roomRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/room` });
      const { roomCode, seats } = roomRes.json() as {
        roomCode: string;
        seats: Array<{ id: string; role: string; claimedBy: string | null; actorId?: string }>;
      };
      const openSeat = seats.find((s) => s.role === 'player' && !s.claimedBy)!;
      const joinRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '队友阿林', seatId: openSeat.id }
      });
      const guest = joinRes.json() as { token: string; seat: { id: string; actorId: string } };

      // 1. Spoiler-free explorationLocations on player state
      const pStateRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/state?audience=player`,
        headers: { 'x-seat-token': guest.token }
      });
      expect(pStateRes.statusCode).toBe(200);
      const pState = pStateRes.json() as {
        explorationLocations: Array<{ id: string; name: string; locked: boolean; publicDescription: string; current: boolean }>;
      };
      expect(pState.explorationLocations.length).toBeGreaterThanOrEqual(4);
      const lockedRoom = pState.explorationLocations.find((l) => l.locked);
      expect(lockedRoom).toBeTruthy();
      expect(lockedRoom!.publicDescription).toContain('暂未解锁');
      expect(JSON.stringify(pState.explorationLocations)).not.toContain('lockedByClueId');
      expect(JSON.stringify(pState.explorationLocations)).not.toContain('gmNotes');

      // 2. WebSocket party poll + teammate assist sync
      const wsHost = await connectWs(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player`);
      const wsGuest = await connectWs(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${guest.token}`);
      sockets.push(wsHost, wsGuest);
      await wsHost.waitFor((m) => m.type === 'presence' && Array.isArray(m.members) && m.members.length === 2);

      wsHost.ws.send(JSON.stringify({ type: 'poll_create', question: '去哪节车厢？', options: ['餐车搜查', '行李车厢'] }));
      const pollCreated = await wsGuest.waitFor((m) => m.type === 'poll_updated' && Boolean(m.poll));
      const pollObj = pollCreated.poll as { options: Array<{ id: string }> };
      wsGuest.ws.send(JSON.stringify({ type: 'poll_vote', optionId: pollObj.options[1].id }));
      const pollVoted = await wsHost.waitFor(
        (m) => m.type === 'poll_updated' && JSON.stringify(m.poll).includes('队友阿林')
      );
      expect(pollVoted).toBeTruthy();
      wsHost.ws.send(JSON.stringify({ type: 'poll_close' }));
      await wsGuest.waitFor((m) => m.type === 'poll_updated' && m.poll === null);

      wsGuest.ws.send(JSON.stringify({ type: 'offer_assist', targetActorId: 'inv_train_shenlan', note: '帮打手电' }));
      const assistMsg = await wsHost.waitFor(
        (m) => m.type === 'assists_updated' && JSON.stringify(m.assists).includes('inv_train_shenlan')
      );
      expect(assistMsg).toBeTruthy();
      wsHost.ws.send(JSON.stringify({ type: 'consume_assist', targetActorId: 'inv_train_shenlan' }));
      await wsGuest.waitFor((m) => m.type === 'assists_updated' && Array.isArray(m.assists) && m.assists.length === 0);

      // 3. Spawn bestiary enemy + critical check & combat hit + HTML export with embedded awards
      const cultist = createEnemyFromTemplate('coc_cultist', '1', 'enemy_test_cultist')!;
      const head0 = srv.repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const spawnRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head0,
          directCommand: { actionType: 'ADD_INVESTIGATOR', seatRole: 'gm', payload: { investigator: cultist } }
        }
      });
      expect(spawnRes.statusCode).toBe(200);

      const head1 = srv.repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const checkRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        headers: { 'x-seat-token': guest.token },
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head1,
          input: '/rc 侦查'
        }
      });
      expect(checkRes.statusCode).toBe(200);

      const htmlLog = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${camp.id}/export-log?format=html`,
        headers: { 'x-seat-token': guest.token }
      });
      expect(htmlLog.statusCode).toBe(200);
      expect(htmlLog.body).toContain('全场骰神');
      expect(htmlLog.body).not.toContain('旧海祭司');
    } finally {
      for (const s of sockets) s.close();
      await srv.app.close();
    }
  });

  it('launches playable tutorial quest, switches play styles with prompt injection, enforces destiny/momentum permissions & archive round-trip', async () => {
    const narration = vi.fn(async (_req, onDelta: (delta: string) => void) => {
      onDelta('雨水拍打在老钟表铺的窗棂上。');
      return '雨水拍打在老钟表铺的窗棂上。';
    });
    const fakeAdapter = {
      modelId: 'capture-playstyle-v1',
      streamNarration: narration,
      proposeIntent: vi.fn(async () => ({ actionType: 'SPEAK' as const, payload: { text: '观察四周' } })),
      testConnection: vi.fn(async () => ({ ok: true, detail: 'ok' }))
    };

    const dbPath = makeTempDb();
    const srv = await createServerApp({
      dbPath,
      rng: new FixedDiceSource({ d100Results: [1, 15, 85], notationTotals: [1, 4] }),
      adapterOverride: { narrator: fakeAdapter, gmIntent: fakeAdapter }
    });

    try {
      // 1. One-click tutorial launch
      const tutRes = await srv.app.inject({
        method: 'POST',
        url: '/api/tutorial/launch',
        payload: {}
      });
      expect(tutRes.statusCode).toBe(200);
      const tutCamp = tutRes.json().campaign as { id: string; playStyle: string; activeBranchId: string };
      expect(tutCamp.playStyle).toBe('story');

      const tutStateRes = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${tutCamp.id}/state?audience=player`
      });
      expect(tutStateRes.statusCode).toBe(200);
      const tutState = tutStateRes.json() as {
        isTutorial: boolean;
        campaign: { playStyle: string };
        projectedState: { investigators: Record<string, { id: string; hp: number }>; momentum?: number };
      };
      expect(tutState.isTutorial).toBe(true);
      expect(tutState.campaign.playStyle).toBe('story');

      // 2. Host switches playStyle -> roguelike & narrator prompt receives roguelike directive
      const patchRes = await srv.app.inject({
        method: 'PATCH',
        url: `/api/campaigns/${tutCamp.id}`,
        payload: { playStyle: 'roguelike' }
      });
      expect(patchRes.statusCode).toBe(200);
      expect(patchRes.json().campaign.playStyle).toBe('roguelike');

      const head0 = srv.repo.getBranch(tutCamp.activeBranchId)!.headRevisionId;
      const speakRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${tutCamp.id}/turns`,
        payload: {
          branchId: tutCamp.activeBranchId,
          expectedRevisionId: head0,
          input: '我推开钟表铺储藏室的木门。'
        }
      });
      expect(speakRes.statusCode).toBe(200);
      expect(narration).toHaveBeenCalledOnce();
      expect(JSON.stringify(narration.mock.calls[0][0].messages)).toContain('【模式：肉鸽高压挑战】');

      // 3. Guest joins room: DRAW_DESTINY is forbidden (403) for guest, allowed for Host; critical -> SPEND_MOMENTUM allowed for guest
      const roomRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${tutCamp.id}/room` });
      const { roomCode } = roomRes.json() as { roomCode: string };
      const previewRes = await srv.app.inject({ method: 'GET', url: `/api/rooms/preview?code=${roomCode}` });
      expect(previewRes.statusCode).toBe(200);
      expect(previewRes.json().playStyle).toBe('roguelike');

      const joinRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '实训队友' }
      });
      expect(joinRes.statusCode).toBe(200);
      const guest = joinRes.json() as { token: string; seat: { actorId: string } };

      const headAfterJoin = srv.repo.getBranch(tutCamp.activeBranchId)!.headRevisionId;
      const deniedDestiny = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${tutCamp.id}/turns`,
        headers: { 'x-seat-token': guest.token },
        payload: {
          branchId: tutCamp.activeBranchId,
          expectedRevisionId: headAfterJoin,
          directCommand: { actionType: 'DRAW_DESTINY', payload: {} }
        }
      });
      expect(deniedDestiny.statusCode).toBe(403);

      // Host draws destiny card cleanly (instant tabletop op, no extra LLM call)
      const hostDestiny = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${tutCamp.id}/turns`,
        payload: {
          branchId: tutCamp.activeBranchId,
          expectedRevisionId: headAfterJoin,
          directCommand: { actionType: 'DRAW_DESTINY', seatRole: 'gm', payload: { seatRole: 'gm' } }
        }
      });
      expect(hostDestiny.statusCode).toBe(200);
      expect(hostDestiny.body).toContain('DESTINY_CARD_DRAWN');
      expect(narration).toHaveBeenCalledOnce();

      // Critical check builds momentum, then guest spends momentum
      const headBeforeCrit = srv.repo.getBranch(tutCamp.activeBranchId)!.headRevisionId;
      const critRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${tutCamp.id}/turns`,
        headers: { 'x-seat-token': guest.token },
        payload: {
          branchId: tutCamp.activeBranchId,
          expectedRevisionId: headBeforeCrit,
          directCommand: {
            actionType: 'ATTEMPT_CHECK',
            payload: { actorId: guest.seat.actorId, skillName: '侦查', difficulty: 'regular' }
          }
        }
      });
      expect(critRes.statusCode).toBe(200);

      const headBeforeSpend = srv.repo.getBranch(tutCamp.activeBranchId)!.headRevisionId;
      const spendRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${tutCamp.id}/turns`,
        headers: { 'x-seat-token': guest.token },
        payload: {
          branchId: tutCamp.activeBranchId,
          expectedRevisionId: headBeforeSpend,
          directCommand: {
            actionType: 'SPEND_MOMENTUM',
            payload: { actorId: guest.seat.actorId, purpose: '强化关键对抗' }
          }
        }
      });
      expect(spendRes.statusCode).toBe(200);
      expect(spendRes.body).toContain('MOMENTUM_SPENT');

      // 4. Archive export & restore preserves playStyle & momentum
      const archiveExport = await srv.app.inject({
        method: 'GET',
        url: `/api/campaigns/${tutCamp.id}/archive`
      });
      expect(archiveExport.statusCode).toBe(200);
      const archiveImport = await srv.app.inject({
        method: 'POST',
        url: '/api/campaigns/import-archive',
        headers: { 'content-type': 'application/octet-stream' },
        payload: archiveExport.rawPayload
      });
      expect(archiveImport.statusCode).toBe(200);
      expect(archiveImport.json().campaign.playStyle).toBe('roguelike');
    } finally {
      await srv.app.close();
    }
  });

  it('supports room join lock, WS ping RTT echo, OOC chat isolation from AI prompt, reactions, turn spotlight, ready reset, and live peer narration_delta', async () => {
    const narration = vi.fn(async (_req, onDelta: (delta: string) => void) => {
      onDelta('车厢灯光闪烁，');
      onDelta('远方汽笛长鸣。');
      return '车厢灯光闪烁，远方汽笛长鸣。';
    });
    const fakeAdapter = {
      modelId: 'multiplayer-stream-v1',
      streamNarration: narration,
      proposeIntent: vi.fn(async () => ({ actionType: 'SPEAK' as const, payload: { text: '检查车门' } })),
      testConnection: vi.fn(async () => ({ ok: true, detail: 'ok' }))
    };

    const dbPath = makeTempDb();
    const srv = await createServerApp({
      dbPath,
      rng: new FixedDiceSource({ d100Results: [25] }),
      adapterOverride: { narrator: fakeAdapter, gmIntent: fakeAdapter }
    });
    const sockets: RecordedWs[] = [];

    try {
      const address = await srv.app.listen({ host: '127.0.0.1', port: 0 });
      const wsBase = address.replace(/^http/i, 'ws');

      const launchRes = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_mist_harbor_express/launch',
        payload: { mode: 'ai_gm' }
      });
      expect(launchRes.statusCode).toBe(200);
      const camp = launchRes.json().campaign as { id: string; activeBranchId: string };

      const roomRes = await srv.app.inject({ method: 'GET', url: `/api/campaigns/${camp.id}/room` });
      expect(roomRes.statusCode).toBe(200);
      expect(roomRes.json().allowJoin).toBe(true);
      const roomCode = roomRes.json().roomCode as string;

      // 1. Host locks room -> preview & join rejected; Host unlocks -> Guest joins cleanly
      const lockRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/room/toggle-join`,
        payload: { allowJoin: false }
      });
      expect(lockRes.statusCode).toBe(200);
      expect(lockRes.json().allowJoin).toBe(false);

      const blockedPreview = await srv.app.inject({ method: 'GET', url: `/api/rooms/preview?code=${roomCode}` });
      expect(blockedPreview.statusCode).toBe(404);
      const blockedJoin = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '迟到队友' }
      });
      expect(blockedJoin.statusCode).toBe(404);

      const unlockRes = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/room/toggle-join`,
        payload: { allowJoin: true }
      });
      expect(unlockRes.statusCode).toBe(200);
      expect(unlockRes.json().allowJoin).toBe(true);

      const joinRes = await srv.app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode, playerName: '队友小夏' }
      });
      expect(joinRes.statusCode).toBe(200);
      const guest = joinRes.json() as { token: string; seat: { id: string } };

      // Guest cannot lock room
      const guestLock = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/room/toggle-join`,
        headers: { 'x-seat-token': guest.token },
        payload: { allowJoin: false }
      });
      expect(guestLock.statusCode).toBe(403);

      // 2. Connect Host & Guest WebSockets
      const wsHost = await connectWs(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player`);
      const wsGuest = await connectWs(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${guest.token}`);
      sockets.push(wsHost, wsGuest);
      await wsHost.waitFor((m) => m.type === 'presence' && Array.isArray(m.members) && m.members.length === 2);

      // Ping echoes ts for RTT measurement
      const ts = 1700000123456;
      wsGuest.ws.send(JSON.stringify({ type: 'ping', ts }));
      const pongMsg = await wsGuest.waitFor((m) => m.type === 'pong' && m.ts === ts);
      expect(pongMsg.ts).toBe(ts);

      // 3. OOC Chat syncs live & persists in state, but NEVER enters AI narrator prompt
      wsGuest.ws.send(JSON.stringify({ type: 'ooc_chat', text: 'OOC_SECRET_TAKTIK_等我接杯水' }));
      const oocOnHost = await wsHost.waitFor(
        (m) => m.type === 'ooc_message' && JSON.stringify(m.message).includes('OOC_SECRET_TAKTIK')
      );
      expect(oocOnHost).toBeTruthy();

      // 4. Tabletop Reaction broadcasts to peers
      wsGuest.ws.send(JSON.stringify({ type: 'table_reaction', emoji: '👏', label: '精彩' }));
      const reactOnHost = await wsHost.waitFor((m) => m.type === 'table_reaction' && m.label === '精彩');
      expect(reactOnHost.playerName).toBe('队友小夏');

      // 5. Turn Spotlight & Ready Reset (Host authorized; Guest ignored)
      wsGuest.ws.send(JSON.stringify({ type: 'set_ready', ready: true }));
      await wsHost.waitFor(
        (m) =>
          m.type === 'presence' &&
          Array.isArray(m.members) &&
          (m.members as Array<{ playerName: string; ready?: boolean }>).some(
            (x) => x.playerName === '队友小夏' && x.ready === true
          )
      );

      wsHost.ws.send(JSON.stringify({ type: 'turn_spotlight', targetSeatId: guest.seat.id, targetName: '队友小夏' }));
      const spotOnGuest = await wsGuest.waitFor(
        (m) => m.type === 'turn_spotlight' && Boolean(m.spotlight)
      );
      expect((spotOnGuest.spotlight as { targetSeatId: string }).targetSeatId).toBe(guest.seat.id);

      wsHost.ws.send(JSON.stringify({ type: 'reset_ready' }));
      await wsGuest.waitFor((m) => m.type === 'ready_reset');
      await wsHost.waitFor(
        (m) =>
          m.type === 'presence' &&
          Array.isArray(m.members) &&
          (m.members as Array<{ ready?: boolean }>).every((x) => !x.ready)
      );

      // State endpoint hydrates oocMessages and turnSpotlight for newly joining/reloading clients
      const hydrated = (
        await srv.app.inject({
          method: 'GET',
          url: `/api/campaigns/${camp.id}/state?audience=player`,
          headers: { 'x-seat-token': guest.token }
        })
      ).json() as {
        oocMessages: Array<{ text: string }>;
        turnSpotlight: { targetSeatId: string } | null;
      };
      expect(hydrated.oocMessages.some((m) => m.text.includes('OOC_SECRET_TAKTIK'))).toBe(true);
      expect(hydrated.turnSpotlight?.targetSeatId).toBe(guest.seat.id);

      // 6. Live peer narration_delta carries branchId & OOC text never leaks to AI prompt
      const head0 = srv.repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const turnPromise = srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head0,
          input: '我推开餐车连接门查看走廊。'
        }
      });
      const deltaOnGuest = await wsGuest.waitFor(
        (m) => m.type === 'narration_delta' && m.branchId === camp.activeBranchId && typeof m.delta === 'string'
      );
      expect(deltaOnGuest.delta).toBeTruthy();
      const turnRes = await turnPromise;
      expect(turnRes.statusCode).toBe(200);
      expect(JSON.stringify(narration.mock.calls[0][0].messages)).not.toContain('OOC_SECRET_TAKTIK');
    } finally {
      for (const s of sockets) s.close();
      await srv.app.close();
    }
  });

  it('supports Quick Tunnel host-only lifecycle + CF proxy spoof protection, global cross-campaign roster inheritance, portraits and scene backdrops', async () => {
    let tunnelState: 'idle' | 'running' = 'idle';
    let tunnelBinReady = false;
    let tunnelUrl: string | null = null;
    const fakeTunnel = {
      getStatus: () => ({
        state: tunnelState,
        publicUrl: tunnelUrl,
        binaryAvailable: tunnelBinReady,
        binaryPath: tunnelBinReady ? '/mock/cloudflared' : null,
        error: null,
        installHint: 'winget install --id Cloudflare.cloudflared'
      }),
      installBinary: async () => {
        tunnelBinReady = true;
        return fakeTunnel.getStatus();
      },
      start: async () => {
        tunnelState = 'running';
        tunnelUrl = 'https://amber-dice-test.trycloudflare.com';
        return fakeTunnel.getStatus();
      },
      stop: () => {
        tunnelState = 'idle';
        tunnelUrl = null;
        return fakeTunnel.getStatus();
      }
    };

    const dbPath = makeTempDb();
    const srv = await createServerApp({
      dbPath,
      rng: new FixedDiceSource({ d100Results: [20] }),
      tunnelOverride: fakeTunnel
    });

    try {
      // 1. Tunnel lifecycle (Host-only) + CF proxy header never gets loopback Host auth
      const net0 = await srv.app.inject({ method: 'GET', url: '/api/network-info' });
      expect(net0.statusCode).toBe(200);
      expect(net0.json().tunnel.binaryAvailable).toBe(false);

      const spoofedCf = await srv.app.inject({
        method: 'GET',
        url: '/api/network-info',
        headers: { 'cf-connecting-ip': '203.0.113.42' }
      });
      expect(spoofedCf.statusCode).toBe(401);

      const installRes = await srv.app.inject({ method: 'POST', url: '/api/network/tunnel/install', payload: {} });
      expect(installRes.statusCode).toBe(200);
      expect(installRes.json().tunnel.binaryAvailable).toBe(true);

      const startRes = await srv.app.inject({ method: 'POST', url: '/api/network/tunnel/start', payload: {} });
      expect(startRes.statusCode).toBe(200);
      expect(startRes.json().tunnel.state).toBe('running');
      expect(startRes.json().tunnel.publicUrl).toBe('https://amber-dice-test.trycloudflare.com');

      const stopRes = await srv.app.inject({ method: 'POST', url: '/api/network/tunnel/stop', payload: {} });
      expect(stopRes.statusCode).toBe(200);
      expect(stopRes.json().tunnel.state).toBe('idle');

      // 2. Portraits & Scene Backdrops (valid data:image accepted, unsafe protocol rejected)
      const cocLaunch = await srv.app.inject({
        method: 'POST',
        url: '/api/modules/mod_mist_harbor_express/launch',
        payload: { mode: 'ai_gm' }
      });
      const cocCamp = cocLaunch.json().campaign as { id: string; activeBranchId: string };
      const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

      const cocState0 = (await srv.app.inject({ method: 'GET', url: `/api/campaigns/${cocCamp.id}/state` })).json() as {
        activeBranch: { headRevisionId: string };
        projectedState: { investigators: Record<string, { id: string; name: string }> };
      };
      const heroId = Object.keys(cocState0.projectedState.investigators)[0];

      const badAvatar = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${cocCamp.id}/turns`,
        payload: {
          branchId: cocCamp.activeBranchId,
          expectedRevisionId: cocState0.activeBranch.headRevisionId,
          directCommand: { actionType: 'UPDATE_INVESTIGATOR', payload: { actorId: heroId, avatarDataUrl: 'javascript:alert(1)' } }
        }
      });
      expect(badAvatar.body).toContain('event: error');
      expect(badAvatar.body).toContain('"statusCode":400');

      const okAvatar = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${cocCamp.id}/turns`,
        payload: {
          branchId: cocCamp.activeBranchId,
          expectedRevisionId: cocState0.activeBranch.headRevisionId,
          directCommand: { actionType: 'UPDATE_INVESTIGATOR', payload: { actorId: heroId, avatarDataUrl: tinyPng, skills: { 侦查: 88 } } }
        }
      });
      expect(okAvatar.statusCode).toBe(200);

      const head1 = srv.repo.getBranch(cocCamp.activeBranchId)!.headRevisionId;
      const okBackdrop = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${cocCamp.id}/turns`,
        payload: {
          branchId: cocCamp.activeBranchId,
          expectedRevisionId: head1,
          directCommand: {
            actionType: 'CHANGE_SCENE',
            seatRole: 'gm',
            payload: { location: '雾港站台', time: '23:55', tension: '阴冷', backdropDataUrl: tinyPng, seatRole: 'gm' }
          }
        }
      });
      expect(okBackdrop.statusCode).toBe(200);

      const cocStateAfter = (await srv.app.inject({ method: 'GET', url: `/api/campaigns/${cocCamp.id}/state` })).json() as {
        projectedState: {
          scene: { backdropDataUrl?: string | null };
          investigators: Record<string, { id: string; name: string; avatarDataUrl?: string | null; skills: Record<string, number> }>;
        };
      };
      expect(cocStateAfter.projectedState.investigators[heroId].avatarDataUrl).toBe(tinyPng);
      expect(cocStateAfter.projectedState.scene.backdropDataUrl).toBe(tinyPng);

      // 3. Global Roster save, update session counter, cross-campaign import & ruleset mismatch rejection
      const saveRoster1 = await srv.app.inject({
        method: 'POST',
        url: '/api/roster',
        payload: {
          rulesetPackId: 'coc7e-subset',
          investigator: cocStateAfter.projectedState.investigators[heroId],
          sourceCampaignName: '雾港末班车'
        }
      });
      expect(saveRoster1.statusCode).toBe(200);
      const rosterChar = saveRoster1.json().character as { id: string; sessionsPlayed: number; avatarDataUrl: string };
      expect(rosterChar.sessionsPlayed).toBe(1);
      expect(rosterChar.avatarDataUrl).toBe(tinyPng);

      const saveRoster2 = await srv.app.inject({
        method: 'POST',
        url: '/api/roster',
        payload: {
          id: rosterChar.id,
          rulesetPackId: 'coc7e-subset',
          investigator: cocStateAfter.projectedState.investigators[heroId],
          sourceCampaignName: '雾港末班车'
        }
      });
      expect(saveRoster2.json().character.sessionsPlayed).toBe(2);

      // Import veteran into another CoC campaign (Midnight Dorm 404)
      const cocCamp2 = (
        await srv.app.inject({ method: 'POST', url: '/api/modules/mod_midnight_dorm_404/launch', payload: { mode: 'ai_gm' } })
      ).json().campaign as { id: string };
      const importOk = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${cocCamp2.id}/roster/import`,
        payload: { rosterId: rosterChar.id }
      });
      expect(importOk.statusCode).toBe(200);
      expect(importOk.json().investigator.skills['侦查']).toBe(88);
      expect(importOk.json().investigator.avatarDataUrl).toBe(tinyPng);

      // Reject importing CoC veteran into a D&D campaign
      const dndCamp = (
        await srv.app.inject({ method: 'POST', url: '/api/modules/mod_greystone_ruins/launch', payload: { mode: 'ai_gm' } })
      ).json().campaign as { id: string };
      const importMismatch = await srv.app.inject({
        method: 'POST',
        url: `/api/campaigns/${dndCamp.id}/roster/import`,
        payload: { rosterId: rosterChar.id }
      });
      expect(importMismatch.statusCode).toBe(400);

      // Delete roster entry cleanly
      const delRes = await srv.app.inject({ method: 'DELETE', url: `/api/roster/${rosterChar.id}` });
      expect(delRes.statusCode).toBe(200);
      const listAfter = await srv.app.inject({ method: 'GET', url: '/api/roster' });
      expect(listAfter.json().characters).toHaveLength(0);
    } finally {
      await srv.app.close();
    }
  });
});
