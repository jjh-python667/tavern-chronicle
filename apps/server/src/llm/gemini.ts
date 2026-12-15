import type { ChatMessage, LlmSettings } from '@tavern/core';
import { parseIntentProposal, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';
import { resolveOutputTokenBudget } from './quality.js';
import { consumeStreamBody, fetchWithRetry } from './resilience.js';

type GeminiPart = { text?: string; thought?: boolean };

export class GeminiAdapter implements LlmAdapter {
  readonly modelId: string;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    model: string
  ) {
    this.modelId = model;
  }

  private endpoint(action: string): string {
    const base = (this.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
    return `${base}/models/${encodeURIComponent(this.modelId)}:${action}?key=${encodeURIComponent(this.apiKey)}`;
  }

  private toContents(messages: ChatMessage[]) {
    const systemParts: string[] = [];
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const m of messages) {
      if (m.role === 'system') {
        systemParts.push(m.content);
      } else {
        contents.push({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        });
      }
    }
    return {
      systemInstruction: { parts: [{ text: systemParts.join('\n\n') }] },
      contents: contents.length ? contents : [{ role: 'user' as const, parts: [{ text: '继续' }] }]
    };
  }

  async proposeIntent(input: ProposeIntentInput): Promise<IntentProposal> {
    const body = this.toContents(input.messages);
    const intentMaxTokens = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'intent');
    const res = await fetchWithRetry(
      this.endpoint('generateContent'),
      {
        method: 'POST',
        signal: input.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          generationConfig: { temperature: Math.min(0.2, input.temperature), maxOutputTokens: intentMaxTokens }
        })
      },
      { provider: 'gemini', operation: 'intent' }
    );
    if (!res.ok) throw new Error(`Gemini 错误 (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
    };
    const parts = json.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ||
      parts.map((p) => p.text ?? '').join('');
    return parseIntentProposal(text);
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const body = this.toContents(input.messages);
    const outputBudget = resolveOutputTokenBudget(this.modelId, input.maxTokens, 'narrate');
    const url = this.endpoint('streamGenerateContent') + '&alt=sse';
    const res = await fetchWithRetry(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: input.signal,
        body: JSON.stringify({
          ...body,
          generationConfig: {
            temperature: input.temperature,
            maxOutputTokens: outputBudget,
            ...(input.topP !== undefined ? { topP: input.topP } : {})
          }
        })
      },
      { provider: 'gemini', operation: 'narrate' }
    );
    if (!res.ok || !res.body) throw new Error(`Gemini 流式失败 (${res.status}): ${await res.text()}`);

    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let full = '';
    let inThink = false;
    let closedThink = false;
    let finishReason: string | null = null;

    const emitChunk = (chunk: string) => {
      if (!chunk) return;
      full += chunk;
      onDelta(chunk);
    };

    const processPayload = (rawJson: string) => {
      let parsed: {
        candidates?: Array<{ content?: { parts?: GeminiPart[] }; finishReason?: string | null }>;
        promptFeedback?: { blockReason?: string | null };
        error?: { message?: string };
      };
      try {
        parsed = JSON.parse(rawJson) as typeof parsed;
      } catch {
        return;
      }
      if (parsed.error) {
        throw new Error(parsed.error.message || 'Gemini 流式返回错误');
      }
      if (parsed.promptFeedback?.blockReason) {
        finishReason = parsed.promptFeedback.blockReason;
      }
      const cand = parsed.candidates?.[0];
      if (cand?.finishReason) {
        finishReason = cand.finishReason;
      }
      const parts = cand?.content?.parts ?? [];
      for (const part of parts) {
        if (!part.text) continue;
        if (part.thought) {
          if (input.includeReasoning && !closedThink) {
            if (!inThink) {
              emitChunk('<think>\n');
              inThink = true;
            }
            emitChunk(part.text);
          }
        } else {
          if (inThink) {
            emitChunk('\n</think>\n\n');
            inThink = false;
            closedThink = true;
          }
          emitChunk(part.text);
        }
      }
    };

    const contentType = res.headers.get('content-type')?.toLowerCase() ?? '';
    if (contentType.includes('application/json') && !contentType.includes('event-stream')) {
      processPayload(await res.text());
    } else {
      const processLine = (rawLine: string) => {
        const trimmed = rawLine.trim();
        if (!trimmed.startsWith('data:')) return;
        processPayload(trimmed.slice(5).trim());
      };

      await consumeStreamBody(res.body, input.signal, (value) => {
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) processLine(line);
      });
      buffer += decoder.decode();
      if (buffer.trim()) processLine(buffer);
    }

    if (inThink) {
      emitChunk('\n</think>');
    }
    input.onFinishMeta?.({ finishReason, fromRealUpstream: true, provider: 'gemini' });
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    const res = await fetchWithRetry(
      this.endpoint('generateContent'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
          generationConfig: { maxOutputTokens: 16 }
        })
      },
      { maxRetries: 1, provider: 'gemini', operation: 'test' }
    );
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
    return { ok: true, detail: `Gemini 模型连通 (${this.modelId})` };
  }
}
