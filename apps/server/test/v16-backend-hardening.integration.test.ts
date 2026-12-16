import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { MockLlmAdapter } from '../src/llm/mock.js';
import { fetchWithRetry, getLlmTransportMetrics, resetLlmTransportMetrics } from '../src/llm/resilience.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

function tempDbPath() {
  const dir = mkdtempSync(join(tmpdir(), 'v16-hardening-'));
  tempDirs.push(dir);
  return join(dir, 'test.db');
}

describe('v1.6 backend hardening, resilience, metrics & memory cleanup', () => {
  it('retries transient HTTP 429/503 with Retry-After, skips 401, and aborts immediately on signal', async () => {
    resetLlmTransportMetrics();
    let flakyHits = 0;
    let authHits = 0;
    const server = createServer((req, res) => {
      if (req.url === '/flaky') {
        flakyHits += 1;
        if (flakyHits === 1) {
          res.writeHead(429, { 'Retry-After': '0' });
          res.end('rate limited');
          return;
        }
        if (flakyHits === 2) {
          res.writeHead(503);
          res.end('upstream busy');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      if (req.url === '/unauth') {
        authHits += 1;
        res.writeHead(401);
        res.end('invalid key');
        return;
      }
      res.writeHead(429, { 'Retry-After': '30' });
      res.end('slow retry');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('failed to bind test http server');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const okRes = await fetchWithRetry(`${baseUrl}/flaky`, { method: 'GET' }, { maxRetries: 3, baseDelayMs: 20 });
      expect(okRes.status).toBe(200);
      expect(flakyHits).toBe(3);

      const unauthRes = await fetchWithRetry(`${baseUrl}/unauth`, { method: 'GET' }, { maxRetries: 3, baseDelayMs: 20 });
      expect(unauthRes.status).toBe(401);
      expect(authHits).toBe(1);

      const ac = new AbortController();
      setTimeout(() => ac.abort(new Error('user cancelled')), 40);
      await expect(
        fetchWithRetry(`${baseUrl}/slow`, { method: 'GET', signal: ac.signal }, { maxRetries: 2, baseDelayMs: 500, maxRetryAfterMs: 5000 })
      ).rejects.toThrow();

      const metrics = getLlmTransportMetrics();
      expect(metrics.requests).toBe(3);
      expect(metrics.retries).toBeGreaterThanOrEqual(2);
      expect(metrics.recoveredAfterRetry).toBe(1);
      expect(metrics.lastErrorStatus).toBe(401);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('serves host-only /api/health/metrics with WAL, integrity check, state cache hits, and security headers', async () => {
    const { app, repo, orchestrator } = await createServerApp({ dbPath: tempDbPath() });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const room = repo.getCampaignRoom(camp.id);

      // Trigger repeated view reads so the LRU stateCache records real hits
      orchestrator.getCampaignView(camp.id);
      orchestrator.getCampaignView(camp.id);
      orchestrator.getCampaignView(camp.id);

      const healthRes = await app.inject({ method: 'GET', url: '/api/health' });
      expect(healthRes.statusCode).toBe(200);
      expect(healthRes.headers['x-content-type-options']).toBe('nosniff');
      expect(healthRes.headers['referrer-policy']).toBe('no-referrer');
      expect(healthRes.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(healthRes.json().version).toBe('2.0.0');
      expect(typeof healthRes.json().uptimeSec).toBe('number');

      const hostMetricsRes = await app.inject({ method: 'GET', url: '/api/health/metrics' });
      expect(hostMetricsRes.statusCode).toBe(200);
      const metrics = hostMetricsRes.json();
      expect(metrics.storage.journalMode.toLowerCase()).toBe('wal');
      expect(metrics.integrity.ok).toBe(true);
      expect(metrics.storage.stateCacheHits).toBeGreaterThanOrEqual(2);
      expect(metrics.storage.campaigns).toBeGreaterThanOrEqual(1);

      // Join as a guest and confirm guest cannot access host metrics
      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '访客小王' }
      });
      expect(joinRes.statusCode).toBe(200);
      const guestToken = joinRes.json().token as string;
      expect(typeof guestToken).toBe('string');

      const guestMetricsRes = await app.inject({
        method: 'GET',
        url: '/api/health/metrics',
        headers: { 'x-seat-token': guestToken }
      });
      expect(guestMetricsRes.statusCode).toBe(403);
    } finally {
      await app.close();
    }
  });

  it('rate-limits /api/rooms/join with HTTP 429 and Retry-After header', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:', joinRateLimitPerMin: 2 });
    try {
      repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });

      const r1 = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: 'WRONG1', playerName: '测试A' }
      });
      const r2 = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: 'WRONG2', playerName: '测试B' }
      });
      const r3 = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: 'WRONG3', playerName: '测试C' }
      });

      expect(r1.statusCode).toBe(404);
      expect(r2.statusCode).toBe(404);
      expect(r3.statusCode).toBe(429);
      expect(Number(r3.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    } finally {
      await app.close();
    }
  });

  it('purges RealtimeHub sockets, sync buffers, and cache cleanly when a campaign is deleted', async () => {
    const { app, repo, hub } = await createServerApp({ dbPath: ':memory:' });
    const addr = await app.listen({ port: 0, host: '127.0.0.1' });
    const wsBase = addr.replace(/^http/, 'ws');
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const room = repo.getCampaignRoom(camp.id);
      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '测试旅人' }
      });
      expect(joinRes.statusCode).toBe(200);
      const seatToken = joinRes.json().token as string;

      let closedCode: number | null = null;
      const ws = new WebSocket(`${wsBase}/api/campaigns/${camp.id}/ws?audience=player&token=${encodeURIComponent(seatToken)}`);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('ws sync_hello timeout')), 5000);
        ws.addEventListener('message', (ev) => {
          const msg = JSON.parse(String(ev.data)) as { type?: string };
          if (msg.type === 'sync_hello') {
            clearTimeout(timer);
            resolve();
          }
        });
      });
      const closedPromise = new Promise<number>((resolve) => {
        ws.addEventListener('close', (ev) => {
          closedCode = ev.code;
          resolve(ev.code);
        });
      });

      // Emit a broadcast so sync buffer tracks this campaign
      hub.broadcastRefresh(camp.id, camp.activeBranchId);
      expect(hub.getHubMetrics().activeConnections).toBeGreaterThanOrEqual(1);
      expect(hub.getHubMetrics().trackedSyncRooms).toBeGreaterThanOrEqual(1);

      const delRes = await app.inject({ method: 'DELETE', url: `/api/campaigns/${camp.id}` });
      expect(delRes.statusCode).toBe(200);

      await closedPromise;
      expect(closedCode).toBe(4010);
      expect(hub.getHubMetrics().activeConnections).toBe(0);
      expect(hub.getHubMetrics().trackedSyncRooms).toBe(0);
    } finally {
      await app.close();
    }
  });

  it('handles chunked IN (...) queries safely across 500+ revision IDs', async () => {
    const { app, repo } = await createServerApp({ dbPath: ':memory:' });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404, mode: 'ai_gm' });
      const root = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const bigIdList = [root, ...Array.from({ length: 520 }, (_, i) => `rev_synthetic_${i}`)];
      const events = repo.getEventsForRevisions(bigIdList);
      const narrations = repo.getNarrationsByRevision(bigIdList);
      expect(Array.isArray(events)).toBe(true);
      expect(narrations instanceof Map).toBe(true);
      expect(narrations.get(root)?.length ?? 0).toBeGreaterThanOrEqual(1);
    } finally {
      await app.close();
    }
  });

  it('produces darkness-aware fail hints and clue-aware dialogue in MockLlmAdapter', async () => {
    const mock = new MockLlmAdapter();
    let darkCheckText = '';
    await mock.streamNarration(
      {
        messages: [
          { role: 'system', content: '当前场景: 停电的四楼走廊\n当前场景陷入昏暗' },
          {
            role: 'user',
            content: '[规则检定结果] 检定「侦查」, 掷骰=82/55, 等级=failure, 结果=失败, 昏暗受阻'
          }
        ],
        swipeIndex: 0
      },
      (chunk) => {
        darkCheckText += chunk;
      }
    );
    expect(darkCheckText).toContain('手电');

    let clueDialogueText = '';
    await mock.streamNarration(
      {
        messages: [
          { role: 'system', content: '当前场景: 404 宿管值班室\n已公开线索: 断掉的备用钥匙、宿管登记簿' },
          {
            role: 'user',
            content: '[玩家/角色发言] 林夏: 我把目前收集到的线索整理一下，看看有什么推理突破口。'
          }
        ],
        swipeIndex: 0
      },
      (chunk) => {
        clueDialogueText += chunk;
      }
    );
    expect(clueDialogueText).toContain('线索推理板');

    // Regression: ensure drama label containing '差' (e.g. '只差一点') is never truncated to '（只）'
    let narrowLossText = '';
    await mock.streamNarration(
      {
        messages: [
          { role: 'system', content: '当前场景: 旧理学实验楼 · 一楼门厅' },
          {
            role: 'user',
            content:
              '[规则检定结果] 陈默 检定「侦查」(目标≤60, 难度:regular), 骰出 1d100=62, 等级=failure, 结果=失败 戏剧=只差一点 差额=-2 钩子=呼吸放轻了。心跳漏了一拍，结果仍是没够着。'
          }
        ],
        swipeIndex: 0
      },
      (chunk) => {
        narrowLossText += chunk;
      }
    );
    expect(narrowLossText).toContain('（只差一点）');
    expect(narrowLossText).not.toContain('（只）');
    expect(narrowLossText).toContain('差的就是这一线');
  });
});
