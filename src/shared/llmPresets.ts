import type { LlmProviderId, ProviderPreset } from '../types';

const trimSlash = (url: string) => url.replace(/\/+$/, '');

export const LLM_PROVIDER_PRESETS: Record<LlmProviderId, ProviderPreset> = {
  opencode: {
    id: 'opencode',
    label: 'OpenCode (Console)',
    defaultBaseUrl: 'https://opencode.ai/inference/openai/v1',
    modelsEndpoint: () => 'https://opencode.ai/inference/v1/models',
    requiresApiKey: true,
    defaultModelPlaceholder: '例如：gpt-4o-mini',
  },
  'opencode-go': {
    id: 'opencode-go',
    label: 'OpenCode (Go)',
    defaultBaseUrl: 'https://opencode.ai/inference/go/openai/v1',
    modelsEndpoint: () => 'https://opencode.ai/inference/v1/models',
    requiresApiKey: true,
    defaultModelPlaceholder: '例如：gpt-4o-mini',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    modelsEndpoint: (baseUrl) => `${trimSlash(baseUrl)}/models`,
    requiresApiKey: true,
    defaultModelPlaceholder: '例如：openai/gpt-4o-mini',
  },
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    modelsEndpoint: (baseUrl) => `${trimSlash(baseUrl)}/models`,
    requiresApiKey: true,
    defaultModelPlaceholder: '例如：deepseek-flash',
  },
  'openai-compatible': {
    id: 'openai-compatible',
    label: 'OpenAI 兼容（自定义）',
    defaultBaseUrl: 'https://api.openai.com/v1',
    modelsEndpoint: (baseUrl) => `${trimSlash(baseUrl)}/models`,
    requiresApiKey: false,
    defaultModelPlaceholder: '例如：gpt-4o-mini 或 llama3.1',
  },
};

export const DEFAULT_LLM_CONFIG = {
  provider: 'openai-compatible' as const,
  baseUrl: LLM_PROVIDER_PRESETS['openai-compatible'].defaultBaseUrl,
  apiKey: '',
  model: '',
  language: 'auto' as const,
  style: 'concise' as const,
  overwriteTitle: false,
};

export function normalizeBaseUrl(baseUrl: string): string {
  return trimSlash(baseUrl.trim());
}
