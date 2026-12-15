import { describe, expect, it } from 'vitest';
import {
  classifyLlmConnectionError,
  formatUserFacingLlmError,
  sanitizeApiKey,
  sanitizeBaseUrl,
  sanitizeLlmSettingsInput,
  sanitizeModelName
} from '../src/index.js';

describe('Dirty-environment input sanitization & actionable LLM error guidance', () => {
  it('trims whitespace, newlines, quotes, and single or repeated Bearer prefixes from API keys', () => {
    expect(sanitizeApiKey('  "Bearer sk-dirty-key-123" \r\n')).toBe('sk-dirty-key-123');
    expect(sanitizeApiKey("  bearer Bearer 'sk-nested-456' \n")).toBe("'sk-nested-456'");
    expect(sanitizeApiKey('Bearer Bearer sk-double-789\r\n')).toBe('sk-double-789');
    expect(sanitizeApiKey('   \n\t  ')).toBe('');
  });

  it('normalizes dirty Base URLs, model names, and full LlmSettings payloads including presets', () => {
    expect(sanitizeBaseUrl('  https://api.deepseek.com/v1\r\n  ')).toBe('https://api.deepseek.com/v1');
    expect(sanitizeModelName('  deepseek-chat \n ')).toBe('deepseek-chat');

    const cleaned = sanitizeLlmSettingsInput({
      provider: 'openai-compat',
      baseUrl: '  https://api.siliconflow.cn/v1 \r\n',
      apiKey: '  Bearer sk-main-secret-999\n',
      model: ' Qwen/Qwen2.5-72B-Instruct \n',
      gmIntentBaseUrl: ' https://api.deepseek.com/v1\n',
      gmIntentApiKey: ' Bearer Bearer sk-judge-secret-111 ',
      gmIntentModel: ' deepseek-chat\r\n',
      savedPresets: [
        {
          id: 'p1',
          name: '  我的中转配置  ',
          provider: 'openai-compat',
          baseUrl: ' https://relay.example.com/v1\n',
          apiKey: '"Bearer sk-preset-secret-222"\r\n',
          model: ' gpt-4o-mini\n',
          gmIntentBaseUrl: ' https://judge.example.com/v1 ',
          gmIntentApiKey: ' Bearer sk-preset-judge-333\n',
          gmIntentModel: ' gpt-4.1-mini\n'
        }
      ]
    });

    expect(cleaned.baseUrl).toBe('https://api.siliconflow.cn/v1');
    expect(cleaned.apiKey).toBe('sk-main-secret-999');
    expect(cleaned.model).toBe('Qwen/Qwen2.5-72B-Instruct');
    expect(cleaned.gmIntentBaseUrl).toBe('https://api.deepseek.com/v1');
    expect(cleaned.gmIntentApiKey).toBe('sk-judge-secret-111');
    expect(cleaned.gmIntentModel).toBe('deepseek-chat');
    expect(cleaned.savedPresets?.[0]?.name).toBe('我的中转配置');
    expect(cleaned.savedPresets?.[0]?.baseUrl).toBe('https://relay.example.com/v1');
    expect(cleaned.savedPresets?.[0]?.apiKey).toBe('sk-preset-secret-222');
    expect(cleaned.savedPresets?.[0]?.model).toBe('gpt-4o-mini');
    expect(cleaned.savedPresets?.[0]?.gmIntentApiKey).toBe('sk-preset-judge-333');
  });

  it('maps 401/403, 402/429, timeout, offline, Ollama offline/CORS, HTML, and empty/truncated stream errors into concise Chinese guidance without leaking keys', () => {
    const secret = 'sk-super-secret-do-not-echo-987654321';
    const cases = [
      {
        name: '401 auth failure',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://api.deepseek.com/v1',
          rawError: `HTTP 401 Unauthorized for Bearer ${secret}`
        },
        expectedCategory: 'auth',
        expectedText: '401 / 403'
      },
      {
        name: '403 forbidden',
        input: {
          provider: 'anthropic',
          baseUrl: 'https://api.anthropic.com',
          statusCode: 403,
          rawError: `Permission denied (${secret})`
        },
        expectedCategory: 'auth',
        expectedText: '身份校验失败'
      },
      {
        name: '402 insufficient balance',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://api.deepseek.com/v1',
          statusCode: 402,
          rawError: `Insufficient Balance (${secret})`
        },
        expectedCategory: 'quota',
        expectedText: '402 / 429'
      },
      {
        name: '429 rate limit',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://openrouter.ai/api/v1',
          rawError: `HTTP 429 rate limit reached (${secret})`
        },
        expectedCategory: 'quota',
        expectedText: '限流'
      },
      {
        name: '408 timeout',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://api.deepseek.com/v1',
          statusCode: 408,
          rawError: `Request timeout after 30000ms (${secret})`
        },
        expectedCategory: 'timeout',
        expectedText: '连接超时'
      },
      {
        name: 'browser offline',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://api.siliconflow.cn/v1',
          rawError: `net::ERR_INTERNET_DISCONNECTED offline (${secret})`
        },
        expectedCategory: 'network',
        expectedText: '当前网络已断开'
      },
      {
        name: 'Ollama offline',
        input: {
          provider: 'openai-compat',
          baseUrl: 'http://127.0.0.1:11434/v1',
          rawError: `connect ECONNREFUSED 127.0.0.1:11434 (${secret})`
        },
        expectedCategory: 'ollama_offline',
        expectedText: 'ollama serve'
      },
      {
        name: 'Ollama CORS error',
        input: {
          provider: 'openai-compat',
          baseUrl: 'http://127.0.0.1:11434/v1',
          rawError: `Access-Control-Allow-Origin CORS origin blocked (${secret})`
        },
        expectedCategory: 'ollama_offline',
        expectedText: '跨域'
      },
      {
        name: 'LM Studio CORS error',
        input: {
          provider: 'openai-compat',
          baseUrl: 'http://127.0.0.1:1234/v1',
          rawError: `CORS policy rejected (${secret})`
        },
        expectedCategory: 'ollama_offline',
        expectedText: 'LM Studio'
      },
      {
        name: 'HTML instead of JSON',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://api.deepseek.com',
          rawError: `<!doctype html><html>login</html> (${secret})`
        },
        expectedCategory: 'format_or_url',
        expectedText: 'Base URL'
      },
      {
        name: 'empty or interrupted stream',
        input: {
          provider: 'openai-compat',
          baseUrl: 'https://api.deepseek.com/v1',
          rawError: `Upstream 空流 unexpected end (${secret})`
        },
        expectedCategory: 'format_or_url',
        expectedText: '安全重试'
      }
    ] as const;

    for (const tc of cases) {
      const guidance = classifyLlmConnectionError(tc.input);
      expect(guidance.category, tc.name).toBe(tc.expectedCategory);
      expect(guidance.actions.length, tc.name).toBeGreaterThan(0);

      const formatted = formatUserFacingLlmError(tc.input);
      expect(formatted, tc.name).toContain('排查建议：');
      expect(formatted, tc.name).toContain(tc.expectedText);
      expect(formatted, tc.name).not.toContain(secret);
      expect(JSON.stringify(guidance), tc.name).not.toContain(secret);
    }
  });
});
