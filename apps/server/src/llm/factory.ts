import type { LlmProviderKind, LlmSettings } from '@tavern/core';
import type { LlmAdapter } from './adapter.js';
import { AnthropicAdapter } from './anthropic.js';
import { GeminiAdapter } from './gemini.js';
import { MockLlmAdapter } from './mock.js';
import { OpenAiCompatAdapter } from './openai-compat.js';

export function buildAdapter(
  provider: LlmProviderKind,
  baseUrl: string,
  apiKey: string,
  model: string
): LlmAdapter {
  switch (provider) {
    case 'openai-compat':
      return new OpenAiCompatAdapter(baseUrl, apiKey, model);
    case 'anthropic':
      return new AnthropicAdapter(baseUrl, apiKey, model);
    case 'gemini':
      return new GeminiAdapter(baseUrl, apiKey, model);
    case 'mock':
    default:
      return new MockLlmAdapter();
  }
}

export function resolveAdapters(settings: LlmSettings): {
  narrator: LlmAdapter;
  gmIntent: LlmAdapter;
} {
  const narrator = buildAdapter(settings.provider, settings.baseUrl, settings.apiKey, settings.model);
  const gmProvider = settings.gmIntentProvider ?? settings.provider;
  const gmUrl = settings.gmIntentBaseUrl?.trim() || (gmProvider === settings.provider ? settings.baseUrl : '');
  const sharedEndpoint = gmProvider === settings.provider && gmUrl.replace(/\/+$/, '') === settings.baseUrl.replace(/\/+$/, '');
  const gmIntent = buildAdapter(
    gmProvider,
    gmUrl,
    settings.gmIntentApiKey || (sharedEndpoint ? settings.apiKey : ''),
    settings.gmIntentModel || settings.model
  );
  return { narrator, gmIntent };
}
