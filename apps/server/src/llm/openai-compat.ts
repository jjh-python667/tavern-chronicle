import type { LlmSettings } from '@tavern/core';
import {
  parseIntentProposal,
  stripThinkTags,
  type IntentProposal,
  type LlmAdapter,
  type ProposeIntentInput,
  type StreamNarrationInput
} from './adapter.js';
import { consumeStreamBody, fetchWithRetry } from './resilience.js';

export const OLLAMA_SAFE_MAX_CTX = 8192;
export const OLLAMA_MIN_CTX = 4096;

export interface OpenAiCompatOptions {
  contextWindowTokens?: number;
  forceOllamaNative?: boolean;
}

/**
 * Strictly detects local/self-hosted Ollama endpoints by parsed URL host & port
 * so non-Ollama OpenAI-compatible relays are never affected.
 */
export function isOllamaBaseUrl(baseUrl: string): boolean {
  if (!baseUrl) return false;
  try {
    const u = new URL(baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return u.port === '11434' || host === 'ollama';
  } catch {
    return false;
  }
}

/**
 * Aligns context budgeting with local Ollama's safe VRAM window (`4096..8192`)
 * so `assembleContext` evicts & summarizes history before Ollama silently truncates.
 */
export function resolveEffectiveContextWindow(
  provider: string,
  baseUrl: string,
  requestedTokens: number
): number {
  const safeRequested = Number.isFinite(requestedTokens) && requestedTokens > 0 ? Math.round(requestedTokens) : 32768;
  if (provider === 'openai-compat' && isOllamaBaseUrl(baseUrl)) {
    return Math.max(OLLAMA_MIN_CTX, Math.min(safeRequested, OLLAMA_SAFE_MAX_CTX));
  }
  return safeRequested;
}

function mapFrequencyPenaltyToOllamaRepeatPenalty(frequencyPenalty?: number): number | undefined {
  if (frequencyPenalty === undefined || !Number.isFinite(frequencyPenalty) || frequencyPenalty <= 0) {
    return undefined;
  }
  // OpenAI frequency_penalty (0..2) can severely degrade CJK output on llama.cpp when passed raw;
  // map gently into Ollama's safe repeat_penalty window (1.0..1.25).
  return Number((1 + Math.min(0.25, frequencyPenalty * 0.25)).toFixed(2));
}

const LENGTH_TRUNCATION_HINT =
  '\n\n（提示：模型因上下文窗口或输出长度上限提前截断，可在「模型设置」中调低上下文上限或降低频率惩罚后点击「重写旁白」重试。）';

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
                num_predict: Math.min(256, input.maxTokens),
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

  private async streamOllamaNative(
    chatUrl: string,
    input: StreamNarrationInput,
    onDelta: (chunk: string) => void
  ): Promise<{ handled: boolean; full: string }> {
    const opts: Record<string, unknown> = {
      num_ctx: this.ollamaNumCtx,
      num_predict: input.maxTokens,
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
        ? parsed.message?.thinking ?? choice?.delta?.reasoning_content
        : undefined;
      if (thinking && !closedThink) {
        if (!inThink) {
          emitChunk('<think>\n');
          inThink = true;
        }
        emitChunk(thinking);
      }
      const delta = parsed.message?.content ?? choice?.delta?.content;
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
    if (
      doneReason === 'length' &&
      input.maxTokens >= 64 &&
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
    let finishReason: string | undefined;

    const emitChunk = (chunk: string) => {
      if (!chunk) return;
      full += chunk;
      onDelta(chunk);
    };

    const processLine = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed.startsWith('data:')) return;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') return;
      let parsed: {
        choices?: Array<{
          delta?: { content?: string; reasoning_content?: string };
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
      const deltaObj = choice?.delta;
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
    if (
      finishReason === 'length' &&
      input.maxTokens >= 64 &&
      !input.signal?.aborted &&
      stripThinkTags(full).trim().length < 16
    ) {
      emitChunk(LENGTH_TRUNCATION_HINT);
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
    const ctxHint = this.useOllamaNative ? ` · 自动扩窗 ${this.ollamaNumCtx} tokens` : '';
    return { ok: true, detail: `已连通 ${this.endpoint('/chat/completions')} (${this.modelId}${ctxHint})` };
  }
}
