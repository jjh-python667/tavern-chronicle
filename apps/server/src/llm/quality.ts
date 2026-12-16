import { stripReasoningTags } from '@tavern/core';

export const LOCAL_RUNTIME_SAFE_MAX_CTX = 8192;
export const LOCAL_RUNTIME_MIN_CTX = 4096;

export type LocalRuntimeKind = 'ollama' | 'lmstudio' | 'koboldcpp';

export type NarrationDefectKind =
  | 'ok'
  | 'empty'
  | 'reasoning_exhausted'
  | 'length_truncated_short'
  | 'degenerate_fragment'
  | 'safety_blocked';

export interface StreamFinishMeta {
  finishReason?: string | null;
  fromRealUpstream?: boolean;
  provider?: string;
}

export interface NarrationAssessment {
  kind: NarrationDefectKind;
  sanitized: string;
  visibleText: string;
  hadControlGarbage: boolean;
  shouldRetry: boolean;
}

export const LENGTH_TRUNCATION_HINT =
  '\n\n（提示：模型因上下文窗口或输出长度上限提前截断，可在「模型设置」中调低上下文上限或降低频率惩罚后点击「重写旁白」重试。）';

export type NarrationLengthMode = 'concise' | 'standard' | 'literary';

const FAKE_SCENE_TRANSITION_LINE_RE =
  /^[*#_（(\[【—\-\s]*(?:骰点已解锁[，,、\s]*)?(?:场景转场|场景切换|转场至|切换至|镜头切换|镜头切至)[^）)\]】\n]{0,48}[）)\]】—\-*_\s]*$/;

const quotePairs: Record<string, string> = { '“': '”', '「': '」', '『': '』', '"': '"' };

function trackQuote(stack: string[], ch: string) {
  if (ch === stack.at(-1)) stack.pop();
  else if (quotePairs[ch]) stack.push(quotePairs[ch]);
}

function trimLongBeat(text: string, target: number, limit: number): string {
  const quotes: string[] = [];
  let boundary = 0;
  let offset = 0;
  for (const ch of text) {
    if (offset + ch.length > limit) break;
    offset += ch.length;
    trackQuote(quotes, ch);
    if (!quotes.length && /[。！？…」』”"]/.test(ch)) {
      boundary = offset;
      if (offset >= target) break;
    }
  }
  if (boundary) return text.slice(0, boundary);
  // A model may stream a single unpunctuated speech. Reserve space for ellipsis and closing quotes.
  quotes.length = 0;
  offset = 0;
  for (const ch of text) {
    if (offset + ch.length + quotes.length + 2 > limit) break;
    trackQuote(quotes, ch);
    offset += ch.length;
  }
  return text.slice(0, offset).trimEnd() + '…' + quotes.reverse().join('');
}

/**
 * Caps narrator output token budget for non-reasoning models so single turns respond in one tight story beat
 * instead of rambling through multiple rooms/resolutions in a single reply, while keeping full reasoning budgets intact.
 */
export function resolvePacingOutputCap(
  modelId: string,
  requestedMaxTokens: number,
  narrationLength: NarrationLengthMode = 'standard'
): number {
  const safeReq = Math.max(128, Math.round(requestedMaxTokens || 1024));
  if (isReasoningModelId(modelId)) {
    return safeReq;
  }
  const cap = narrationLength === 'concise' ? 420 : narrationLength === 'literary' ? 960 : 680;
  return Math.min(safeReq, cap);
}

/**
 * Prevents AI-GM railroading by stopping before hallucinated scene transitions when no real SCENE_CHANGED occurred
 * and keeping runaway novella outputs within a single dramatic beat without breaking `<think>` blocks or mid-sentence text.
 */
export function guardAgainstRailroadedNarration(
  raw: string,
  opts: {
    sceneChangedThisTurn: boolean;
    narrationLength?: NarrationLengthMode;
    isSummary?: boolean;
  }
): string {
  if (!raw || opts.isSummary) return raw;
  const trimmed = raw.trim();
  const thinkBlocks: string[] = [];
  const visibleWithTokens = trimmed.replace(/<think>[\s\S]*?<\/think>/gi, (m) => {
    thinkBlocks.push(m);
    return '';
  });
  const visible = visibleWithTokens.trim();
  if (!visible) return raw;

  let lines = visible.split(/\n/);
  if (!opts.sceneChangedThisTurn) {
    const quotes: string[] = [];
    const cutIdx = lines.findIndex(line => {
      if (!quotes.length && FAKE_SCENE_TRANSITION_LINE_RE.test(line.trim())) return true;
      for (const ch of line) trackQuote(quotes, ch);
      return false;
    });
    if (cutIdx >= 0) lines = lines.slice(0, cutIdx);
  }

  let bounded = lines.join('\n').trim();
  const mode = opts.narrationLength ?? 'standard';
  const maxChars = mode === 'concise' ? 380 : mode === 'literary' ? 760 : 520;
  const maxParas = mode === 'concise' ? 3 : mode === 'literary' ? 5 : 4;
  const paraSoftFloor = mode === 'concise' ? 300 : mode === 'literary' ? 600 : 420;
  const targetChars = mode === 'concise' ? 280 : mode === 'literary' ? 560 : 380;

  const paras = bounded.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (paras.length > 1 && (bounded.length > maxChars || (paras.length > maxParas && bounded.length > paraSoftFloor))) {
    const kept: string[] = [];
    const openQuotes: string[] = [];
    let acc = 0;
    for (const para of paras) {
      if (!openQuotes.length && kept.length > 0 && (kept.length >= maxParas || acc + para.length > targetChars)) {
        break;
      }
      for (const ch of para) trackQuote(openQuotes, ch);
      kept.push(para);
      acc += para.length + 2;
    }
    if (kept.length > 0) {
      bounded = kept.join('\n\n');
    }
  }

  if (bounded.length > maxChars) bounded = trimLongBeat(bounded, targetChars, maxChars);
  if (!bounded) bounded = '（场景未变，请决定下一步行动。）';
  if (thinkBlocks.length === 0) return bounded;
  return `${thinkBlocks.join('\n')}\n\n${bounded}`.trim();
}

const CONTROL_GARBAGE_PATTERNS: RegExp[] = [
  /<tool_call>[\s\S]*?<\/tool_call>/gi,
  /<\/?tool_call>/gi,
  /<\|(?:im_end|im_start|endoftext|eot_id|end_of_text|begin_of_text|assistant|user|system)\|>/gi
];

const TERMINAL_PUNCTUATION_RE = /[。！？….”」"'!?\.\)\）\]]$/;

const REASONING_MODEL_RE =
  /(?:^|[:/_-])(?:deepseek-r1|deepseek-reasoner|qwq|o1|o3|o4|r1|thinking|reasoner|glm-z1)(?:[:/_-]|$)/i;

const EMBEDDING_MODEL_RE =
  /(?:^|[:/_-])(?:bge-|nomic-embed|mxbai-embed|all-minilm|snowflake-arctic-embed|text-embedding|embed|rerank)/i;

const VISION_MODEL_RE = /(?:^|[-_/0-9])vl(?:[:/_-]|$)|llava|bakllava|minicpm-v|moondream/i;

const CONTEXT_OVERFLOW_RE =
  /context.?length|maximum context|max(?:imum)?\s+tokens?|too many tokens|exceeds?\s+(?:the\s+)?(?:max|context|token)|prompt\s+is\s+too\s+long|input\s+is\s+too\s+long|num_ctx|context\s+window|reduce\s+the\s+length/i;

/**
 * Strictly detects local inference runtimes (Ollama / LM Studio / KoboldCpp)
 * by parsed URL hostname & port so cloud relays and random test ports are never misclassified.
 */
export function detectLocalRuntimeKind(baseUrl: string): LocalRuntimeKind | null {
  if (!baseUrl) return null;
  try {
    const u = new URL(baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (u.port === '11434' || host === 'ollama') return 'ollama';
    if (u.port === '1234' || host === 'lmstudio') return 'lmstudio';
    if (u.port === '5001' || host === 'koboldcpp') return 'koboldcpp';
    return null;
  } catch {
    return null;
  }
}

export function isOllamaBaseUrl(baseUrl: string): boolean {
  return detectLocalRuntimeKind(baseUrl) === 'ollama';
}

export function isReasoningModelId(modelId: string): boolean {
  return Boolean(modelId && REASONING_MODEL_RE.test(modelId.trim()));
}

export function isEmbeddingModelId(modelId: string): boolean {
  return Boolean(modelId && EMBEDDING_MODEL_RE.test(modelId.trim()));
}

export function isVisionModelId(modelId: string): boolean {
  return Boolean(modelId && VISION_MODEL_RE.test(modelId.trim()));
}

/**
 * Caps context assembly budget for local runtimes (Ollama :11434, LM Studio :1234, KoboldCpp :5001)
 * to a safe VRAM window (4096..8192) so history is evicted/summarized before silent truncation.
 */
export function resolveEffectiveContextWindow(
  provider: string,
  baseUrl: string,
  requestedTokens: number
): number {
  const safeRequested = Number.isFinite(requestedTokens) && requestedTokens > 0 ? Math.round(requestedTokens) : 32768;
  if (provider === 'openai-compat' && detectLocalRuntimeKind(baseUrl) !== null) {
    return Math.max(LOCAL_RUNTIME_MIN_CTX, Math.min(safeRequested, LOCAL_RUNTIME_SAFE_MAX_CTX));
  }
  return safeRequested;
}

/**
 * Computes safe output token floor for reasoning models (e.g. deepseek-r1:8b) so internal
 * `<think>` tokens do not starve structured JSON intent proposals or visible narration.
 */
export function resolveOutputTokenBudget(
  modelId: string,
  requestedTokens: number,
  purpose: 'intent' | 'narrate'
): number {
  const safeReq = Math.max(16, Math.round(requestedTokens || 1024));
  if (!isReasoningModelId(modelId)) {
    return purpose === 'intent' ? Math.min(256, safeReq) : safeReq;
  }
  if (purpose === 'intent') {
    return Math.max(1024, Math.min(2048, safeReq * 2));
  }
  return Math.max(safeReq, 2048);
}

/**
 * Strips leaked model control / tool-call markers while preserving valid `<think>` blocks and prose.
 */
export function sanitizeNarrationText(raw: string): { text: string; hadControlGarbage: boolean } {
  if (!raw) return { text: '', hadControlGarbage: false };
  let cleaned = raw;
  let hadControlGarbage = false;
  for (const re of CONTROL_GARBAGE_PATTERNS) {
    const next = cleaned.replace(re, '');
    if (next !== cleaned) {
      hadControlGarbage = true;
      cleaned = next;
    }
  }
  return { text: cleaned.trim(), hadControlGarbage };
}

export function isContextOverflowError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (!msg) return false;
  if (/\((?:400|413|422)\)|HTTP\s*(?:400|413|422)/i.test(msg) && CONTEXT_OVERFLOW_RE.test(msg)) {
    return true;
  }
  return CONTEXT_OVERFLOW_RE.test(msg);
}

function isSafetyFinishReason(reason?: string | null): boolean {
  if (!reason) return false;
  return /^(?:safety|prohibited_content|recitation|content_filter|refusal|blocklist|spii)$/i.test(reason.trim());
}

function isLengthFinishReason(reason?: string | null): boolean {
  if (!reason) return false;
  return /^(?:length|max_tokens)$/i.test(reason.trim());
}

/**
 * Evaluates whether a generated narration is usable or suffered silent truncation,
 * reasoning-budget exhaustion, safety blocking, or degenerate fragmentation.
 */
export function assessNarrationQuality(
  raw: string,
  meta: StreamFinishMeta & { maxTokens?: number } = {}
): NarrationAssessment {
  const { text: sanitized, hadControlGarbage } = sanitizeNarrationText(raw);
  const visibleText = stripReasoningTags(sanitized).trim();
  const hasThink = /<think>/i.test(sanitized);
  const maxTokens = meta.maxTokens ?? 1024;

  if (isSafetyFinishReason(meta.finishReason) && visibleText.length < 16) {
    return {
      kind: 'safety_blocked',
      sanitized,
      visibleText,
      hadControlGarbage,
      shouldRetry: false
    };
  }

  if (hasThink && visibleText.length === 0) {
    return {
      kind: 'reasoning_exhausted',
      sanitized,
      visibleText,
      hadControlGarbage,
      shouldRetry: true
    };
  }

  if (visibleText.length === 0) {
    return {
      kind: 'empty',
      sanitized,
      visibleText,
      hadControlGarbage,
      shouldRetry: true
    };
  }

  if (isLengthFinishReason(meta.finishReason) && maxTokens >= 64 && visibleText.length < 20) {
    return {
      kind: 'length_truncated_short',
      sanitized,
      visibleText,
      hadControlGarbage,
      shouldRetry: true
    };
  }

  if (
    meta.fromRealUpstream &&
    maxTokens >= 64 &&
    ((hadControlGarbage && visibleText.length < 24) ||
      (visibleText.length < 6 && !TERMINAL_PUNCTUATION_RE.test(visibleText)))
  ) {
    return {
      kind: 'degenerate_fragment',
      sanitized,
      visibleText,
      hadControlGarbage,
      shouldRetry: true
    };
  }

  return {
    kind: 'ok',
    sanitized,
    visibleText,
    hadControlGarbage,
    shouldRetry: false
  };
}

/**
 * Builds an honest, actionable notice for unrecoverable narration defects without
 * wiping out any valid text already streamed to the player.
 */
export function buildNarrationFailureNotice(
  kind: NarrationDefectKind | 'timeout' | 'network_error',
  partialContent: string
): string {
  const cleanPartial = sanitizeNarrationText(partialContent).text;
  const visiblePartial = stripReasoningTags(cleanPartial).trim();

  const suffix = (() => {
    switch (kind) {
      case 'safety_blocked':
        return '（提示：当前模型因内容安全策略拦截了本轮描写；本轮骰点与状态已安全保存，可点击「重写旁白」或换用更柔和表述/其他模型重试。）';
      case 'reasoning_exhausted':
        return '（提示：推理模型把输出额度用在了思考过程里，未能写出正文；可在「模型设置」中调高最大输出长度后点击「重写旁白」重试。）';
      case 'length_truncated_short':
      case 'degenerate_fragment':
        return '（提示：模型输出因上下文窗口或采样参数限制提前截断；本轮骰点已保存，建议在「模型设置」检查上下文上限与频率惩罚（推荐 0~0.2）后点击「重写旁白」重试。）';
      case 'timeout':
        return visiblePartial
          ? '（提示：AI 响应超时，以上为超时前已生成内容；本轮骰点与状态已安全保存，点击「重写旁白」可重新生成，无需再次投骰。）'
          : '（AI 响应超时，本轮骰点与状态已安全保存。请点击「重写旁白」重试，无需再次投骰。）';
      case 'network_error':
        return visiblePartial
          ? '（提示：旁白流式连接中断，以上为中断前已生成内容；本轮骰点与状态已安全保存，点击「重写旁白」可重新生成，无需再次投骰。）'
          : '（本轮裁决已保存，旁白连接中断。请点击「重写旁白」重试，无需再次投骰。）';
      case 'empty':
      default:
        return '（叙事引擎未返回有效正文，本轮骰点与状态已安全保存，可点击「重写旁白」重试。）';
    }
  })();

  if (!visiblePartial) {
    return cleanPartial && kind === 'reasoning_exhausted'
      ? `${cleanPartial}\n\n${suffix}`
      : suffix;
  }
  return `${cleanPartial}\n\n${suffix}`;
}

/**
 * Computes safe, credential-free configuration advisories for `/api/settings/test`.
 */
export function collectSafeModelAdvisories(cfg: {
  provider: string;
  baseUrl?: string;
  model?: string;
  contextWindowTokens?: number;
  maxOutputTokens?: number;
  frequencyPenalty?: number;
}): string[] {
  const notes: string[] = [];
  if (cfg.provider === 'mock') return notes;
  const model = (cfg.model ?? '').trim();
  const runtime = cfg.provider === 'openai-compat' ? detectLocalRuntimeKind(cfg.baseUrl ?? '') : null;

  if (isEmbeddingModelId(model)) {
    notes.push('警告：当前所选模型疑似向量/重排模型，无法生成跑团剧情，请改选对话模型。');
  } else if (isVisionModelId(model)) {
    notes.push('提示：当前为视觉多模态模型，文字跑团表现较弱，推荐换用纯文本模型（如 qwen2.5:7b 或 deepseek-r1:8b）。');
  }
  if (isReasoningModelId(model) && (cfg.maxOutputTokens ?? 1024) < 1536) {
    notes.push('提示：已识别推理模型，运行时会自动放大输出额度以避免思考过程挤占正文。');
  }
  if ((cfg.frequencyPenalty ?? 0) > 0.5) {
    notes.push('提示：当前频率惩罚偏高（建议 0~0.2），过高容易造成中文语病或提前截断。');
  }
  if (runtime === 'ollama') {
    const eff = resolveEffectiveContextWindow(cfg.provider, cfg.baseUrl ?? '', cfg.contextWindowTokens ?? 8192);
    notes.push(`已启用 Ollama 原生扩窗与防截断保护（有效窗口 ${eff} tokens）。`);
  } else if (runtime === 'lmstudio' || runtime === 'koboldcpp') {
    const eff = resolveEffectiveContextWindow(cfg.provider, cfg.baseUrl ?? '', cfg.contextWindowTokens ?? 8192);
    notes.push(`已启用本机模型上下文防爆窗保护（有效窗口 ${eff} tokens）。`);
  }
  return notes;
}
