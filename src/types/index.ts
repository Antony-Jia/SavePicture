export type SiteType = 'github' | 'twitter' | 'generic';

export interface LanguageBarItem {
  name: string;
  color: string;
  percentage: number; // 0 - 100
}

export interface GitHubExtra {
  owner: string;
  repo: string;
  stars?: string;
  forks?: string;
  issues?: string;
  contributors?: string;
  languages?: LanguageBarItem[];
}

export interface TwitterExtra {
  authorName: string;
  authorHandle: string;
  timestamp?: string;
  likes?: string;
  retweets?: string;
}

export interface GitHubRepoMetadataResult {
  stars?: number;
  forks?: number;
  issues?: number;
  contributors?: number;
  languages?: LanguageBarItem[];
}

export interface ExtractedPageData {
  siteType: SiteType;
  url: string;
  domain: string;
  title: string;
  description: string;
  imageUrl?: string;
  imageBase64?: string;
  avatarUrl?: string;
  avatarBase64?: string;
  mediaUrl?: string;
  mediaBase64?: string;
  faviconUrl?: string;
  faviconBase64?: string;
  github?: GitHubExtra;
  twitter?: TwitterExtra;
  bodyText?: string;
}

export type TemplateId = 'github-classic' | 'social-showcase' | 'minimal';
export type AspectRatio = 'auto' | '1.91:1' | '16:9' | '4:3';

export interface CardStyleConfig {
  template: TemplateId;
  theme: 'light' | 'dark';
  backgroundType: 'gradient' | 'solid' | 'transparent';
  backgroundValue: string;
  padding: number;
  borderRadius: number;
  aspectRatio: AspectRatio;
  showMetrics: boolean;
  showUrlCapsule: boolean;
  showQrCode: boolean;
  exportScale: 2 | 3;
}

export type LlmProviderId =
  | 'opencode'
  | 'opencode-go'
  | 'openrouter'
  | 'deepseek'
  | 'openai-compatible';

export type SummaryLanguage = 'auto' | 'zh-CN' | 'en';
export type SummaryStyle = 'concise' | 'bullets' | 'detailed' | 'full';

export interface LlmConfig {
  provider: LlmProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  language: SummaryLanguage;
  style: SummaryStyle;
  overwriteTitle: boolean;
}

export interface AiSummaryResult {
  title?: string;
  summary: string;
  highlights?: string[];
  tags?: string[];
}

export interface ProviderPreset {
  id: LlmProviderId;
  label: string;
  defaultBaseUrl: string;
  modelsEndpoint: (baseUrl: string) => string;
  requiresApiKey: boolean;
  defaultModelPlaceholder: string;
}

export interface ImageBase64Result {
  dataUrl: string;
  contentType: string;
}

export interface LlmTestResult {
  latencyMs: number;
  model: string;
}

export interface RuntimeSuccess<T> {
  ok: true;
  data: T;
}

export interface RuntimeFailure {
  ok: false;
  error: string;
}

export type RuntimeResponse<T> = RuntimeSuccess<T> | RuntimeFailure;
