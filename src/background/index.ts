import type {
  AiSummaryResult,
  GitHubRepoMetadataResult,
  ExtractedPageData,
  ImageBase64Result,
  LlmConfig,
  LlmTestResult,
} from '../types';
import { fetchModels, summarizePage, testConnection, translatePageToChinese } from './llmClient';

interface FetchImageMessage {
  type: 'FETCH_IMAGE_BASE64';
  url: string;
}

interface GitHubMetadataMessage {
  type: 'GITHUB_REPO_METADATA';
  owner: string;
  repo: string;
}

interface LlmModelsMessage {
  type: 'LLM_MODELS';
  config: LlmConfig;
}

interface LlmTestMessage {
  type: 'LLM_TEST';
  config: LlmConfig;
}

interface LlmSummarizeMessage {
  type: 'LLM_SUMMARIZE';
  config: LlmConfig;
  page: ExtractedPageData;
}

interface LlmTranslateMessage {
  type: 'LLM_TRANSLATE_ZH';
  config: LlmConfig;
  page: ExtractedPageData;
}

interface LlmCancelMessage {
  type: 'LLM_CANCEL';
}

type RuntimeMessage =
  | FetchImageMessage
  | GitHubMetadataMessage
  | LlmModelsMessage
  | LlmTestMessage
  | LlmSummarizeMessage
  | LlmTranslateMessage
  | LlmCancelMessage;

const activeSummaryControllers = new Map<string, AbortController>();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const base64 = bytesToBase64(new Uint8Array(buffer));
  const contentType = blob.type || 'image/png';
  return `data:${contentType};base64,${base64}`;
}

async function fetchImageBase64(url: string): Promise<ImageBase64Result> {
  if (!/^https?:\/\//i.test(url)) throw new Error('仅支持 HTTP/HTTPS 图片地址');
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'omit',
    cache: 'force-cache',
  });
  if (!response.ok) throw new Error(`图片拉取失败（${response.status}）`);
  const blob = await response.blob();
  const contentType = blob.type || response.headers.get('content-type') || 'image/png';
  if (!contentType.startsWith('image/')) throw new Error('目标地址不是图片资源');
  return {
    dataUrl: await blobToDataUrl(blob),
    contentType,
  };
}

const LANGUAGE_COLORS: Record<string, string> = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572A5',
  Java: '#b07219',
  Go: '#00ADD8',
  Rust: '#dea584',
  C: '#555555',
  'C++': '#f34b7d',
  'C#': '#178600',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Swift: '#F05138',
  Kotlin: '#A97BFF',
  Dart: '#00B4AB',
  HTML: '#e34c26',
  CSS: '#563d7c',
  SCSS: '#c6538c',
  Shell: '#89e051',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  Lua: '#000080',
  R: '#198CE7',
  Scala: '#c22d40',
  Haskell: '#5e5086',
  Elixir: '#6e4a7e',
  Erlang: '#B83998',
  Julia: '#a270ba',
  'Objective-C': '#438eff',
  Dockerfile: '#384d54',
  Makefile: '#427819',
};

const FALLBACK_LANGUAGE_COLORS = ['#8250df', '#0969da', '#1a7f37', '#bf8700', '#cf222e', '#d4a72c', '#57606a'];

function fallbackLanguageColor(name: string, index: number): string {
  if (LANGUAGE_COLORS[name]) return LANGUAGE_COLORS[name];
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return FALLBACK_LANGUAGE_COLORS[(hash + index) % FALLBACK_LANGUAGE_COLORS.length];
}

async function fetchJsonOrThrow<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
    credentials: 'omit',
    cache: 'default',
  });
  if (!response.ok) throw new Error(`GitHub API 请求失败（${response.status}）`);
  return response.json() as Promise<T>;
}

async function fetchContributorCount(owner: string, repo: string): Promise<number | undefined> {
  try {
    const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contributors?per_page=1&anon=true`, {
      headers: { Accept: 'application/vnd.github+json' },
      credentials: 'omit',
    });
    if (!response.ok) return undefined;
    const link = response.headers.get('link') || '';
    const match = link.match(/[?&]page=(\d+)>;\s*rel="last"/);
    if (match) return Number.parseInt(match[1], 10);
    const contributors = await response.json() as unknown[];
    return Array.isArray(contributors) ? contributors.length : undefined;
  } catch {
    return undefined;
  }
}

async function fetchGitHubRepoMetadata(owner: string, repo: string): Promise<GitHubRepoMetadataResult> {
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const base = `https://api.github.com/repos/${encodedOwner}/${encodedRepo}`;
  const [repoResult, languagesResult, contributors] = await Promise.all([
    fetchJsonOrThrow<Record<string, unknown>>(base).catch(() => undefined),
    fetchJsonOrThrow<Record<string, number>>(`${base}/languages`).catch(() => undefined),
    fetchContributorCount(owner, repo),
  ]);

  const languageEntries = Object.entries(languagesResult || {})
    .filter(([, bytes]) => typeof bytes === 'number' && bytes > 0)
    .sort((a, b) => b[1] - a[1]);
  const totalBytes = languageEntries.reduce((sum, [, bytes]) => sum + bytes, 0);
  const languages = totalBytes > 0
    ? languageEntries.slice(0, 10).map(([name, bytes], index) => ({
      name,
      color: fallbackLanguageColor(name, index),
      percentage: (bytes / totalBytes) * 100,
    }))
    : undefined;

  return {
    stars: typeof repoResult?.stargazers_count === 'number' ? repoResult.stargazers_count : undefined,
    forks: typeof repoResult?.forks_count === 'number' ? repoResult.forks_count : undefined,
    issues: typeof repoResult?.open_issues_count === 'number' ? repoResult.open_issues_count : undefined,
    contributors,
    languages,
  };
}

async function getOpenCodeSessionId(): Promise<string> {
  const key = 'snapcard-opencode-session-id';
  const stored = await chrome.storage.local.get(key);
  const existing = stored[key];
  if (typeof existing === 'string' && existing) return existing;
  const created = crypto.randomUUID();
  await chrome.storage.local.set({ [key]: created });
  return created;
}

function assertNever(value: never): never {
  throw new Error(`未知消息类型：${JSON.stringify(value)}`);
}

async function routeMessage(message: RuntimeMessage): Promise<unknown> {
  switch (message.type) {
    case 'FETCH_IMAGE_BASE64':
      return fetchImageBase64(message.url);
    case 'GITHUB_REPO_METADATA':
      return fetchGitHubRepoMetadata(message.owner, message.repo);
    case 'LLM_MODELS':
      return fetchModels(message.config, await getOpenCodeSessionId());
    case 'LLM_TEST':
      return testConnection(message.config, await getOpenCodeSessionId());
    case 'LLM_SUMMARIZE': {
      const controller = new AbortController();
      const requestKey = 'popup-summary';
      activeSummaryControllers.get(requestKey)?.abort();
      activeSummaryControllers.set(requestKey, controller);
      try {
        return await summarizePage(
          message.config,
          message.page,
          await getOpenCodeSessionId(),
          controller.signal,
        );
      } finally {
        if (activeSummaryControllers.get(requestKey) === controller) {
          activeSummaryControllers.delete(requestKey);
        }
      }
    }
    case 'LLM_TRANSLATE_ZH': {
      const controller = new AbortController();
      const requestKey = 'popup-summary';
      activeSummaryControllers.get(requestKey)?.abort();
      activeSummaryControllers.set(requestKey, controller);
      try {
        return await translatePageToChinese(
          message.config,
          message.page,
          await getOpenCodeSessionId(),
          controller.signal,
        );
      } finally {
        if (activeSummaryControllers.get(requestKey) === controller) {
          activeSummaryControllers.delete(requestKey);
        }
      }
    }
    case 'LLM_CANCEL':
      activeSummaryControllers.get('popup-summary')?.abort();
      return true;
    default:
      return assertNever(message);
  }
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  routeMessage(message)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((error: unknown) => {
      const text = error instanceof Error ? error.message : String(error);
      sendResponse({ ok: false, error: text || '未知错误' });
    });
  return true;
});

export type {
  AiSummaryResult,
  ImageBase64Result,
  LlmTestResult,
};
