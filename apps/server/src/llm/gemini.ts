import { IntentProposalSchema } from '@tavern/core';
import type { ChatMessage, LlmSettings } from '@tavern/core';
import { extractJsonObject, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';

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
    const clueHint =
      input.lockedClues && input.lockedClues.length > 0
        ? ` 尚未解锁线索 clueId: ${input.lockedClues.map((c) => `${c.clueId}(${c.title})`).join(', ')}（仅确认发现时才 REVEAL_CLUE）。`
        : '';
    body.systemInstruction.parts[0].text += `\n\n请仅输出结构化 JSON 命令。actionType 可选 "SPEAK" | "ATTEMPT_CHECK" | "SAN_CHECK" | "REVEAL_CLUE" | "ESTABLISH_FACT"（日常无风险对话或动作请用 SPEAK）。可用技能: ${input.availableSkills.join(', ')}。actorId="${input.actorId}"。${clueHint}`;
    const res = await fetch(this.endpoint('generateContent'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...body,
        generationConfig: { temperature: Math.min(0.4, input.temperature), maxOutputTokens: 512 }
      })
    });
    if (!res.ok) throw new Error(`Gemini 错误 (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    return IntentProposalSchema.parse(extractJsonObject(text));
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const body = this.toContents(input.messages);
    const url = this.endpoint('streamGenerateContent') + '&alt=sse';
    const res = await fetch(url, {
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
    });
    if (!res.ok || !res.body) throw new Error(`Gemini 流式失败 (${res.status}): ${await res.text()}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let full = '';
    while (true) {
      if (input.signal?.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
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
    }
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    const res = await fetch(this.endpoint('generateContent'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
        generationConfig: { maxOutputTokens: 16 }
      })
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
    return { ok: true, detail: `Gemini 模型连通 (${this.modelId})` };
  }
}
