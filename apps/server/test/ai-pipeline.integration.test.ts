import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createServerApp } from '../src/app.js';
import { canSkipRedundantJudgeCall } from '../src/engine/intent.js';
import { parseIntentProposal, parseIntentProposalSafe, type LlmAdapter } from '../src/llm/adapter.js';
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

describe('Phase 2: AI Pipeline Hardening (JSON Repair, Fast Path, Stage Feedback, Timeouts & Async Summary)', () => {
  const dirs: string[] = [];

  function makeTempDb(): string {
    const dir = mkdtempSync(join(tmpdir(), 'tavern-ai-p2-'));
    dirs.push(dir);
    return join(dir, 'test.db');
  }

  afterEach(() => {
    while (dirs.length > 0) {
      rmSync(dirs.pop()!, { recursive: true, force: true });
    }
  });

  it('repairs malformed judge JSON (fences, comments, trailing commas, curly quotes, misplaced fields) and falls back safely on garbage', () => {
    // 1. Markdown fence + <think> + comments + trailing comma + lowercase actionType + top-level skillName + null onSuccess
    const messyJson = [
      '<think>内部思考 {"bad": 1}</think>',
      '```json',
      '{',
      '  // 规则判官输出',
      '  "actionType": "attempt_check",',
      '  "skillName": "侦查",',
      '  "difficulty": "HARD",',
      '  "onSuccess": null,',
      '}',
      '```',
      '附注：无需额外说明 {忽略尾注}'
    ].join('\n');

    const repaired = parseIntentProposal(messyJson);
    expect(repaired.actionType).toBe('ATTEMPT_CHECK');
    expect(repaired.payload).toMatchObject({ skillName: '侦查', difficulty: 'hard' });
    expect(repaired.onSuccess).toBeUndefined();

    // 2. Curly quotes & unescaped newline inside reason
    const curlyJson = '{“actionType”: “ATTEMPT_CHECK”, “payload”: {“skillName”: “聆听”, “reason”: “贴门\n细听”},}';
    const repairedCurly = parseIntentProposalSafe(curlyJson, { actorId: 'inv_1', userInput: '贴门细听' });
    expect(repairedCurly.usedFallback).toBe(false);
    expect(repairedCurly.repaired).toBe(true);
    expect(repairedCurly.proposal.actionType).toBe('ATTEMPT_CHECK');
    expect(repairedCurly.proposal.payload.skillName).toBe('聆听');

    // 3. Unrecoverable garbage falls back safely to SPEAK without throwing
    const fallback = parseIntentProposalSafe('抱歉，我现在无法输出 JSON 格式！', {
      actorId: 'inv_1',
      userInput: '我点点头看向同伴'
    });
    expect(fallback.usedFallback).toBe(true);
    expect(fallback.proposal).toEqual({
      actionType: 'SPEAK',
      payload: { actorId: 'inv_1', text: '我点点头看向同伴' }
    });
  });

  it('preserves comma-brace text while repairing trailing commas outside JSON strings', () => {
    const intent = parseIntentProposal('{"actionType":"SPEAK","payload":{"text":"这里,}别改",},}');
    expect(intent.payload.text).toBe('这里,}别改');
  });

  it('keeps unrecognized actions on the judge path', () => {
    for (const userInput of ['进入暗巷', '我翻遍书架', '我跳过裂缝', 'Search the desk', '好，我推门进去']) {
      expect(canSkipRedundantJudgeCall({
        userInput, isSingleModel: true, hasAdapterOverride: false, hasLockedClues: false, hasDestination: false
      })).toBe(false);
    }
  });

  it('only skips redundant serial judge calls for pure casual dialogue in single-model presets', () => {
    expect(
      canSkipRedundantJudgeCall({
        isSingleModel: true,
        hasAdapterOverride: false,
        hasLockedClues: false,
        hasDestination: false,
        userInput: '好，我同意你的看法，大家一起吧。'
      })
    ).toBe(true);

    // Must NOT skip if there are candidate clues, destinations, risky verbs, dual models, or adapter override
    expect(
      canSkipRedundantJudgeCall({
        isSingleModel: true,
        hasAdapterOverride: false,
        hasLockedClues: true,
        hasDestination: false,
        userInput: '好，我同意'
      })
    ).toBe(false);
    expect(
      canSkipRedundantJudgeCall({
        isSingleModel: true,
        hasAdapterOverride: false,
        hasLockedClues: false,
        hasDestination: true,
        userInput: '好，我们去那边'
      })
    ).toBe(false);
    expect(
      canSkipRedundantJudgeCall({
        isSingleModel: true,
        hasAdapterOverride: false,
        hasLockedClues: false,
        hasDestination: false,
        userInput: '我偷偷潜行过去观察那扇门后的异常'
      })
    ).toBe(false);
    expect(
      canSkipRedundantJudgeCall({
        isSingleModel: false,
        hasAdapterOverride: false,
        hasLockedClues: false,
        hasDestination: false,
        userInput: '嗯，明白了'
      })
    ).toBe(false);
  });

  it('emits SSE stage transitions (judging -> narrating) and recovers gracefully from judge or narrator timeout', async () => {
    let judgeAborted = false;
    const slowJudgeAdapter = new MockLlmAdapter();
    slowJudgeAdapter.proposeIntent = async (input) => {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, 2000);
        timer.unref?.();
        input.signal?.addEventListener(
          'abort',
          () => {
            judgeAborted = true;
            clearTimeout(timer);
            reject(new Error('judge aborted by timeout'));
          },
          { once: true }
        );
      });
      return { actionType: 'SPEAK', payload: {} };
    };

    const { app, repo } = await createServerApp({
      dbPath: makeTempDb(),
      rng: new FixedDiceSource({ d100Results: [30] }),
      adapterOverride: { narrator: new MockLlmAdapter(), gmIntent: slowJudgeAdapter },
      orchestratorOptions: { judgeTimeoutMs: 80, narratorTimeoutMs: 5000 },
      hubOptions: { heartbeatIntervalMs: 0 }
    });

    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const head0 = repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const res = await app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head0,
          input: '四处张望一下周围情况'
        }
      });
      expect(res.statusCode).toBe(200);
      const frames = parseSseFrames(res.body);
      const stages = frames.filter((f) => f.event === 'stage').map((f) => f.data.stage);
      expect(judgeAborted).toBe(true);
      expect(stages).toEqual(['judging', 'narrating']);
      const doneFrame = frames.find((f) => f.event === 'done');
      expect(doneFrame).toBeTruthy();
      expect((doneFrame!.data.narration as { content: string }).content.length).toBeGreaterThan(5);
    } finally {
      await app.close();
    }

    // Now test narrator timeout: state commits safely and retryable timeout placeholder is saved
    const hangingNarrator: LlmAdapter = {
      modelId: 'hanging-narrator',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input) =>
        new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => resolve('too late'), 2000);
          input.signal?.addEventListener(
            'abort',
            () => {
              clearTimeout(timer);
              reject(new Error('narrator timed out'));
            },
            { once: true }
          );
        }),
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const srv2 = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: hangingNarrator, gmIntent: hangingNarrator },
      orchestratorOptions: { judgeTimeoutMs: 500, narratorTimeoutMs: 80 },
      hubOptions: { heartbeatIntervalMs: 0 }
    });

    try {
      const camp = srv2.repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const head0 = srv2.repo.getBranch(camp.activeBranchId)!.headRevisionId;
      const res = await srv2.app.inject({
        method: 'POST',
        url: `/api/campaigns/${camp.id}/turns`,
        payload: {
          branchId: camp.activeBranchId,
          expectedRevisionId: head0,
          input: '敲了敲值班室的窗玻璃'
        }
      });
      const frames = parseSseFrames(res.body);
      const doneFrame = frames.find((f) => f.event === 'done');
      expect(doneFrame).toBeTruthy();
      expect((doneFrame!.data.narration as { content: string }).content).toContain('响应超时');
      expect(srv2.repo.getBranch(camp.activeBranchId)!.headRevisionId).not.toBe(head0);
    } finally {
      await srv2.app.close();
    }
  });

  it('runs async rolling summary strictly off the critical path, isolates secrets, falls back safely on failure, and respects branch rewind', async () => {
    const narratorPrompts: string[] = [];
    const summaryPrompts: string[] = [];
    let failSummary = true;
    let summaryDelayMs = 400;

    const narratorAdapter = new MockLlmAdapter();
    narratorAdapter.streamNarration = async (input, onDelta) => {
      const full = input.messages.map((m) => m.content).join('\n');
      narratorPrompts.push(full);
      const reply = '手电光束扫过湿冷走廊。';
      onDelta(reply);
      return reply;
    };

    const fastSummaryAdapter: LlmAdapter = {
      modelId: 'fast-judge-summary',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input) => {
        const full = input.messages.map((m) => m.content).join('\n');
        summaryPrompts.push(full);
        await new Promise((r) => setTimeout(r, summaryDelayMs));
        if (failSummary) {
          throw new Error('simulated upstream summary failure');
        }
        return '【异步精炼摘要】小队在雨夜教学楼门厅汇合并记录了关键线索。';
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: narratorAdapter, gmIntent: fastSummaryAdapter },
      orchestratorOptions: { enableAsyncSummaryForOverride: true, summaryTimeoutMs: 2000 },
      hubOptions: { heartbeatIntervalMs: 0 }
    });

    try {
      // Trigger summary every 2 rounds so we can test both failure fallback (round 2) and non-blocking success (round 4)
      repo.saveSettings({ ...repo.getSettings(), autoSummaryInterval: 2, gmIntentModel: 'fast-judge-summary' });
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;
      const rootRevId = repo.getBranch(branchId)!.headRevisionId;

      // Record a GM secret note first so we prove async summary NEVER leaks GM secrets
      await orchestrator.executeTurn(
        {
          campaignId: camp.id,
          branchId,
          expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
          isGmAuthorized: true,
          directCommand: {
            actionType: 'GM_SECRET_NOTE',
            seatRole: 'gm',
            payload: { title: '幕后黑手', content: 'TOP_SECRET_ASYNC_SUMMARY_LEAK_GUARD' }
          }
        },
        () => {}
      );

      const runPublicTurn = async (text: string) => {
        const t0 = Date.now();
        await orchestrator.executeTurn(
          {
            campaignId: camp.id,
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            input: text
          },
          () => {}
        );
        return Date.now() - t0;
      };

      // Round 1 -> Round 2 (triggers async summary which FAILS safely; must not block or throw)
      await runPublicTurn('检查一楼公告栏');
      const round2Elapsed = await runPublicTurn('查看值班室门缝');
      expect(round2Elapsed).toBeLessThan(summaryDelayMs); // Strictly non-blocking!
      await orchestrator.waitForPendingAsyncSummaries();
      expect(repo.getBranchMemorySummary(branchId)).toBeNull();

      // Round 3 uses deterministic state_digest fallback cleanly
      await runPublicTurn('记录楼梯间水渍');
      expect(orchestrator.getLastTelemetry(camp.id)?.summarySource).toBe('state_digest');

      // Round 4: allow async summary to succeed (still 140ms slow, MUST NOT block turn completion!)
      failSummary = false;
      const round4Elapsed = await runPublicTurn('沿着走廊往里走');
      expect(round4Elapsed).toBeLessThan(summaryDelayMs); // Strictly non-blocking!
      await orchestrator.waitForPendingAsyncSummaries();

      const savedAsync = repo.getBranchMemorySummary(branchId);
      expect(savedAsync?.summaryText).toContain('【异步精炼摘要】');
      expect(summaryPrompts.join('\n')).not.toContain('TOP_SECRET_ASYNC_SUMMARY_LEAK_GUARD');

      // Round 5 automatically promotes Tier 2 to async_llm summary
      await runPublicTurn('回头确认队友状态');
      expect(orchestrator.getLastTelemetry(camp.id)?.summarySource).toBe('async_llm');
      expect(narratorPrompts.at(-1)).toContain('【异步精炼摘要】');

      // Forking/rewinding back to root MUST NOT inherit future branch's async summary
      const rewoundBranch = repo.forkBranch({
        campaignId: camp.id,
        sourceBranchId: branchId,
        fromRevisionId: rootRevId,
        name: '回溯分支'
      });
      await orchestrator.executeTurn(
        {
          campaignId: camp.id,
          branchId: rewoundBranch.id,
          expectedRevisionId: rewoundBranch.headRevisionId,
          input: '在门口重新整备装备'
        },
        () => {}
      );
      expect(narratorPrompts.at(-1)).not.toContain('【异步精炼摘要】');
    } finally {
      await app.close();
    }
  });

  it('serves host-only sanitized /api/diagnostics stripping saved API keys & tunnel URLs and returns readable error guidance on /api/settings/test', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{"error":{"message":"Unauthorized opaquecredential (sk-host-supersecret-999999)"}}', {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    );

    const { app, repo } = await createServerApp({
      dbPath: makeTempDb(),
      tunnelOverride: {
        getStatus: () => ({
          state: 'running',
          binaryAvailable: true,
          binaryPath: null,
          publicUrl: 'https://secret-live-tunnel-777.trycloudflare.com',
          error: 'warn: contact ops@example.com with https://secret-live-tunnel-777.trycloudflare.com',
          installHint: ''
        }),
        installBinary: async () => ({
          state: 'idle',
          binaryAvailable: true,
          binaryPath: null,
          publicUrl: null,
          error: null,
          installHint: ''
        }),
        start: async () => ({
          state: 'running',
          binaryAvailable: true,
          binaryPath: null,
          publicUrl: 'https://secret-live-tunnel-777.trycloudflare.com',
          error: null,
          installHint: ''
        }),
        stop: () => ({
          state: 'idle',
          binaryAvailable: true,
          binaryPath: null,
          publicUrl: null,
          error: null,
          installHint: ''
        })
      },
      hubOptions: { heartbeatIntervalMs: 0 }
    });

    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const room = repo.getCampaignRoom(camp.id);
      const unclaimed = repo.getSeats(camp.id).filter((s) => s.role === 'player' && !s.claimedBy);
      const guest = repo.joinRoom({ roomCode: room.roomCode, playerName: '访客测试', seatId: unclaimed[0]?.id });

      repo.saveSettings({
        ...repo.getSettings(),
        provider: 'openai-compat',
        baseUrl: 'https://proxyUser:proxyPass88@api.deepseek.com/v1?token=inline_tok_555',
        apiKey: 'sk-host-supersecret-999999',
        model: 'deepseek-chat',
        gmIntentApiKey: 'sk-ant-judge-supersecret-888888'
      });

      // Guest cannot access host diagnostics
      const guestRes = await app.inject({
        method: 'GET',
        url: '/api/diagnostics',
        headers: { 'x-seat-token': guest.token }
      });
      expect(guestRes.statusCode).toBe(403);

      // Host receives strictly sanitized diagnostics
      const hostRes = await app.inject({ method: 'GET', url: '/api/diagnostics' });
      expect(hostRes.statusCode).toBe(200);
      const body = hostRes.body;
      expect(body).toContain('deepseek-chat');
      expect(body).toContain('"hasApiKey":true');
      expect(body).toContain('"hasActivePublicUrl":true');
      expect(body).not.toContain('sk-host-supersecret-999999');
      expect(body).not.toContain('sk-ant-judge-supersecret-888888');
      expect(body).not.toContain('secret-live-tunnel-777.trycloudflare.com');
      expect(body).not.toContain('proxyUser:proxyPass88');
      expect(body).not.toContain('inline_tok_555');
      expect(body).not.toContain('ops@example.com');

      // /api/settings/test returns actionable Chinese error guidance with redacted key
      const testRes = await app.inject({
        method: 'POST',
        url: '/api/settings/test',
        payload: {
          ...repo.getSettings(),
          provider: 'openai-compat',
          baseUrl: 'https://api.deepseek.com/v1',
          apiKey: 'sk-host-supersecret-999999',
          model: 'deepseek-chat'
        }
      });
      expect(testRes.statusCode).toBe(200);
      const testJson = testRes.json() as {
        ok: boolean;
        detail: string;
        guidance?: { category: string; actions: string[]; sanitizedDetail: string };
      };
      expect(testJson.ok).toBe(false);
      expect(testJson.guidance?.category).toBe('auth');
      expect(testJson.guidance?.actions.length).toBeGreaterThanOrEqual(2);
      expect(testRes.body).not.toContain('opaquecredential');
      expect(testRes.body).not.toContain('sk-host-supersecret-999999');
    } finally {
      fetchSpy.mockRestore();
      await app.close();
    }
  });
});
