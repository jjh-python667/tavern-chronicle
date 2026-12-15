import type { LlmSettings } from '@tavern/core';
import {
  parseIntentProposal,
  stripThinkTags,
  type IntentProposal,
  type LlmAdapter,
  type ProposeIntentInput,
  type StreamNarrationInput
} from './adapter.js';
import {
  isOllamaBaseUrl,
  LENGTH_TRUNCATION_HINT,
  LOCAL_RUNTIME_MIN_CTX,
  LOCAL_RUNTIME_SAFE_MAX_CTX,
  resolveEffectiveContextWindow,
  resolveOutputTokenBudget
} from './quality.js';
import { consumeStreamBody, fetchWithRetry } from './resilience.js';

export { isOllamaBaseUrl, resolveEffectiveContextWindow };
export const OLLAMA_SAFE_MAX_CTX = LOCAL_RUNTIME_SAFE_MAX_CTX;
export const OLLAMA_MIN_CTX = LOCAL_RUNTIME_MIN_CTX;

export interface OpenAiCompatOptions {
  contextWindowTokens?: number;
  forceOllamaNative?: boolean;
}

function mapFrequencyPenaltyToOllamaRepeatPenalty(frequencyPenalty?: number): number | undefined {
  if (frequencyPenalty === undefined || !Number.isFinite(frequencyPenalty) || frequencyPenalty <= 0) {
    return undefined;
  }
  // OpenAI frequency_penalty (0..2) can severely degrade CJK output on llama.cpp when passed raw;
  // map gently into Ollama's safe repeat_penalty window (1.0..1.25).
  return Number((1 + Math.min(0.25, frequencyPenalty * 0.25)).toFixed(2));
}

export class OpenAiCompatAdapter implements LlmAdapter {
  readonly modelId: string;
  private readonly useOllamaNative: boolean;
  private readonly ollamaNumCtx: number;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    model: string,
    options: OpenAiCompatOptions = {}
  ) {
    this.modelId = model;
    this.useOllamaNative = Boolean(options.forceOllamaNative || isOllamaBaseUrl(baseUrl));
    const reqCtx = options.contextWindowTokens ?? OLLAMA_SAFE_MAX_CTX;
    this.ollamaNumCtx = Math.max(OLLAMA_MIN_CTX, Math.min(Math.round(reqCtx), OLLAMA_SAFE_MAX_CTX));
  }

  private endpoint(path: string): string {
    return `${this.baseUrl.replace(/\/+$/, '')}${path}`;
  }

  private ollamaChatEndpoint(): string | null {
    try {
      const u = new URL(this.baseUrl);
      return `${u.origin}/api/chat`;
    } catch {
      return null;
    }
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey) h.Authorization = `Bearer ${this.apiKey}`;
    return h;
  }

  async proposeIntent(input: ProposeIntentInput): Promise<IntentProposal> {
    const intentMaxTokens = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'intent');

    if (this.useOllamaNative) {
      const chatUrl = this.ollamaChatEndpoint();
      if (chatUrl) {
        const res = await fetchWithRetry(
          chatUrl,
          {
            method: 'POST',
            signal: input.signal,
            headers: this.headers(),
            body: JSON.stringify({
              model: this.modelId,
              stream: false,
              messages: input.messages,
              options: {
                num_ctx: this.ollamaNumCtx,
                num_predict: intentMaxTokens,
                temperature: Math.min(0.2, input.temperature)
              }
            })
          },
          { provider: 'ollama-native', operation: 'intent' }
        );
        if (res.status !== 404) {
          if (!res.ok) {
            throw new Error(`Ollama 接口错误 (${res.status}): ${await res.text()}`);
          }
          const json = (await res.json()) as {
            message?: { content?: string };
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = json.message?.content ?? json.choices?.[0]?.message?.content ?? '';
          return parseIntentProposal(text);
        }
      }
    }

    const res = await fetchWithRetry(
      this.endpoint('/chat/completions'),
      {
        method: 'POST',
        signal: input.signal,
        headers: this.headers(),
        body: JSON.stringify({
          model: this.modelId,
          temperature: Math.min(0.2, input.temperature),
          max_tokens: intentMaxTokens,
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

  private async streamOllamaNative(
    chatUrl: string,
    input: StreamNarrationInput,
    onDelta: (chunk: string) => void
  ): Promise<{ handled: boolean; full: string }> {
    const outputBudget = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'narrate');
    const opts: Record<string, unknown> = {
      num_ctx: this.ollamaNumCtx,
      num_predict: outputBudget,
      temperature: input.temperature
    };
    if (input.topP !== undefined) opts.top_p = input.topP;
    const repeatPenalty = mapFrequencyPenaltyToOllamaRepeatPenalty(input.frequencyPenalty);
    if (repeatPenalty !== undefined) opts.repeat_penalty = repeatPenalty;

    const res = await fetchWithRetry(
      chatUrl,
      {
        method: 'POST',
        headers: this.headers(),
        signal: input.signal,
        body: JSON.stringify({
          model: this.modelId,
          stream: true,
          messages: input.messages,
          options: opts
        })
      },
      { provider: 'ollama-native', operation: 'narrate' }
    );

    if (res.status === 404) {
      try {
        await res.body?.cancel();
      } catch {
        // ignore cancel errors before fallback
      }
      return { handled: false, full: '' };
    }
    if (!res.ok || !res.body) {
      throw new Error(`Ollama 流式生成失败 (${res.status}): ${await res.text()}`);
    }

    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let full = '';
    let inThink = false;
    let closedThink = false;
    let doneReason: string | undefined;

    const emitChunk = (chunk: string) => {
      if (!chunk) return;
      full += chunk;
      onDelta(chunk);
    };

    const processLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed) return;
      const payload = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed;
      if (!payload || payload === '[DONE]') return;
      let parsed: {
        message?: { content?: string; thinking?: string };
        choices?: Array<{
          delta?: { content?: string; reasoning_content?: string };
          message?: { content?: string; reasoning_content?: string };
          finish_reason?: string | null;
        }>;
        done?: boolean;
        done_reason?: string;
        error?: string | { message?: string };
      };
      try {
        parsed = JSON.parse(payload) as typeof parsed;
      } catch {
        return;
      }
      if (parsed.error) {
        const msg = typeof parsed.error === 'string' ? parsed.error : parsed.error.message;
        throw new Error(msg || 'Ollama 流式返回错误');
      }
      const choice = parsed.choices?.[0];
      if (parsed.done_reason) {
        doneReason = parsed.done_reason;
      } else if (choice?.finish_reason) {
        doneReason = choice.finish_reason;
      }
      const thinking = input.includeReasoning
        ? parsed.message?.thinking ?? choice?.delta?.reasoning_content ?? choice?.message?.reasoning_content
        : undefined;
      if (thinking && !closedThink) {
        if (!inThink) {
          emitChunk('<think>\n');
          inThink = true;
        }
        emitChunk(thinking);
      }
      const delta = parsed.message?.content ?? choice?.delta?.content ?? choice?.message?.content;
      if (delta) {
        if (inThink) {
          emitChunk('\n</think>\n\n');
          inThink = false;
          closedThink = true;
        }
        emitChunk(delta);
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
    if (input.onFinishMeta) {
      input.onFinishMeta({ finishReason: doneReason ?? null, fromRealUpstream: true, provider: 'ollama-native' });
    } else if (
      doneReason === 'length' &&
      outputBudget >= 64 &&
      !input.signal?.aborted &&
      stripThinkTags(full).trim().length < 16
    ) {
      emitChunk(LENGTH_TRUNCATION_HINT);
    }
    return { handled: true, full };
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    if (this.useOllamaNative) {
      const chatUrl = this.ollamaChatEndpoint();
      if (chatUrl) {
        const nativeRes = await this.streamOllamaNative(chatUrl, input, onDelta);
        if (nativeRes.handled) return nativeRes.full;
      }
    }

    const outputBudget = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'narrate');
    const bodyObj: Record<string, unknown> = {
      model: this.modelId,
      temperature: input.temperature,
      max_tokens: outputBudget,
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

    let full = '';
    let inThink = false;
    let closedThink = false;
    let finishReason: string | undefined;

    const emitChunk = (chunk: string) => {
      if (!chunk) return;
      full += chunk;
      onDelta(chunk);
    };

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    // Quirky OpenAI relays occasionally ignore `stream: true` and return plain JSON.
    if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
      const rawJson = await res.text();
      const parsed = JSON.parse(rawJson) as {
        choices?: Array<{
          message?: { content?: string; reasoning_content?: string };
          finish_reason?: string | null;
        }>;
        error?: { message?: string };
      };
      if (parsed.error) {
        throw new Error(parsed.error.message || 'OpenAI 兼容接口返回错误');
      }
      const choice = parsed.choices?.[0];
      finishReason = choice?.finish_reason ?? undefined;
      const reasoning = input.includeReasoning ? choice?.message?.reasoning_content : undefined;
      if (reasoning) {
        emitChunk(`<think>\n${reasoning}\n</think>\n\n`);
      }
      if (choice?.message?.content) {
        emitChunk(choice.message.content);
      }
      if (input.onFinishMeta) {
        input.onFinishMeta({ finishReason: finishReason ?? null, fromRealUpstream: true, provider: 'openai-compat' });
      } else if (
        finishReason === 'length' &&
        outputBudget >= 64 &&
        !input.signal?.aborted &&
        stripThinkTags(full).trim().length < 16
      ) {
        emitChunk(LENGTH_TRUNCATION_HINT);
      }
      return full;
    }

    const decoder = new TextDecoder('utf8');
    let buffer = '';

    const processLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed.startsWith('data:')) return;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') return;
      let parsed: {
        choices?: Array<{
          delta?: { content?: string; reasoning_content?: string };
          message?: { content?: string; reasoning_content?: string };
          finish_reason?: string | null;
        }>;
        error?: { message?: string };
      };
      try {
        parsed = JSON.parse(data) as typeof parsed;
      } catch {
        return;
      }
      if (parsed.error) {
        throw new Error(parsed.error.message || 'OpenAI 兼容流式返回错误');
      }
      const choice = parsed.choices?.[0];
      if (choice?.finish_reason) {
        finishReason = choice.finish_reason;
      }
      const deltaObj = choice?.delta ?? choice?.message;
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
    if (input.onFinishMeta) {
      input.onFinishMeta({ finishReason: finishReason ?? null, fromRealUpstream: true, provider: 'openai-compat' });
    } else if (
      finishReason === 'length' &&
      outputBudget >= 64 &&
      !input.signal?.aborted &&
      stripThinkTags(full).trim().length < 16
    ) {
      emitChunk(LENGTH_TRUNCATION_HINT);
    }
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    if (this.useOllamaNative) {
      const chatUrl = this.ollamaChatEndpoint();
      if (chatUrl) {
        const res = await fetchWithRetry(
          chatUrl,
          {
            method: 'POST',
            headers: this.headers(),
            signal: AbortSignal.timeout(45_000),
            body: JSON.stringify({
              model: this.modelId,
              stream: false,
              options: { num_ctx: this.ollamaNumCtx, num_predict: 16 },
              messages: [{ role: 'user', content: '回复 OK' }]
            })
          },
          { maxRetries: 0, provider: 'ollama-native', operation: 'test' }
        );
        if (res.status !== 404) {
          if (!res.ok) {
            return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
          }
          return { ok: true, detail: `已连通 ${chatUrl} (${this.modelId} · 自动扩窗 ${this.ollamaNumCtx} tokens)` };
        }
      }
    }

    const res = await fetchWithRetry(
      this.endpoint('/chat/completions'),
      {
        method: 'POST',
        headers: this.headers(),
        signal: AbortSignal.timeout(20_000),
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
