import { IntentProposalSchema, stripReasoningTags, type CampaignMode, type ChatMessage, type LlmSettings } from '@tavern/core';
import type { z } from 'zod';
import type { StreamFinishMeta } from './quality.js';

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
  onFinishMeta?: (meta: StreamFinishMeta) => void;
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

/**
 * Finds the first balanced outermost `{ ... }` JSON candidate while respecting quoted strings.
 */
function sliceBalancedJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }
  // Fallback: unclosed trailing brace or greedy slice
  const last = text.lastIndexOf('}');
  return last > start ? text.slice(start, last + 1) : null;
}

function stripJsonCommentsOutsideStrings(raw: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < raw.length && raw[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < raw.length - 1 && !(raw[i] === '*' && raw[i + 1] === '/')) i++;
      i += 1;
      continue;
    }
    out += ch;
  }
  return out;
}

function escapeNewlinesInsideStrings(raw: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) {
        escaped = false;
        out += ch;
      } else if (ch === '\\') {
        escaped = true;
        out += ch;
      } else if (ch === '"') {
        inString = false;
        out += ch;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        // drop raw CR inside JSON string
      } else {
        out += ch;
      }
      continue;
    }
    if (ch === '"') inString = true;
    if (ch === ',' && /^\s*[}\]]/.test(raw.slice(i + 1))) continue;
    out += ch;
  }
  return out;
}

function lightweightRepairJson(candidate: string): string {
  let repaired = stripJsonCommentsOutsideStrings(candidate);
  repaired = escapeNewlinesInsideStrings(repaired);
  return repaired.trim();
}

export function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = stripThinkTags(raw);
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced ? fenced[1].trim() : trimmed;
  const candidate = sliceBalancedJsonObject(source);
  if (!candidate) {
    throw new Error('模型未返回有效 JSON 对象');
  }

  // Pass 1: Strict JSON.parse
  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Proceed to lightweight repair
  }

  // Pass 2: Lightweight repair (comments, trailing commas, unescaped newlines)
  const repaired = lightweightRepairJson(candidate);
  try {
    const parsed = JSON.parse(repaired) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Pass 3: Normalize curly quotes (common on CJK LLMs) & retry once
    const normalizedQuotes = lightweightRepairJson(
      repaired.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    );
    const parsed = JSON.parse(normalizedQuotes) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  }

  throw new Error('模型返回的 JSON 根节点不是对象');
}

function normalizeRawIntentProposal(rawObj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...rawObj };
  if (typeof out.actionType === 'string') {
    out.actionType = out.actionType.trim().toUpperCase();
  }
  const basePayload =
    out.payload && typeof out.payload === 'object' && !Array.isArray(out.payload)
      ? { ...(out.payload as Record<string, unknown>) }
      : {};

  // Lift commonly misplaced top-level fields into payload
  for (const key of ['skillName', 'difficulty', 'clueId', 'locationId', 'reason']) {
    if (out[key] !== undefined && basePayload[key] === undefined) {
      basePayload[key] = out[key];
    }
  }
  if (typeof basePayload.difficulty === 'string') {
    basePayload.difficulty = basePayload.difficulty.trim().toLowerCase();
  }
  out.payload = basePayload;

  if (out.onSuccess === null || out.onSuccess === false) {
    delete out.onSuccess;
  } else if (out.onSuccess && typeof out.onSuccess === 'object' && !Array.isArray(out.onSuccess)) {
    const os = out.onSuccess as Record<string, unknown>;
    const cleanOs: Record<string, string> = {};
    if (typeof os.clueId === 'string' && os.clueId.trim()) cleanOs.clueId = os.clueId.trim();
    if (typeof os.locationId === 'string' && os.locationId.trim()) cleanOs.locationId = os.locationId.trim();
    if (Object.keys(cleanOs).length > 0) {
      out.onSuccess = cleanOs;
    } else {
      delete out.onSuccess;
    }
  }

  if (out.stakes !== undefined && typeof out.stakes !== 'string') {
    delete out.stakes;
  }

  return out;
}

export function parseIntentProposal(raw: string): IntentProposal {
  const obj = extractJsonObject(raw);
  const normalized = normalizeRawIntentProposal(obj);
  return IntentProposalSchema.parse(normalized);
}

export function parseIntentProposalSafe(
  raw: string,
  fallback: { actorId: string; userInput: string }
): { proposal: IntentProposal; repaired: boolean; usedFallback: boolean } {
  try {
    const strictParsed = IntentProposalSchema.safeParse(JSON.parse(stripThinkTags(raw).trim()));
    if (strictParsed.success) {
      return { proposal: strictParsed.data, repaired: false, usedFallback: false };
    }
  } catch {
    // Fall through to repair pass
  }

  try {
    const proposal = parseIntentProposal(raw);
    return { proposal, repaired: true, usedFallback: false };
  } catch {
    return {
      proposal: {
        actionType: 'SPEAK',
        payload: { actorId: fallback.actorId, text: fallback.userInput }
      },
      repaired: false,
      usedFallback: true
    };
  }
}
