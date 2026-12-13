import { stripReasoningTags, type CampaignMode, type ChatMessage, type IntentProposalSchema, type LlmSettings } from '@tavern/core';
import type { z } from 'zod';

export type IntentProposal = z.infer<typeof IntentProposalSchema>;

export interface ProposeIntentInput {
  messages: ChatMessage[];
  actorId: string;
  availableSkills: string[];
  lockedClues?: Array<{ clueId: string; title: string; skills?: string[]; difficulty?: string; trigger?: string }>;
  destination?: { id: string; name: string };
  signal?: AbortSignal;
  userInput: string;
  temperature: number;
  maxTokens: number;
}

export interface StreamNarrationInput {
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  includeReasoning?: boolean;
  swipeIndex?: number;
  mode: CampaignMode;
  signal?: AbortSignal;
}

export interface LlmAdapter {
  readonly modelId: string;
  proposeIntent(input: ProposeIntentInput): Promise<IntentProposal>;
  streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string>;
  testConnection(settings: LlmSettings): Promise<{ ok: boolean; detail: string }>;
}

export function stripThinkTags(raw: string): string {
  return stripReasoningTags(raw);
}

export function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = stripThinkTags(raw);
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('模型未返回有效 JSON 对象');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
}
