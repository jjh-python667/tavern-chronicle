import type { LlmSettings } from './types.js';

export interface LlmErrorGuidance {
  category: 'auth' | 'quota' | 'timeout' | 'ollama_offline' | 'not_found' | 'format_or_url' | 'network' | 'unknown';
  providerLabel: string;
  title: string;
  summary: string;
  actions: string[];
  sanitizedDetail: string;
}

const SENSITIVE_KEY_RE =
  /^(?:.*(?:^key$|^join$|customHeaders|api[-_]?key|token|secret|password|passwd|authorization|cookie|credential|proxy[-_]?auth|room[-_]?code|private[-_]?key).*)$/i;

const SAFE_BOOLEAN_INDICATOR_RE = /^(?:has|is)[A-Z][A-Za-z0-9_]*$/;
const SAFE_TOKEN_METRIC_RE =
  /(?:windowTokens|outputTokens|inputTokens|promptTokens|completionTokens|totalTokens|tokenBudget|tokenLimit|tokenCount)$/i;

function isSensitiveField(key: string | undefined, val: unknown): boolean {
  if (!key || !SENSITIVE_KEY_RE.test(key)) return false;
  if (typeof val === 'boolean' && SAFE_BOOLEAN_INDICATOR_RE.test(key)) return false;
  if (typeof val === 'number' && SAFE_TOKEN_METRIC_RE.test(key)) return false;
  return true;
}

const SAFE_HEADER_NAMES = new Set(['content-type', 'accept', 'user-agent', 'cache-control']);

/**
 * Redacts API keys, Bearer/header secrets, cookies, proxy credentials, emails,
 * seat/GM tokens, and full Cloudflare Quick Tunnel URLs from arbitrary text.
 */
export function redactSensitiveText(raw: string): string {
  if (!raw) return '';
  let text = String(raw);

  // Do not depend on a particular proxy scheme, query parameter spelling or key prefix.
  text = text.replace(/([a-z][\w+.-]*:\/\/)[^\s/"'<>]+@/gi, '$1[REDACTED_CRED]@');
  text = text.replace(/(?:[a-z0-9-]+\.)+trycloudflare\.com\b/gi, '[REDACTED_TUNNEL].trycloudflare.com');
  text = text.replace(/([?&#][^\s?&#="'<>]+=)[^&#\s"'<>]*/g, '$1[REDACTED]');
  text = text.replace(/\b(?:tok_[a-f0-9]{32}|gm_[a-f0-9]{24})\b/gi, '[REDACTED_TOKEN]');
  text = text.replace(/\bBearer\s+[\w.~+/=-]+/gi, 'Bearer [REDACTED]');
  text = text.replace(
    /((?:authorization|cookie|x-[\w-]+|api[ _-]?key|(?:seat|gm|access)[_-]?token|room[_-]?code|房间码|邀请码)["']?\s*[:=：]\s*)[^\r\n]+/gi,
    '$1[REDACTED]'
  );

  // 5. Well-known API key prefixes (OpenAI/DeepSeek/SiliconFlow/OpenRouter/Claude/Gemini/Groq/xAI/GitHub)
  text = text.replace(/\bsk-ant-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_API_KEY]');
  text = text.replace(/\bsk-or-v1-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_API_KEY]');
  text = text.replace(/\bsk-[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_API_KEY]');
  text = text.replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_API_KEY]');
  text = text.replace(/\bgsk_[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_API_KEY]');
  text = text.replace(/\bxai-[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_API_KEY]');
  text = text.replace(/\bgh[pousr]_[A-Za-z0-9]{12,}\b/g, '[REDACTED_TOKEN]');
  text = text.replace(/\bgithub_pat_[A-Za-z0-9_]{16,}\b/g, '[REDACTED_TOKEN]');

  // 6. Email addresses
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]');

  return text;
}

/**
 * Recursively sanitizes any diagnostics object/array so no secrets, keys, tokens,
 * custom headers, emails, proxy credentials, or tunnel URLs can leak into exported bundles.
 */
export function sanitizeDiagnosticsPayload<T>(input: T): T {
  const seen = new WeakSet<object>();

  const walk = (val: unknown, keyHint?: string): unknown => {
    if (val === null || val === undefined) return val;
    if (typeof val === 'string') {
      if (isSensitiveField(keyHint, val)) {
        return val.trim() ? '[REDACTED]' : '';
      }
      return redactSensitiveText(val);
    }
    if (typeof val === 'number' || typeof val === 'boolean') {
      if (isSensitiveField(keyHint, val)) return '[REDACTED]';
      return val;
    }
    if (Array.isArray(val)) {
      if (keyHint && /headers$/i.test(keyHint)) return '[REDACTED_HEADER]';
      if (seen.has(val)) return '[CIRCULAR]';
      seen.add(val);
      return val.map((item) => walk(item));
    }
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      if (seen.has(obj)) return '[CIRCULAR]';
      seen.add(obj);

      if (keyHint && /headers$/i.test(keyHint)) {
        const cleanHeaders: Record<string, string> = {};
        for (const [hk, hv] of Object.entries(obj)) {
          cleanHeaders[hk] = SAFE_HEADER_NAMES.has(hk.toLowerCase())
            ? redactSensitiveText(String(hv ?? ''))
            : '[REDACTED_HEADER]';
        }
        return cleanHeaders;
      }

      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (isSensitiveField(k, v)) {
          if (typeof v === 'string' && !v.trim()) {
            out[k] = '';
          } else if (v === null || v === undefined) {
            out[k] = null;
          } else {
            out[k] = '[REDACTED]';
          }
          continue;
        }
        out[k] = walk(v, k);
      }
      return out;
    }
    return redactSensitiveText(String(val));
  };

  return walk(input) as T;
}

/**
 * Formats a diagnostics object into a sanitized, readable plain-text report safe for bug reports.
 */
export function formatDiagnosticsText(rawPayload: Record<string, unknown>): string {
  const safe = sanitizeDiagnosticsPayload(rawPayload);
  const lines: string[] = [
    '============================================================',
    '  跑团编年史 · TRPG Chronicle 脱敏诊断报告 (Sanitized)',
    '============================================================',
    `生成时间: ${String(safe.exportedAt ?? new Date().toISOString())}`,
    '隐私声明: 已自动脱敏全部 API Key、令牌、Cookie、自定义请求头、代理凭据、邮箱与完整隧道域名。',
    ''
  ];

  const renderSection = (title: string, data: unknown) => {
    lines.push(`--- ${title} ---`);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
        const rendered =
          typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null
            ? String(v)
            : JSON.stringify(v);
        lines.push(`  ${k}: ${rendered}`);
      }
    } else {
      lines.push(`  ${JSON.stringify(data)}`);
    }
    lines.push('');
  };

  for (const [key, value] of Object.entries(safe)) {
    if (key === 'exportedAt') continue;
    renderSection(key, value);
  }

  return lines.join('\n');
}

/**
 * Trims surrounding whitespace/newlines/quotes and strips accidental `Bearer ` prefixes from API keys.
 */
export function sanitizeApiKey(raw: string): string {
  let clean = String(raw ?? '').replace(/[\r\n]+/g, ' ').trim();
  if ((clean.startsWith('"') && clean.endsWith('"')) || (clean.startsWith("'") && clean.endsWith("'"))) {
    clean = clean.slice(1, -1).trim();
  }
  while (/^bearer\s+/i.test(clean)) {
    clean = clean.replace(/^bearer\s+/i, '').trim();
  }
  return clean;
}

/**
 * Trims whitespace and newlines from API base URLs without mutating existing credentials/paths.
 */
export function sanitizeBaseUrl(raw: string): string {
  return String(raw ?? '').replace(/[\r\n]+/g, '').trim();
}

/**
 * Trims whitespace and newlines from model identifiers.
 */
export function sanitizeModelName(raw: string): string {
  return String(raw ?? '').replace(/[\r\n]+/g, '').trim();
}

/**
 * Normalizes LLM settings form or API payloads cleanly before schema validation or transport calls.
 */
export function sanitizeLlmSettingsInput<T extends Partial<LlmSettings>>(input: T): T {
  const next = { ...input };
  if (typeof next.apiKey === 'string') next.apiKey = sanitizeApiKey(next.apiKey);
  if (typeof next.baseUrl === 'string') next.baseUrl = sanitizeBaseUrl(next.baseUrl);
  if (typeof next.model === 'string') next.model = sanitizeModelName(next.model);
  if (typeof next.gmIntentApiKey === 'string') next.gmIntentApiKey = sanitizeApiKey(next.gmIntentApiKey);
  if (typeof next.gmIntentBaseUrl === 'string') next.gmIntentBaseUrl = sanitizeBaseUrl(next.gmIntentBaseUrl);
  if (typeof next.gmIntentModel === 'string') next.gmIntentModel = sanitizeModelName(next.gmIntentModel);
  if (Array.isArray(next.savedPresets)) {
    next.savedPresets = next.savedPresets.map((p) => ({
      ...p,
      name: String(p.name ?? '').trim(),
      baseUrl: sanitizeBaseUrl(p.baseUrl ?? ''),
      apiKey: sanitizeApiKey(p.apiKey ?? ''),
      model: sanitizeModelName(p.model ?? ''),
      ...(typeof p.gmIntentBaseUrl === 'string' ? { gmIntentBaseUrl: sanitizeBaseUrl(p.gmIntentBaseUrl) } : {}),
      ...(typeof p.gmIntentApiKey === 'string' ? { gmIntentApiKey: sanitizeApiKey(p.gmIntentApiKey) } : {}),
      ...(typeof p.gmIntentModel === 'string' ? { gmIntentModel: sanitizeModelName(p.gmIntentModel) } : {})
    }));
  }
  return next;
}

function detectProviderLabel(provider: string, baseUrl = ''): string {
  let u = '';
  try { u = new URL(baseUrl).host.toLowerCase(); } catch { /* use the provider fallback */ }
  if (provider === 'mock') return '离线演示引擎';
  if (u.endsWith(':11434') || u.includes('ollama')) return 'Ollama 本机模型';
  if (u.endsWith(':1234') || u.includes('lmstudio')) return 'LM Studio 本机模型';
  if (u.includes('127.0.0.1') || u.includes('localhost')) return '本机离线推理服务';
  if (u.includes('deepseek')) return 'DeepSeek';
  if (u.includes('siliconflow')) return '硅基流动 (SiliconFlow)';
  if (u.includes('dashscope')) return '阿里云百炼 / 通义千问';
  if (u.includes('bigmodel')) return '智谱 GLM';
  if (u.includes('moonshot')) return 'Kimi (Moonshot)';
  if (u.includes('openrouter')) return 'OpenRouter';
  if (provider === 'anthropic' || u.includes('anthropic')) return 'Anthropic Claude';
  if (provider === 'gemini' || u.includes('generativelanguage.googleapis')) return 'Google Gemini';
  return 'OpenAI 兼容接口 / 中转站';
}

/**
 * Converts cryptic upstream HTTP / network / format failures into readable, actionable Chinese hints
 * for the 30-second AI Setup Wizard across DeepSeek, SiliconFlow, OpenRouter, Claude, Gemini, and Ollama.
 */
export function classifyLlmConnectionError(input: {
  provider: string;
  baseUrl?: string;
  model?: string;
  statusCode?: number;
  rawError: string;
}): LlmErrorGuidance {
  const providerLabel = detectProviderLabel(input.provider, input.baseUrl);
  const lower = input.rawError.toLowerCase();

  let status = input.statusCode;
  if (!status) {
    const m = lower.match(/\b(?:http\s*|status\s*|\()?(400|401|402|403|404|408|429|500|502|503|504)\b/i);
    if (m) status = Number(m[1]);
  }

  // Upstreams sometimes echo arbitrary credentials in their response body.
  const sanitizedDetail = status ? 'HTTP ' + status : '';
  const isLocalHost = providerLabel.includes('本机');

  // 1. Local Ollama / LM Studio offline or local CORS rejection
  if (
    isLocalHost &&
    (lower.includes('econnrefused') ||
      lower.includes('fetch failed') ||
      lower.includes('failed to fetch') ||
      lower.includes('connect') ||
      lower.includes('cors') ||
      lower.includes('origin') ||
      lower.includes('服务未启动'))
  ) {
    const corsBlocked = lower.includes('cors') || lower.includes('origin');
    return {
      category: 'ollama_offline',
      providerLabel,
      title: corsBlocked ? '本机模型跨域或访问被拦截' : '本机模型服务未启动',
      summary: corsBlocked
        ? `浏览器访问 ${providerLabel} 时被本地跨域策略拦截，或服务地址不可达。`
        : `无法连接到 ${providerLabel}，本机推理服务可能未运行。`,
      actions: providerLabel.startsWith('LM Studio')
        ? [
            '打开 LM Studio，加载本机模型并启用 CORS 后启动本地服务。',
            '核对服务端口（默认 1234）和接口地址，再点击测试连接。'
          ]
        : [
            '先打开 Ollama（系统托盘出现羊驼图标）或在终端运行 ollama serve；若遇跨域请设置环境变量 OLLAMA_ORIGINS=* 后重启。',
            '确认已至少下载一个中文模型（例如执行：ollama pull qwen2.5:7b）。',
            '启动后点击向导中的「扫描本机模型」自动选择已拉取的模型。'
          ],
      sanitizedDetail
    };
  }

  // 2. Authentication / Permission (401 / 403)
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('unauthorized') ||
    lower.includes('invalid_api_key') ||
    lower.includes('authentication') ||
    lower.includes('api key not valid') ||
    lower.includes('permission denied')
  ) {
    const actions = [
      `核对 ${providerLabel} API Key 是否复制完整、首尾无多余空格或换行。`,
      '确认该密钥尚未被吊销，且所属账号已开通对应 API 调用权限。'
    ];
    if (input.provider === 'anthropic' || input.provider === 'gemini' || providerLabel === 'OpenRouter') {
      actions.push('若直连海外官方接口报 403，请确认网络区域支持或改用国内可直连的 DeepSeek / 硅基流动。');
    } else {
      actions.push('若使用中转站，请确认中转站密钥与所选协议（OpenAI 兼容 / Claude / Gemini）一致。');
    }
    return {
      category: 'auth',
      providerLabel,
      title: '身份校验失败（401 / 403）',
      summary: `${providerLabel} 拒绝了当前 API Key 或访问权限。`,
      actions,
      sanitizedDetail
    };
  }

  // 3. Quota / Rate limit / Balance (402 / 429)
  if (
    status === 429 ||
    status === 402 ||
    lower.includes('rate limit') ||
    lower.includes('quota') ||
    lower.includes('insufficient_quota') ||
    lower.includes('insufficient balance') ||
    lower.includes('余额不足') ||
    lower.includes('resource_exhausted')
  ) {
    return {
      category: 'quota',
      providerLabel,
      title: '余额不足或触发限流（402 / 429）',
      summary: `${providerLabel} 当前账号额度已用尽，或短时间请求频率达到上限。`,
      actions: [
        `登录 ${providerLabel} 控制台检查可用余额或免费额度是否已耗尽。`,
        '若是免费通道限流（如 OpenRouter `:free` 模型），请等待 10–30 秒重试，或切换至 DeepSeek / 硅基流动。'
      ],
      sanitizedDetail
    };
  }

  // 4. 404 / Model not found / missing /v1
  if (
    status === 404 ||
    lower.includes('model_not_found') ||
    lower.includes('not found') ||
    lower.includes('does not exist')
  ) {
    return {
      category: 'not_found',
      providerLabel,
      title: '接口路径或模型名称不存在（404）',
      summary: `${providerLabel} 未找到当前模型或接口路径不匹配。`,
      actions: [
        input.provider === 'anthropic' ? 'Claude 官方根地址使用 https://api.anthropic.com，勿重复追加 /v1/messages。'
          : input.provider === 'gemini' ? 'Gemini 官方地址应包含 /v1beta，检查模型是否支持生成内容。'
          : '确认 OpenAI 兼容接口的 Base URL 以 `/v1` 结尾（如 `https://api.deepseek.com/v1`）。',
        '点击输入框旁的「拉取模型列表」直接点选，避免手输大小写或前缀拼写误差。',
        isLocalHost ? '若是 Ollama 本机模型，请先运行 `ollama list` 核对本地模型全名。' : '确认中转站确实上架了所选模型 ID。'
      ],
      sanitizedDetail
    };
  }

  // 5. Timeout / Abort
  if (
    status === 408 ||
    status === 504 ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('etimedout') ||
    lower.includes('超时')
  ) {
    return {
      category: 'timeout',
      providerLabel,
      title: '连接超时',
      summary: isLocalHost
        ? `${providerLabel} 正在加载模型或推理耗时较长，暂未在时限内响应。`
        : `连接 ${providerLabel} 长时间无响应。`,
      actions: isLocalHost
        ? [
            '本机 7B/8B 模型首次加载到显存通常需要 15~35 秒，请稍等片刻后重新点击「测试连通性」。',
            '若持续超时，请检查显存占用或改用更轻量的量化模型（如 qwen2.5:7b）。'
          ]
        : [
            '检查当前网络是否稳定；海外接口（Claude / Gemini / OpenRouter）需确认代理可用。',
            '国内直连推荐优先切换为 DeepSeek 或硅基流动，首字响应更稳更快。'
          ],
      sanitizedDetail
    };
  }

  // 6a. Empty stream / unexpected mid-stream truncation
  if (
    lower.includes('空流') ||
    lower.includes('empty stream') ||
    lower.includes('empty response') ||
    lower.includes('意外中断') ||
    lower.includes('unexpected end') ||
    lower.includes('stream interrupted')
  ) {
    return {
      category: 'format_or_url',
      providerLabel,
      title: '模型返回为空或流式中断',
      summary: `${providerLabel} 未返回有效文本，或响应在传输途中意外断开。`,
      actions: [
        '点击「安全重试」重新生成本轮旁白（已落地的骰点与状态不会重复扣除）。',
        '若频繁中断，请在模型设置中核对模型名并适当调高稳定度或切换备用模型。'
      ],
      sanitizedDetail
    };
  }

  // 6b. Incompatible response / HTML / CORS / Invalid URL
  if (
    lower.includes('<!doctype') ||
    lower.includes('<html') ||
    lower.includes('unexpected token') ||
    lower.includes('invalid url') ||
    lower.includes('cors') ||
    lower.includes('格式无效') ||
    lower.includes('json')
  ) {
    return {
      category: 'format_or_url',
      providerLabel,
      title: '接口地址或协议格式不兼容',
      summary: `${providerLabel} 返回了非预期格式（常见于填成网页地址或协议选择不一致）。`,
      actions: [
        '检查 Base URL 是否误填成了官网首页，应填写 API 根地址（例：`https://api.deepseek.com/v1`）。',
        '核对顶部协议类型：DeepSeek / 硅基流动 / OpenRouter / Ollama 请选 `OpenAI 兼容`；官方 Claude 选 `Anthropic`；官方 Gemini 选 `Gemini`。'
      ],
      sanitizedDetail
    };
  }

  // 7. General network / offline / DNS / 5xx
  if (
    (status && status >= 500) ||
    lower.includes('offline') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('networkerror') ||
    lower.includes('enotfound') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('network')
  ) {
    const isOffline = lower.includes('offline') || lower.includes('err_internet_disconnected');
    return {
      category: 'network',
      providerLabel,
      title: isOffline ? '当前网络已断开' : '网络无法访问或上游服务波动',
      summary: isOffline
        ? `当前设备处于离线状态，暂时无法访问 ${providerLabel}。`
        : `暂时无法连通 ${providerLabel}，可能是 DNS/代理异常或服务商短时维护。`,
      actions: [
        isOffline
          ? '请先检查 Wi-Fi 或移动网络，恢复连接后点击「安全重试」。'
          : '检查 Base URL 域名拼写是否准确，并确认本机网络/代理设置正常。',
        '也可以先切回「离线演示引擎」继续本地跑团，已填写的文本草稿不会丢失。'
      ],
      sanitizedDetail
    };
  }

  return {
    category: 'unknown',
    providerLabel,
    title: '连接测试未通过',
    summary: `${providerLabel} 返回了异常响应，请核对地址、密钥与模型名称。`,
    actions: [
      '确认协议类型、Base URL（含 `/v1`）与模型名称均填写正确。',
      '如仍无法解决，可在设置或帮助页导出「脱敏诊断包」用于排查。'
    ],
    sanitizedDetail
  };
}

/**
 * Formats an upstream LLM / transport failure into a short Chinese reason plus one concrete action.
 */
export function formatUserFacingLlmError(input: Parameters<typeof classifyLlmConnectionError>[0]): string {
  const g = classifyLlmConnectionError(input);
  const firstAction = g.actions[0] ?? '请检查网络与模型设置后重试。';
  return `${g.title}：${g.summary} 排查建议：${firstAction}`;
}
