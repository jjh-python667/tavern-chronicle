import { IntentProposalSchema } from '@tavern/core';
import type { ChatMessage, LlmSettings } from '@tavern/core';
import { extractJsonObject, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';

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
    const clueHint =
      input.lockedClues && input.lockedClues.length > 0
        ? ` 尚未解锁线索 clueId: ${input.lockedClues.map((c) => `${c.clueId}(${c.title})`).join(', ')}（仅确认发现时才 REVEAL_CLUE）。`
        : '';
    const instruction = `\n\n请仅返回结构化命令 JSON。actionType 可选 "SPEAK" | "ATTEMPT_CHECK" | "SAN_CHECK" | "REVEAL_CLUE" | "ESTABLISH_FACT"（日常无风险对话或动作请用 SPEAK）。可用技能: ${input.availableSkills.join(', ')}。actorId="${input.actorId}"。${clueHint}`;

    const res = await fetch(this.endpoint('/v1/messages'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.modelId,
        max_tokens: 512,
        temperature: Math.min(0.4, input.temperature),
        system: system + instruction,
        messages: rest
      })
    });
    if (!res.ok) throw new Error(`Anthropic 接口错误 (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = json.content?.map((c) => c.text ?? '').join('') ?? '';
    return IntentProposalSchema.parse(extractJsonObject(text));
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const { system, rest } = this.splitSystem(input.messages);
    const res = await fetch(this.endpoint('/v1/messages'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      signal: input.signal,
      body: JSON.stringify({
        model: this.modelId,
        max_tokens: input.maxTokens,
        temperature: Math.max(0, Math.min(1, input.temperature)),
        stream: true,
        system,
        messages: rest
      })
    });
    if (!res.ok || !res.body) throw new Error(`Anthropic 流式失败 (${res.status}): ${await res.text()}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf8');
    let buffer = '';
    let full = '';
    let sawStop = false;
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
        let ev: { type?: string; delta?: { text?: string }; error?: { message?: string } };
        try {
          ev = JSON.parse(trimmed.slice(5).trim()) as typeof ev;
        } catch {
          continue;
        }
        if (ev.type === 'error' || ev.error) {
          throw new Error(ev.error?.message || 'Anthropic 流式返回错误');
        }
        if (ev.type === 'content_block_delta' && ev.delta?.text) {
          full += ev.delta.text;
          onDelta(ev.delta.text);
        }
        if (ev.type === 'message_stop') {
          sawStop = true;
        }
      }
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
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    const res = await fetch(this.endpoint('/v1/messages'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.modelId,
        max_tokens: 16,
        messages: [{ role: 'user', content: 'OK' }]
      })
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
    return { ok: true, detail: `Anthropic 模型连通 (${this.modelId})` };
  }
}
