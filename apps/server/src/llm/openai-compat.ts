import { IntentProposalSchema } from '@tavern/core';
import type { LlmSettings } from '@tavern/core';
import { extractJsonObject, type IntentProposal, type LlmAdapter, type ProposeIntentInput, type StreamNarrationInput } from './adapter.js';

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
    const clueHint =
      input.lockedClues && input.lockedClues.length > 0
        ? `尚未解锁的隐藏线索（仅当玩家通过合理调查或互动确实应发现真相时才输出 REVEAL_CLUE 并填入对应 clueId）: ${input.lockedClues
            .map((c) => `${c.clueId}(${c.title})`)
            .join(', ')}`
        : '';
    const instruction = [
      '请根据玩家行动提议一个严格符合 JSON Schema 的结构化命令对象。',
      `可用技能: ${input.availableSkills.join(', ')}`,
      clueHint,
      `默认角色 actorId: "${input.actorId}"`,
      '允许的 actionType: "SPEAK" | "ATTEMPT_CHECK" | "SAN_CHECK" | "REVEAL_CLUE" | "ESTABLISH_FACT".',
      '规则：若仅是日常对话、观察已知信息或无不确定风险的动作请用 "SPEAK"；有失败风险或需验证能力时用 "ATTEMPT_CHECK"。',
      '仅输出 JSON 对象，格式示例: {"actionType":"ATTEMPT_CHECK","payload":{"actorId":"' +
        input.actorId +
        '","skillName":"侦查","difficulty":"regular","bonusDice":0,"penaltyDice":0,"pushed":false},"stakes":"若失败可能会遗漏线索并引起走廊注意"}'
    ]
      .filter(Boolean)
      .join('\n');

    const res = await fetch(this.endpoint('/chat/completions'), {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model: this.modelId,
        temperature: Math.min(0.4, input.temperature),
        max_tokens: Math.min(512, input.maxTokens),
        messages: [...input.messages, { role: 'system', content: instruction }]
      })
    });

    if (!res.ok) {
      throw new Error(`OpenAI 兼容接口错误 (${res.status}): ${await res.text()}`);
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = json.choices?.[0]?.message?.content ?? '';
    return IntentProposalSchema.parse(extractJsonObject(text));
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

    const res = await fetch(this.endpoint('/chat/completions'), {
      method: 'POST',
      headers: this.headers(),
      signal: input.signal,
      body: JSON.stringify(bodyObj)
    });

    if (!res.ok || !res.body) {
      throw new Error(`OpenAI 流式生成失败 (${res.status}): ${await res.text()}`);
    }

    const reader = res.body.getReader();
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
    }
    if (inThink) {
      emitChunk('\n</think>');
    }
    return full;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    const res = await fetch(this.endpoint('/chat/completions'), {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        model: this.modelId,
        max_tokens: 16,
        messages: [{ role: 'user', content: '回复 OK' }]
      })
    });
    if (!res.ok) {
      return { ok: false, detail: `HTTP ${res.status}: ${await res.text()}` };
    }
    return { ok: true, detail: `已连通 ${this.endpoint('/chat/completions')} (${this.modelId})` };
  }
}
