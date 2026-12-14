import type { ChatMessage, LlmSettings } from '@tavern/core';
import { parseIntentProposal, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';
import { consumeStreamBody, fetchWithRetry } from './resilience.js';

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
    const res = await fetchWithRetry(
      this.endpoint('generateContent'),
      {
        method: 'POST',
        signal: input.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          generationConfig: { temperature: Math.min(0.2, input.temperature), maxOutputTokens: Math.min(256, input.maxTokens) }
        })
      },
      { provider: 'gemini', operation: 'intent' }
    );
    if (!res.ok) throw new Error(`Gemini 错误 (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    return parseIntentProposal(text);
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const body = this.toContents(input.messages);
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
            maxOutputTokens: input.maxTokens,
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
    await consumeStreamBody(res.body, input.signal, (value) => {
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        let parsed: {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        };
        try {
          parsed = JSON.parse(trimmed.slice(5).trim()) as typeof parsed;
        } catch {
          continue;
        }
        if (parsed.error) {
          throw new Error(parsed.error.message || 'Gemini 流式返回错误');
        }
        const delta = parsed.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
        if (delta) {
          full += delta;
          onDelta(delta);
        }
      }
    });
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
