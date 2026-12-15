import type { ChatMessage, LlmSettings } from '@tavern/core';
import { parseIntentProposal, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';
import { resolveOutputTokenBudget } from './quality.js';
import { consumeStreamBody, fetchWithRetry } from './resilience.js';

export class AnthropicAdapter implements LlmAdapter {
  readonly modelId: string;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    model: string
  ) {
    this.modelId = model;
  }

  private endpoint(path: string): string {
    const base = (this.baseUrl || 'https://api.anthropic.com').replace(/\/+$/, '');
    return `${base}${path}`;
  }

  private splitSystem(messages: ChatMessage[]): { system: string; rest: Array<{ role: 'user' | 'assistant'; content: string }> } {
    const systemParts: string[] = [];
    const rest: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    for (const m of messages) {
      if (m.role === 'system') {
        systemParts.push(m.content);
      } else {
        rest.push({ role: m.role, content: m.content });
      }
    }
    return { system: systemParts.join('\n\n'), rest: rest.length ? rest : [{ role: 'user', content: '继续' }] };
  }

  async proposeIntent(input: ProposeIntentInput): Promise<IntentProposal> {
    const { system, rest } = this.splitSystem(input.messages);
    const intentMaxTokens = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'intent');
    const res = await fetchWithRetry(
      this.endpoint('/v1/messages'),
      {
        method: 'POST',
        signal: input.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.modelId,
          max_tokens: intentMaxTokens,
          temperature: Math.min(0.2, input.temperature),
          system,
          messages: rest
        })
      },
      { provider: 'anthropic', operation: 'intent' }
    );
    if (!res.ok) throw new Error(`Anthropic 接口错误 (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = json.content?.map((c) => c.text ?? '').join('') ?? '';
    return parseIntentProposal(text);
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const { system, rest } = this.splitSystem(input.messages);
    const outputBudget = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'narrate');
    const res = await fetchWithRetry(
      this.endpoint('/v1/messages'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        signal: input.signal,
        body: JSON.stringify({
          model: this.modelId,
          max_tokens: outputBudget,
          temperature: Math.max(0, Math.min(1, input.temperature)),
          stream: true,
          system,
          messages: rest
        })
      },
      { provider: 'anthropic', operation: 'narrate' }
    );
    if (!res.ok || !res.body) throw new Error(`Anthropic 流式失败 (${res.status}): ${await res.text()}`);

    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let full = '';
    let sawStop = false;
    let stopReason: string | null = null;
    let inThink = false;
    let closedThink = false;

    const emitChunk = (chunk: string) => {
      if (!chunk) return;
      full += chunk;
      onDelta(chunk);
    };

    const processLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed.startsWith('data:')) return;
      let ev: {
        type?: string;
        delta?: { type?: string; text?: string; thinking?: string; stop_reason?: string | null };
        error?: { message?: string };
      };
      try {
        ev = JSON.parse(trimmed.slice(5).trim()) as typeof ev;
      } catch {
        return;
      }
      if (ev.type === 'error' || ev.error) {
        throw new Error(ev.error?.message || 'Anthropic 流式返回错误');
      }
      if (ev.type === 'content_block_delta') {
        const thinking = input.includeReasoning ? ev.delta?.thinking : undefined;
        if (thinking && !closedThink) {
          if (!inThink) {
            emitChunk('<think>\n');
            inThink = true;
          }
          emitChunk(thinking);
        }
        if (ev.delta?.text) {
          if (inThink) {
            emitChunk('\n</think>\n\n');
            inThink = false;
            closedThink = true;
          }
          emitChunk(ev.delta.text);
        }
      }
      if (ev.type === 'message_delta' && ev.delta?.stop_reason) {
        stopReason = ev.delta.stop_reason;
      }
      if (ev.type === 'message_stop') {
        sawStop = true;
      }
    };

    await consumeStreamBody(res.body, input.signal, (value) => {
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) processLine(line);
    });
    buffer += decoder.decode();
    if (buffer.trim()) processLine(buffer);

    if (inThink) {
      emitChunk('\n</think>');
    }
    if (input.signal?.aborted) {
      return full;
    }
    if (!sawStop && !full) {
      throw new Error('Anthropic 流式响应在完成前中断');
    }
    if (!sawStop) {
      throw new Error('Anthropic 流式响应未收到 message_stop，可能已截断');
    }
    input.onFinishMeta?.({ finishReason: stopReason, fromRealUpstream: true, provider: 'anthropic' });
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    const res = await fetchWithRetry(
      this.endpoint('/v1/messages'),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          model: this.modelId,
          max_tokens: 16,
          messages: [{ role: 'user', content: 'OK' }]
        })
      },
      { maxRetries: 1, provider: 'anthropic', operation: 'test' }
    );
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
    return { ok: true, detail: `Anthropic 模型连通 (${this.modelId})` };
  }
}
