import http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import {
  isOllamaBaseUrl,
  OLLAMA_SAFE_MAX_CTX,
  OpenAiCompatAdapter,
  resolveEffectiveContextWindow
} from '../src/llm/openai-compat.js';

describe('Ollama native num_ctx, context budgeting & truncation guard', () => {
  const servers: http.Server[] = [];

  afterEach(async () => {
    while (servers.length > 0) {
      const s = servers.pop()!;
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  });

  async function startMockServer(
    handler: (req: http.IncomingMessage, body: Record<string, unknown>, res: http.ServerResponse) => void
  ): Promise<string> {
    const server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => { raw += c.toString('utf8'); });
      req.on('end', () => {
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        handler(req, body, res);
      });
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('failed to bind mock server');
    return `http://127.0.0.1:${addr.port}/v1`;
  }

  it('strictly identifies Ollama endpoints by host/port and caps context window safely', () => {
    expect(isOllamaBaseUrl('http://127.0.0.1:11434/v1')).toBe(true);
    expect(isOllamaBaseUrl('http://localhost:11434/v1')).toBe(true);
    expect(isOllamaBaseUrl('http://ollama:11434/v1')).toBe(true);
    expect(isOllamaBaseUrl('https://api.deepseek.com/v1')).toBe(false);
    expect(isOllamaBaseUrl('https://relay.example.com/11434/v1')).toBe(false);
    expect(isOllamaBaseUrl('http://127.0.0.1:1234/v1')).toBe(false);

    expect(resolveEffectiveContextWindow('openai-compat', 'http://127.0.0.1:11434/v1', 32768)).toBe(OLLAMA_SAFE_MAX_CTX);
    expect(resolveEffectiveContextWindow('openai-compat', 'http://127.0.0.1:11434/v1', 4096)).toBe(4096);
    expect(resolveEffectiveContextWindow('openai-compat', 'https://api.deepseek.com/v1', 32768)).toBe(32768);
  });

  it('routes Ollama native /api/chat with num_ctx, safe repeat_penalty, thinking tags and trailing-line flush', async () => {
    const seen: Array<{ url: string; body: Record<string, unknown> }> = [];
    const baseUrl = await startMockServer((req, body, res) => {
      seen.push({ url: req.url ?? '', body });
      if (req.url === '/api/chat') {
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
        res.write(JSON.stringify({ message: { thinking: '先观察现场' }, done: false }) + '\n');
        res.write(JSON.stringify({ message: { content: '煤油灯微光晃动，' }, done: false }) + '\n');
        // Deliberately omit trailing newline to verify final buffer flush
        res.end(JSON.stringify({ message: { content: '你在吧台暗格发现了一张旧船票。' }, done: true, done_reason: 'stop' }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const adapter = new OpenAiCompatAdapter(baseUrl, '', 'qwen2.5vl:7b', {
      contextWindowTokens: 32768,
      forceOllamaNative: true
    });
    const chunks: string[] = [];
    const out = await adapter.streamNarration(
      {
        messages: [{ role: 'user', content: '搜查吧台' }],
        temperature: 0.8,
        maxTokens: 1024,
        topP: 0.95,
        frequencyPenalty: 0.95,
        includeReasoning: true,
        mode: 'ai_gm'
      },
      (c) => chunks.push(c)
    );

    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('/api/chat');
    const opts = seen[0].body.options as Record<string, number>;
    expect(opts.num_ctx).toBe(8192);
    expect(opts.num_predict).toBe(1024);
    expect(opts.repeat_penalty).toBeLessThanOrEqual(1.25);
    expect(out).toContain('<think>\n先观察现场\n</think>');
    expect(out).toContain('你在吧台暗格发现了一张旧船票。');
    expect(out).not.toContain('提前截断');
    expect(chunks.join('')).toBe(out);
  });

  it('falls back cleanly to /v1/chat/completions when /api/chat returns 404 and flags 2-char length truncation', async () => {
    const seenUrls: string[] = [];
    const baseUrl = await startMockServer((req, _body, res) => {
      seenUrls.push(req.url ?? '');
      if (req.url === '/api/chat') {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      if (req.url === '/v1/chat/completions') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: {"choices":[{"delta":{"content":"你打"},"finish_reason":null}]}\n\n');
        // Deliberately omit trailing newline on final frame
        res.end('data: {"choices":[{"delta":{},"finish_reason":"length"}]}');
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const adapter = new OpenAiCompatAdapter(baseUrl, '', 'qwen2.5vl:7b', {
      contextWindowTokens: 8192,
      forceOllamaNative: true
    });
    const out = await adapter.streamNarration(
      {
        messages: [{ role: 'user', content: '搜查提灯者酒馆' }],
        temperature: 0.8,
        maxTokens: 512,
        mode: 'ai_gm'
      },
      () => {}
    );

    expect(seenUrls).toEqual(['/api/chat', '/v1/chat/completions']);
    expect(out).toContain('你打');
    expect(out).toContain('提前截断');
  });
});
