import type { CardStyleConfig, LlmConfig } from '../../types';
import { DEFAULT_LLM_CONFIG } from '../../shared/llmPresets';

const STYLE_KEY = 'snapcard-style-config';
const LLM_KEY = 'snapcard-llm-config';

export const DEFAULT_STYLE_CONFIG: CardStyleConfig = {
  template: 'github-classic',
  theme: 'light',
  backgroundType: 'gradient',
  backgroundValue: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  padding: 32,
  borderRadius: 20,
  aspectRatio: 'auto',
  showMetrics: true,
  showUrlCapsule: true,
  showQrCode: false,
  exportScale: 2,
};

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

async function storageGet(key: string): Promise<unknown> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return result[key];
  }
  const raw = window.localStorage.getItem(key);
  return raw ? JSON.parse(raw) as unknown : undefined;
}

async function storageSet(key: string, value: unknown): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
}

export async function loadStyleConfig(): Promise<CardStyleConfig> {
  const stored = await storageGet(STYLE_KEY);
  return {
    ...DEFAULT_STYLE_CONFIG,
    ...(stored && typeof stored === 'object' ? stored as Partial<CardStyleConfig> : {}),
  };
}

export async function saveStyleConfig(config: CardStyleConfig): Promise<void> {
  await storageSet(STYLE_KEY, config);
}

export async function loadLlmConfig(): Promise<LlmConfig> {
  const stored = await storageGet(LLM_KEY);
  const config = {
    ...DEFAULT_LLM_CONFIG,
    ...(stored && typeof stored === 'object' ? stored as Partial<LlmConfig> : {}),
  };
  if (config.provider === 'deepseek' && (config.model === 'deepseek-chat' || config.model === 'deepseek-reasoner')) {
    config.model = 'deepseek-flash';
  }
  return config;
}

export async function saveLlmConfig(config: LlmConfig): Promise<void> {
  await storageSet(LLM_KEY, config);
}
