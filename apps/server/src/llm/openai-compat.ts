import type { LlmSettings } from '@tavern/core';
import { parseIntentProposal, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';
import { consumeStreamBody, fetchWithRetry } from './resilience.js';

export class OpenAiCompatAdapter implements LlmAdapter {
  readonly modelId: string;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    model: string
  ) {
    this.modelId = model;
  }

  private endpoint(path: string): string {
    return `${this.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey) h.Authorization = `Bearer ${this.apiKey}`;
    return h;
  }

  async proposeIntent(input: ProposeIntentInput): Promise<IntentProposal> {
    const res = await fetchWithRetry(
      this.endpoint('/chat/completions'),
      {
        method: 'POST',
        signal: input.signal,
        headers: this.headers(),
        body: JSON.stringify({
          model: this.modelId,
          temperature: Math.min(0.2, input.temperature),
          max_tokens: Math.min(256, input.maxTokens),
          messages: input.messages
        })
      },
      { provider: 'openai-compat', operation: 'intent' }
    );

    if (!res.ok) {
      throw new Error(`OpenAI 兼容接口错误 (${res.status}): ${await res.text()}`);
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = json.choices?.[0]?.message?.content ?? '';
    return parseIntentProposal(text);
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const bodyObj: Record<string, unknown> = {
      model: this.modelId,
      temperature: input.temperature,
      max_tokens: input.maxTokens,
      stream: true,
      messages: input.messages
    };
    if (input.topP !== undefined) bodyObj.top_p = input.topP;
    if (input.frequencyPenalty !== undefined && input.frequencyPenalty !== 0) {
      bodyObj.frequency_penalty = input.frequencyPenalty;
    }
    if (input.presencePenalty !== undefined && input.presencePenalty !== 0) {
      bodyObj.presence_penalty = input.presencePenalty;
    }

    const res = await fetchWithRetry(
      this.endpoint('/chat/completions'),
      {
        method: 'POST',
        headers: this.headers(),
        signal: input.signal,
        body: JSON.stringify(bodyObj)
      },
      { provider: 'openai-compat', operation: 'narrate' }
    );

    if (!res.ok || !res.body) {
      throw new Error(`OpenAI 流式生成失败 (${res.status}): ${await res.text()}`);
    }

    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let full = '';
    let inThink = false;
    let closedThink = false;

    const emitChunk = (chunk: string) => {
      if (!chunk) return;
      full += chunk;
      onDelta(chunk);
    };

    await consumeStreamBody(res.body, input.signal, (value) => {
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') continue;
        let parsed: {
          choices?: Array<{ delta?: { content?: string; reasoning_content?: string } }>;
          error?: { message?: string };
        };
        try {
          parsed = JSON.parse(data) as typeof parsed;
        } catch {
          continue;
        }
        if (parsed.error) {
          throw new Error(parsed.error.message || 'OpenAI 兼容流式返回错误');
        }
        const deltaObj = parsed.choices?.[0]?.delta;
        const reasoning = input.includeReasoning ? deltaObj?.reasoning_content : undefined;
        if (reasoning && !closedThink) {
          if (!inThink) {
            emitChunk('<think>\n');
            inThink = true;
          }
          emitChunk(reasoning);
        }
        const delta = deltaObj?.content;
        if (delta) {
          if (inThink) {
            emitChunk('\n</think>\n\n');
            inThink = false;
            closedThink = true;
          }
          emitChunk(delta);
        }
      }
    });
    if (inThink) {
      emitChunk('\n</think>');
    }
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    const res = await fetchWithRetry(
      this.endpoint('/chat/completions'),
      {
        method: 'POST',
        headers: this.headers(),
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          model: this.modelId,
          max_tokens: 16,
          messages: [{ role: 'user', content: '回复 OK' }]
        })
      },
      { maxRetries: 1, provider: 'openai-compat', operation: 'test' }
    );
    if (!res.ok) {
      return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
    }
    return { ok: true, detail: `已连通 ${this.endpoint('/chat/completions')} (${this.modelId})` };
  }
}
