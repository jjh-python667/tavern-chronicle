import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FixedDiceSource, MODULE_MIDNIGHT_DORM_404 } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import type { LlmAdapter, StreamNarrationInput } from '../src/llm/adapter.js';
import { AnthropicAdapter } from '../src/llm/anthropic.js';
import { GeminiAdapter } from '../src/llm/gemini.js';
import { OpenAiCompatAdapter } from '../src/llm/openai-compat.js';
import {
  collectSafeModelAdvisories,
  detectLocalRuntimeKind,
  guardAgainstRailroadedNarration,
  resolveEffectiveContextWindow,
  resolveOutputTokenBudget,
  resolvePacingOutputCap
} from '../src/llm/quality.js';

describe('LLM End-to-End Reliability, Self-Healing & Chaos Protection', () => {
  const tempDirs: string[] = [];
  const servers: http.Server[] = [];

  function makeTempDb(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tavern-llm-rel-'));
    tempDirs.push(dir);
    return path.join(dir, 'chronicle.db');
  }

  afterEach(async () => {
    while (servers.length > 0) {
      const s = servers.pop()!;
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  async function startMockHttp(
    handler: (req: http.IncomingMessage, body: Record<string, unknown>, res: http.ServerResponse) => void
  ): Promise<string> {
    const server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => { raw += c.toString('utf8'); });
      req.on('end', () => {
        const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        handler(req, parsed, res);
      });
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('failed to bind server');
    return `http://127.0.0.1:${addr.port}`;
  }

  it('auto-recovers from 2-char length truncation via compacted context retry and resets live stream', async () => {
    const seenInputs: StreamNarrationInput[] = [];
    let attempt = 0;
    const flakyAdapter: LlmAdapter = {
      modelId: 'qwen2.5vl:7b',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input, onDelta) => {
        seenInputs.push(input);
        attempt += 1;
        if (attempt === 1) {
          onDelta('你打');
          input.onFinishMeta?.({ finishReason: 'length', fromRealUpstream: true, provider: 'ollama-native' });
          return '你打';
        }
        const full = '手电光柱扫过潮湿的走廊，门牌阴影里隐约露出一枚遗落的黄铜钥匙。';
        onDelta(full);
        input.onFinishMeta?.({ finishReason: 'stop', fromRealUpstream: true, provider: 'ollama-native' });
        return full;
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(),
      rng: new FixedDiceSource({ d100Results: [22] }),
      adapterOverride: { narrator: flakyAdapter, gmIntent: flakyAdapter },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      repo.saveSettings({ ...repo.getSettings(), frequencyPenalty: 0.95, presencePenalty: 0.4, contextWindowTokens: 32768 });
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;
      const head0 = repo.getBranch(branchId)!.headRevisionId;
      const packets: Array<{ event: string; data: Record<string, unknown> }> = [];

      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: head0, input: '/rc 侦查' },
        (pkt) => packets.push(pkt)
      );

      expect(attempt).toBe(2);
      expect(seenInputs[1].frequencyPenalty).toBe(0);
      expect(seenInputs[1].presencePenalty).toBe(0);
      expect(packets.some((p) => p.event === 'stage' && p.data.resetStream === true)).toBe(true);
      const saved = orchestrator.getCampaignView(camp.id).timeline.at(-1)!.activeNarration!.content;
      expect(saved).toBe('手电光柱扫过潮湿的走廊，门牌阴影里隐约露出一枚遗落的黄铜钥匙。');
      expect(saved).not.toContain('你打');
    } finally {
      await app.close();
    }
  });

  it('auto-recovers from reasoning-only <think> exhaustion and boosts output budget on retry', async () => {
    const seenMaxTokens: number[] = [];
    let attempt = 0;
    const thinkingAdapter: LlmAdapter = {
      modelId: 'deepseek-r1:8b',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input, onDelta) => {
        seenMaxTokens.push(input.maxTokens);
        attempt += 1;
        if (attempt === 1) {
          const onlyThink = '<think>\n一直在反复推敲这间教室的线索和气氛，忘了输出正文。\n</think>';
          onDelta(onlyThink);
          input.onFinishMeta?.({ finishReason: 'length', fromRealUpstream: true, provider: 'ollama-native' });
          return onlyThink;
        }
        const ok = '<think>\n简洁推理。\n</think>\n\n你推开虚掩的值班室木门，桌角还留着半杯温热的浓茶与一串挂牌钥匙。';
        onDelta(ok);
        input.onFinishMeta?.({ finishReason: 'stop', fromRealUpstream: true, provider: 'ollama-native' });
        return ok;
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: thinkingAdapter, gmIntent: thinkingAdapter },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      repo.saveSettings({ ...repo.getSettings(), maxOutputTokens: 512 });
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;
      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '查看值班室' },
        () => {}
      );
      expect(attempt).toBe(2);
      expect(seenMaxTokens[1]).toBeGreaterThanOrEqual(2048);
      const saved = orchestrator.getCampaignView(camp.id).timeline.at(-1)!.activeNarration!.content;
      expect(saved).toContain('你推开虚掩的值班室木门');
    } finally {
      await app.close();
    }
  });

  it('auto-recovers from <tool_call> degenerate garbage and HTTP 400 context overflow without re-rolling dice', async () => {
    let calls = 0;
    const chaosAdapter: LlmAdapter = {
      modelId: 'qwen2.5vl:7b',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input, onDelta) => {
        calls += 1;
        if (calls === 1) {
          const garbage = 'osome\n<tool_call>\n<tool_call>';
          onDelta(garbage);
          input.onFinishMeta?.({ finishReason: 'stop', fromRealUpstream: true, provider: 'ollama-native' });
          return garbage;
        }
        if (calls === 2) {
          const clean = '窗外暴雨如注，你在泛黄的值班日志里翻到了五年前四〇四室封锁当夜的签名。';
          onDelta(clean);
          input.onFinishMeta?.({ finishReason: 'stop', fromRealUpstream: true, provider: 'ollama-native' });
          return clean;
        }
        if (calls === 3) {
          throw new Error('OpenAI 流式生成失败 (400): maximum context length exceeded');
        }
        const clean2 = '紧凑上下文重试后，旧楼梯间传来一阵若有若无的金属轻响，引人抬头望去。';
        onDelta(clean2);
        input.onFinishMeta?.({ finishReason: 'stop', fromRealUpstream: true, provider: 'openai-compat' });
        return clean2;
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(),
      rng: new FixedDiceSource({ d100Results: [18, 35] }),
      adapterOverride: { narrator: chaosAdapter, gmIntent: chaosAdapter },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;

      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '/rc 侦查' },
        () => {}
      );
      const t1 = orchestrator.getCampaignView(camp.id).timeline.at(-1)!;
      expect(t1.activeNarration!.content).toContain('五年前四〇四室');
      expect(t1.activeNarration!.content).not.toContain('<tool_call>');
      expect(t1.events[0].payload.roll).toBe(18);

      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '/rc 聆听' },
        () => {}
      );
      const t2 = orchestrator.getCampaignView(camp.id).timeline.at(-1)!;
      expect(t2.activeNarration!.content).toContain('旧楼梯间传来一阵');
      expect(t2.events[0].payload.roll).toBe(35);
    } finally {
      await app.close();
    }
  });

  it('preserves partial streamed text and appends explicit notice on mid-stream timeout or disconnect', async () => {
    let mode: 'timeout' | 'disconnect' = 'timeout';
    const partialFailAdapter: LlmAdapter = {
      modelId: 'slow-local-model',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input, onDelta) => {
        if (mode === 'timeout') {
          onDelta('煤油灯在穿堂风里微微摇晃');
          await new Promise<void>((_, reject) => {
            input.signal?.addEventListener('abort', () => reject(new Error('timeout')), { once: true });
          });
          return '煤油灯在穿堂风里微微摇晃';
        }
        onDelta('走廊尽头的应急红灯忽然熄灭了一瞬');
        throw new Error('ECONNRESET');
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: partialFailAdapter, gmIntent: partialFailAdapter },
      orchestratorOptions: { narratorTimeoutMs: 120 },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;

      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '观察走廊' },
        () => {}
      );
      const timeoutText = orchestrator.getCampaignView(camp.id).timeline.at(-1)!.activeNarration!.content;
      expect(timeoutText).toContain('煤油灯在穿堂风里微微摇晃');
      expect(timeoutText).toContain('响应超时');

      mode = 'disconnect';
      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '继续往前' },
        () => {}
      );
      const netText = orchestrator.getCampaignView(camp.id).timeline.at(-1)!.activeNarration!.content;
      expect(netText).toContain('走廊尽头的应急红灯忽然熄灭了一瞬');
      expect(netText).toContain('连接中断');
    } finally {
      await app.close();
    }
  });

  it('handles non-SSE JSON relays, Anthropic thinking+flush, Gemini thought+SAFETY, and local advisories', async () => {
    const base = await startMockHttp((req, _body, res) => {
      if (req.url === '/v1/chat/completions') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            choices: [
              {
                message: { content: '中转站直接返回非流式完整旁白内容。' },
                finish_reason: 'stop'
              }
            ]
          })
        );
        return;
      }
      if (req.url === '/v1/messages') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: {"type":"content_block_delta","delta":{"thinking":"先核对线索"}}\n\n');
        res.write('data: {"type":"content_block_delta","delta":{"text":"暗门后透出一线微光。"}}\n\n');
        res.write('data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\n');
        // No trailing newline to verify final buffer flush
        res.end('data: {"type":"message_stop"}');
        return;
      }
      if (req.url?.includes(':streamGenerateContent')) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: {"candidates":[{"content":{"parts":[{"text":"内部构思","thought":true}]}}]}\n\n');
        res.end('data: {"candidates":[{"finishReason":"SAFETY"}]}');
        return;
      }
      res.writeHead(404);
      res.end();
    });

    // 1. Non-SSE JSON relay fallback
    const oai = new OpenAiCompatAdapter(`${base}/v1`, 'k', 'deepseek-chat');
    let oaiReason: string | null | undefined;
    const oaiOut = await oai.streamNarration(
      {
        messages: [{ role: 'user', content: '查看' }],
        temperature: 0.7,
        maxTokens: 512,
        mode: 'ai_gm',
        onFinishMeta: (m) => { oaiReason = m.finishReason; }
      },
      () => {}
    );
    expect(oaiOut).toBe('中转站直接返回非流式完整旁白内容。');
    expect(oaiReason).toBe('stop');

    // 2. Anthropic thinking_delta + trailing buffer flush
    const claude = new AnthropicAdapter(base, 'k', 'claude-sonnet-4-20250514');
    let claudeReason: string | null | undefined;
    const claudeOut = await claude.streamNarration(
      {
        messages: [{ role: 'user', content: '推门' }],
        temperature: 0.7,
        maxTokens: 512,
        includeReasoning: true,
        mode: 'ai_gm',
        onFinishMeta: (m) => { claudeReason = m.finishReason; }
      },
      () => {}
    );
    expect(claudeOut).toContain('<think>\n先核对线索\n</think>');
    expect(claudeOut).toContain('暗门后透出一线微光。');
    expect(claudeReason).toBe('end_turn');

    // 3. Gemini thought separation + SAFETY finishReason reporting + trailing flush
    const gemini = new GeminiAdapter(base, 'k', 'gemini-2.5-flash');
    let geminiReason: string | null | undefined;
    const geminiOut = await gemini.streamNarration(
      {
        messages: [{ role: 'user', content: '检验尸体' }],
        temperature: 0.7,
        maxTokens: 512,
        includeReasoning: true,
        mode: 'ai_gm',
        onFinishMeta: (m) => { geminiReason = m.finishReason; }
      },
      () => {}
    );
    expect(geminiOut).toContain('<think>\n内部构思\n</think>');
    expect(geminiReason).toBe('SAFETY');

    // 4. Local runtimes (LM Studio / Ollama), reasoning output floor, and safe advisories
    expect(detectLocalRuntimeKind('http://127.0.0.1:1234/v1')).toBe('lmstudio');
    expect(resolveEffectiveContextWindow('openai-compat', 'http://127.0.0.1:1234/v1', 32768)).toBe(8192);
    expect(resolveOutputTokenBudget('deepseek-r1:8b', 256, 'intent')).toBeGreaterThanOrEqual(1024);
    expect(resolveOutputTokenBudget('deepseek-r1:8b', 512, 'narrate')).toBeGreaterThanOrEqual(2048);

    const advisories = collectSafeModelAdvisories({
      provider: 'openai-compat',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'qwen2.5vl:7b',
      contextWindowTokens: 32768,
      frequencyPenalty: 0.95
    });
    expect(advisories.join(' ')).toContain('视觉');
    expect(advisories.join(' ')).toContain('频率惩罚');
    expect(advisories.join(' ')).toContain('8192');
  });

  it.each([
    ['concise', 420, 380], ['standard', 680, 520], ['literary', 960, 760]
  ] as const)('bounds the first paragraph at complete dialogue in %s', (narrationLength, cap, limit) => {
    expect(resolvePacingOutputCap('qwen2.5:7b', 2048, narrationLength)).toBe(cap);
    expect(resolvePacingOutputCap('qwen2.5:7b', 256, narrationLength)).toBe(256);
    expect(resolvePacingOutputCap('deepseek-r1:8b', 2048, narrationLength)).toBe(2048);
    const think = '<think>原样保留。\n[镜头切至夜晚]</think>';
    const line = '守夜人问：“谁在那儿？快回答！”';
    const options = { narrationLength, sceneChangedThisTurn: false };
    for (const tail of ['', '\n\n后续。']) {
      const raw = think + '\n\n' + line.repeat(80) + tail;
      const safe = guardAgainstRailroadedNarration(raw, options);
      expect(safe.startsWith(think + '\n\n')).toBe(true);
      const body = safe.slice(think.length + 2);
      expect(body.length).toBeLessThanOrEqual(limit);
      expect(body).toBe(line.repeat(body.length / line.length));
      expect(body).toContain(line);
      expect(guardAgainstRailroadedNarration(raw, { ...options, isSummary: true })).toBe(raw);
    }
    const multi = '守夜人说：“风很大。\n\n' + '等等。'.repeat(400) + '”';
    expect(guardAgainstRailroadedNarration(multi, options).endsWith('”')).toBe(true);
    const longQuote = guardAgainstRailroadedNarration('他说：“' + '等等'.repeat(600) + '！”', options);
    expect(longQuote.length).toBeLessThanOrEqual(limit);
    expect(longQuote.endsWith('”')).toBe(true);
  });

  it('recognizes decorated transitions even after short beats but preserves quoted lines and real moves', () => {
    for (const heading of ['**（场景切换：大厅）**', '--- 场景转场 ---', '[镜头切至甲板]', '（切换至密室）']) {
      const raw = '灯灭了。\n' + heading + '\n越界段落。';
      expect(guardAgainstRailroadedNarration(raw, { sceneChangedThisTurn: false })).toBe('灯灭了。');
      expect(guardAgainstRailroadedNarration(raw, { sceneChangedThisTurn: true })).toBe(raw);
    }
    const lines = '风声。'.repeat(20) + '他说：“请照着念。\n（场景切换：大厅）\n继续。”\n「场景转场」';
    expect(guardAgainstRailroadedNarration(lines, { sceneChangedThisTurn: false })).toBe(lines);
  });

  it.each(['complete', 'disconnect', 'abort'])('persists only the guarded stream on turn and swipe (%s)', async mode => {
    const safe = '走廊的灯在风中轻晃。'.repeat(6);
    const raw = safe + '\n（场景转场）\n越界段落。';
    const controller = new AbortController();
    const adapter: LlmAdapter = {
      modelId: 'qwen2.5:7b',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (_, delta) => {
        delta(safe);
        delta(raw.slice(safe.length));
        if (mode === 'disconnect') throw new Error('disconnected');
        if (mode === 'abort') controller.abort();
        return raw;
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };
    const { app, repo, orchestrator } = await createServerApp({
      dbPath: ':memory:', adapterOverride: { narrator: adapter, gmIntent: adapter },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const params = { campaignId: camp.id, branchId: camp.activeBranchId, signal: controller.signal };
      const done: unknown[] = [];
      const emit = (packet: { event: string; data: Record<string, unknown> }) => {
        if (packet.event === 'done') done.push(packet.data.narration);
      };
      await orchestrator.executeTurn({ ...params, input: '/rc 侦查',
        expectedRevisionId: repo.getBranch(params.branchId)!.headRevisionId }, emit);
      const check = () => {
        const content = orchestrator.getCampaignView(camp.id).timeline.at(-1)!.activeNarration!.content;
        expect(content).toContain(safe);
        expect(content).not.toContain('越界段落');
        if (mode === 'disconnect') expect(content).toContain('连接中断');
        expect(done.pop()).toMatchObject({ content });
      };
      check();
      if (mode !== 'abort') {
        await orchestrator.swipeRevision({ ...params, revisionId: repo.getBranch(params.branchId)!.headRevisionId! }, emit);
        check();
      }
    } finally {
      await app.close();
    }
  });

  it('guards against AI-GM fake scene transitions and runaway multi-beat novellas without starving reasoning models', async () => {
    expect(resolvePacingOutputCap('qwen2.5:7b', 2048, 'standard')).toBe(680);
    expect(resolvePacingOutputCap('deepseek-r1:8b', 2048, 'standard')).toBe(2048);

    const hallucinated = [
      '陈伯擦了擦眼角的焦急，低声指向柜台角落残留的几粒淡金铜粉。',
      '“前门锁得好好的，人十有八九还在后院那一片。”陈伯咽了口唾沫。',
      '（场景转场至老旧储藏室）',
      '你独自一脚踹开储藏室大门并当场把偷表贼五花大绑带走，陈伯含泪宣布案子已结。'
    ].join('\n\n');

    const guardedNoMove = guardAgainstRailroadedNarration(hallucinated, {
      sceneChangedThisTurn: false,
      narrationLength: 'standard'
    });
    expect(guardedNoMove).toContain('陈伯擦了擦眼角');
    expect(guardedNoMove).not.toContain('场景转场');
    expect(guardedNoMove).not.toContain('五花大绑');

    const guardedRealMove = guardAgainstRailroadedNarration(hallucinated, {
      sceneChangedThisTurn: true,
      narrationLength: 'standard'
    });
    expect(guardedRealMove).toContain('五花大绑');

    const seenMaxTokens: number[] = [];
    const verboseAdapter: LlmAdapter = {
      modelId: 'qwen2.5:7b',
      proposeIntent: async () => ({ actionType: 'SPEAK', payload: {} }),
      streamNarration: async (input, onDelta) => {
        seenMaxTokens.push(input.maxTokens);
        onDelta(hallucinated);
        input.onFinishMeta?.({ finishReason: 'stop', fromRealUpstream: true, provider: 'ollama-native' });
        return hallucinated;
      },
      testConnection: async () => ({ ok: true, detail: 'ok' })
    };

    const { app, repo, orchestrator } = await createServerApp({
      dbPath: makeTempDb(),
      adapterOverride: { narrator: verboseAdapter, gmIntent: verboseAdapter },
      hubOptions: { heartbeatIntervalMs: 0 }
    });
    try {
      repo.saveSettings({ ...repo.getSettings(), maxOutputTokens: 2048, narrationLength: 'standard' });
      const camp = repo.createCampaignFromModule({ modulePack: MODULE_MIDNIGHT_DORM_404 });
      const branchId = camp.activeBranchId;
      await orchestrator.executeTurn(
        { campaignId: camp.id, branchId, expectedRevisionId: repo.getBranch(branchId)!.headRevisionId, input: '先看看大厅地面' },
        () => {}
      );
      expect(seenMaxTokens[0]).toBe(680);
      const saved = orchestrator.getCampaignView(camp.id).timeline.at(-1)!.activeNarration!.content;
      expect(saved).not.toContain('五花大绑');
    } finally {
      await app.close();
    }
  });
});
