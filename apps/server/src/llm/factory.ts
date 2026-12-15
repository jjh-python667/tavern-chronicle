import { sanitizeApiKey, sanitizeBaseUrl, sanitizeModelName, type LlmProviderKind, type LlmSettings } from '@tavern/core';
import type { LlmAdapter } from './adapter.js';
import { AnthropicAdapter } from './anthropic.js';
import { GeminiAdapter } from './gemini.js';
import { MockLlmAdapter } from './mock.js';
import { OpenAiCompatAdapter, resolveEffectiveContextWindow } from './openai-compat.js';

export function buildAdapter(
  provider: LlmProviderKind,
  baseUrl: string,
  apiKey: string,
  model: string,
  contextWindowTokens?: number
): LlmAdapter {
  const cleanUrl = sanitizeBaseUrl(baseUrl);
  const cleanKey = sanitizeApiKey(apiKey);
  const cleanModel = sanitizeModelName(model);
  switch (provider) {
    case 'openai-compat':
      return new OpenAiCompatAdapter(cleanUrl, cleanKey, cleanModel, { contextWindowTokens });
    case 'anthropic':
      return new AnthropicAdapter(cleanUrl, cleanKey, cleanModel);
    case 'gemini':
      return new GeminiAdapter(cleanUrl, cleanKey, cleanModel);
    case 'mock':
    default:
      return new MockLlmAdapter();
  }
}

export function resolveContextWindowForRole(
  settings: LlmSettings,
  role: 'narrator' | 'gmIntent' = 'narrator'
): number {
  if (role === 'gmIntent') {
    const gmProvider = settings.gmIntentProvider ?? settings.provider;
    const gmUrl = settings.gmIntentBaseUrl?.trim() || (gmProvider === settings.provider ? settings.baseUrl : '');
    return resolveEffectiveContextWindow(gmProvider, gmUrl, settings.contextWindowTokens);
  }
  return resolveEffectiveContextWindow(settings.provider, settings.baseUrl, settings.contextWindowTokens);
}

export function resolveAdapters(settings: LlmSettings): {
  narrator: LlmAdapter;
  gmIntent: LlmAdapter;
} {
  const narratorCtx = resolveContextWindowForRole(settings, 'narrator');
  const gmCtx = resolveContextWindowForRole(settings, 'gmIntent');
  const narrator = buildAdapter(settings.provider, settings.baseUrl, settings.apiKey, settings.model, narratorCtx);
  const gmProvider = settings.gmIntentProvider ?? settings.provider;
  const gmUrl = settings.gmIntentBaseUrl?.trim() || (gmProvider === settings.provider ? settings.baseUrl : '');
  const sharedEndpoint = gmProvider === settings.provider && gmUrl.replace(/\/+$/, '') === settings.baseUrl.replace(/\/+$/, '');
  const gmIntent = buildAdapter(
    gmProvider,
    gmUrl,
    settings.gmIntentApiKey || (sharedEndpoint ? settings.apiKey : ''),
    settings.gmIntentModel || settings.model,
    gmCtx
  );
  return { narrator, gmIntent };
}
