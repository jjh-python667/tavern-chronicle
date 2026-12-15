import { describe, expect, it } from 'vitest';
import {
  classifyLlmConnectionError,
  formatDiagnosticsText,
  redactSensitiveText,
  sanitizeDiagnosticsPayload
} from '../src/index.js';

describe('Phase 5: Sanitized Diagnostics Redaction & 30s AI Setup Error Guidance', () => {
  it('drops unlabelled tunnel hosts, nested credentials, custom headers, URL parameters and multi-cookie logs', () => {
    const payload = {
      gmToken: { nested: 'PRIVATE' }, requestHeaders: { 'Internal-App': 'PRIVATE' },
      logs: ['PRIVATE.trycloudflare.com', 'socks5://me:PRIVATE@relay.local',
        'Cookie: sid=abc; second=PRIVATE', 'roomCode: PRIVATE', 'X-Relay-Auth: PRIVATE',
        'at worker (/v1?signature=PRIVATE&api-key=PRIVATE&join=PRIVATE)',
        'failure {"gmToken":"PRIVATE"}', 'apiKey=PRIVATE', 'Bearer abc'],
      hasApiKey: true, contextWindowTokens: 8192, maxOutputTokens: 256
    };
    for (const output of [JSON.stringify(sanitizeDiagnosticsPayload(payload)), formatDiagnosticsText(payload)]) {
      expect(output).not.toMatch(/PRIVATE|Bearer abc/);
      expect(output).toContain('8192');
    }
    const guidance = classifyLlmConnectionError({
      provider: 'openai-compat', baseUrl: 'https://api.siliconflow.cn/v1', rawError: 'HTTP 401: PRIVATE'
    });
    expect(guidance.providerLabel).toContain('硅基流动');
    expect(JSON.stringify(guidance)).not.toContain('PRIVATE');
  });

  it('strips API keys, Bearer/Cookie/custom headers, seat/GM tokens, proxy creds, emails, and full tunnel URLs across JSON and TXT exports', () => {
    const dirtyPayload = {
      exportedAt: '2026-12-14T11:00:00Z',
      llmConfig: {
        provider: 'openai-compat',
        baseUrl: 'https://proxyuser:secretPass99@relay.example.org/v1?key=AIzaSyTestSecretKey1234567890',
        apiKey: 'sk-proj-RealSecretKey1234567890',
        gmIntentApiKey: 'sk-ant-api03-JudgeSecret9876543210',
        hasApiKey: true,
        contextWindowTokens: 32000,
        maxOutputTokens: 1500,
        model: 'deepseek-chat'
      },
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.supersecret',
        Cookie: 'sid=cookie_secret_val_42',
        'x-api-key': 'sk-or-v1-OpenRouterSecret999999',
        'x-seat-token': 'seat_tok_private_777',
        'x-gm-token': 'gm_tok_private_888'
      },
      room: {
        roomCode: 'AB12CD',
        gmToken: 'gm_secret_value_abc',
        inviteUrl: 'https://quiet-raven-4821.trycloudflare.com/?join=AB12CD&token=seat_tok_private_777'
      },
      logs: [
        'Contact keeper.alice@example.com for help',
        'Upstream rejected Bearer sk-deepseek-inline1234567890 and ghp_GithubToken1234567890',
        'Tunnel failed at https://midnight-fox-9912.trycloudflare.com/ws?gmToken=gm_secret_inline'
      ]
    };

    const sanitizedJson = JSON.stringify(sanitizeDiagnosticsPayload(dirtyPayload));
    const sanitizedTxt = formatDiagnosticsText(dirtyPayload);

    const forbiddenSecrets = [
      'sk-proj-RealSecretKey1234567890',
      'sk-ant-api03-JudgeSecret9876543210',
      'AIzaSyTestSecretKey1234567890',
      'sk-or-v1-OpenRouterSecret999999',
      'sk-deepseek-inline1234567890',
      'ghp_GithubToken1234567890',
      'eyJhbGciOiJIUzI1NiJ9.supersecret',
      'cookie_secret_val_42',
      'seat_tok_private_777',
      'gm_tok_private_888',
      'gm_secret_value_abc',
      'gm_secret_inline',
      'proxyuser:secretPass99',
      'keeper.alice@example.com',
      'quiet-raven-4821.trycloudflare.com',
      'midnight-fox-9912.trycloudflare.com',
      'AB12CD'
    ];

    for (const secret of forbiddenSecrets) {
      expect(sanitizedJson, `JSON export leaked: ${secret}`).not.toContain(secret);
      expect(sanitizedTxt, `TXT export leaked: ${secret}`).not.toContain(secret);
    }

    // Safe operational metadata stays readable
    expect(sanitizedJson).toContain('deepseek-chat');
    expect(sanitizedJson).toContain('"hasApiKey":true');
    expect(sanitizedJson).toContain('"contextWindowTokens":32000');
    expect(sanitizedJson).toContain('"maxOutputTokens":1500');
    expect(sanitizedJson).toContain('application/json');
    expect(sanitizedJson).toContain('[REDACTED_TUNNEL].trycloudflare.com');
    expect(sanitizedTxt).toContain('脱敏诊断报告');
    expect(redactSensitiveText('Cookie: session=abc123; theme=dark')).not.toContain('abc123');
    // Misplaced string inside a boolean-like key is still redacted
    expect(JSON.stringify(sanitizeDiagnosticsPayload({ hasApiKey: 'sk-accidental-leak-12345' }))).not.toContain(
      'sk-accidental-leak-12345'
    );
  });

  it('classifies common LLM setup failures into clear Chinese actionable guidance without leaking keys', () => {
    const auth401 = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      statusCode: 401,
      rawError: 'HTTP 401: Invalid API key sk-leakedKey1234567890'
    });
    expect(auth401.category).toBe('auth');
    expect(auth401.providerLabel).toBe('DeepSeek');
    expect(auth401.actions.length).toBeGreaterThanOrEqual(2);
    expect(auth401.sanitizedDetail).not.toContain('sk-leakedKey1234567890');

    const quota429 = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'https://api.siliconflow.cn/v1',
      model: 'deepseek-ai/DeepSeek-V3',
      rawError: 'HTTP 429: rate limit exceeded'
    });
    expect(quota429.category).toBe('quota');
    expect(quota429.providerLabel).toContain('硅基流动');

    const ollamaDown = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'http://127.0.0.1:11434/v1',
      model: 'qwen2.5:7b',
      rawError: 'TypeError: fetch failed (ECONNREFUSED 127.0.0.1:11434)'
    });
    expect(ollamaDown.category).toBe('ollama_offline');
    expect(ollamaDown.actions.join('\n')).toContain('ollama serve');

    const notFound404 = classifyLlmConnectionError({
      provider: 'openai-compat',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'bad-model-name',
      rawError: 'HTTP 404: model_not_found'
    });
    expect(notFound404.category).toBe('not_found');
    expect(notFound404.actions.join('\n')).toContain('/v1');

    const timeout = classifyLlmConnectionError({
      provider: 'anthropic',
      baseUrl: 'https://api.anthropic.com',
      model: 'claude-sonnet-4-20250514',
      rawError: 'TimeoutError: The operation timed out'
    });
    expect(timeout.category).toBe('timeout');
    expect(timeout.providerLabel).toContain('Claude');

    const badHtml = classifyLlmConnectionError({
      provider: 'gemini',
      baseUrl: 'https://example.com',
      model: 'gemini-2.5-flash',
      rawError: 'Unexpected token < in JSON: <!doctype html>'
    });
    expect(badHtml.category).toBe('format_or_url');
  });
});

it('redacts tuple-style headers and does not mistake a query parameter for an LM Studio port', () => {
  expect.soft(JSON.stringify(sanitizeDiagnosticsPayload({
    headers: [['Authorization', 'Basic opaque'], ['X-Custom', 'private-value']]
  }))).not.toMatch(/opaque|private-value/);
  expect(classifyLlmConnectionError({
    provider: 'openai-compat', baseUrl: 'http://localhost:1234/v1', rawError: 'ECONNREFUSED'
  }).actions.join('')).toContain('LM Studio');
  expect(classifyLlmConnectionError({
    provider: 'openai-compat', baseUrl: 'https://api.moonshot.cn/v1?project=1234', rawError: '401'
  }).providerLabel).toContain('Kimi');
});
