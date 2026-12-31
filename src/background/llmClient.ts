import type { AiSummaryResult, ExtractedPageData, LlmConfig, LlmTestResult } from '../types';
import { LLM_PROVIDER_PRESETS, normalizeBaseUrl } from '../shared/llmPresets';

const DEFAULT_TIMEOUT_MS = 25_000;

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LlmError';
  }
}

function trimSlash(url: string): string {
  return normalizeBaseUrl(url);
}

function endpoint(baseUrl: string, path: string): string {
  const normalized = trimSlash(baseUrl);
  if (!/^https?:\/\//i.test(normalized)) throw new LlmError('请填写有效的 Base URL（http/https）');
  return `${normalized}${path}`;
}

async function buildHeaders(config: LlmConfig, openCodeSessionId?: string): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  if (config.provider === 'opencode' || config.provider === 'opencode-go') {
    if (!openCodeSessionId) throw new LlmError('OpenCode Session ID 尚未初始化，请重试');
    headers['x-opencode-session'] = openCodeSessionId;
  }

  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://snapcard.local';
    headers['X-Title'] = 'SnapCard';
  }

  return headers;
}

async function parseErrorResponse(response: Response): Promise<string> {
  let detail = '';
  try {
    const json = await response.clone().json() as { error?: { message?: string }; message?: string };
    detail = json.error?.message || json.message || '';
  } catch {
    try {
      detail = await response.text();
    } catch {
      detail = '';
    }
  }

  if (response.status === 401) return 'API Key 无效或已过期（401）';
  if (response.status === 404) return 'Base URL 或模型名不存在（404）';
  if (response.status === 429) return '请求被限流或账户余额不足（429）';
  return `请求失败（${response.status}）${detail ? `：${detail.slice(0, 160)}` : ''}`;
}

async function fetchJson<T>(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  externalSignal?: AbortSignal,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abortExternal = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', abortExternal, { once: true });
  }

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new LlmError(await parseErrorResponse(response));
    return await response.json() as T;
  } catch (error) {
    if (error instanceof LlmError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LlmError(externalSignal?.aborted ? '已取消本次 AI 总结' : `请求超时（${Math.round(timeoutMs / 1000)} 秒），请检查网络或服务状态`);
    }
    const message = error instanceof Error ? error.message : String(error);
    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      throw new LlmError('网络连接失败：请检查网络、Base URL，或确认本地推理服务已启动');
    }
    throw new LlmError(message);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', abortExternal);
  }
}

function extractModelIds(payload: unknown): string[] {
  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data)) return [];
  return data
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        return String(record.id || record.name || '');
      }
      return '';
    })
    .filter(Boolean)
    .slice(0, 200);
}

export async function fetchModels(config: LlmConfig, openCodeSessionId?: string): Promise<string[]> {
  const preset = LLM_PROVIDER_PRESETS[config.provider];
  const headers = await buildHeaders(config, openCodeSessionId);
  delete headers['Content-Type'];
  const payload = await fetchJson<unknown>(preset.modelsEndpoint(trimSlash(config.baseUrl)), {
    method: 'GET',
    headers,
  });
  const models = extractModelIds(payload);
  if (!models.length) throw new LlmError('模型列表为空或接口返回格式不兼容');
  return models;
}

function languageInstruction(config: LlmConfig): string {
  if (config.language === 'zh-CN') return '必须使用简体中文输出。';
  if (config.language === 'en') return 'You must output in English.';
  return '默认跟随网页主要语言；若无法判断则使用简体中文。';
}

function styleInstruction(config: LlmConfig): string {
  if (config.style === 'bullets') {
    return '采用“要点提炼”：summary 为 1 句核心结论，highlights 提供 2 到 3 条短要点，每条不超过 15 个汉字或 8 个英文单词。';
  }
  if (config.style === 'detailed') {
    return '采用“详细摘要”：summary 为 2 到 4 句话，中文控制在 120 到 260 字，保留主要事实、数据和结论；highlights 可提供 2 到 3 条补充要点。';
  }
  if (config.style === 'full') {
    return '采用“完整内容”：summary 尽量完整覆盖输入正文的事实、逻辑和重要细节，不设固定字数，可用换行分段；highlights 返回空数组以避免重复。';
  }
  return '采用“极简卡片”：summary 为 1 到 2 句话，中文不超过 80 字，英文不超过 160 个字符；highlights 可为空数组。';
}

function promptText(text: string | undefined, maxLength = 5000): string {
  const cleaned = (text || '')
    .replace(/data:image\/[^\s"']+/g, '[图片]')
    .replace(/[A-Za-z0-9+/=]{500,}/g, '[长编码内容]')
    .trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trim()}…` : cleaned;
}

function buildPrompt(config: LlmConfig, page: ExtractedPageData): string {
  return [
    '你是网页分享卡片文案编辑器。请根据输入网页内容生成适合卡片展示的高度精炼文案。',
    '只返回一个合法 JSON 对象，不要输出 Markdown、解释或额外文字。JSON 结构：',
    '{"title":"精炼后的卡片标题","summary":"核心总结","highlights":["要点1","要点2"],"tags":["标签1","标签2"]}',
    languageInstruction(config),
    styleInstruction(config),
    'title 只有在原标题过长、含无关后缀或不够清晰时才改写；否则保留原标题。',
    'summary 必须客观、具体、可直接展示，不要使用“这篇文章介绍了”这类套话。',
    '',
    `网页类型: ${page.siteType}`,
    `URL: ${page.url}`,
    `域名: ${page.domain}`,
    `原始标题: ${page.title}`,
    `原始简介: ${promptText(page.description, 1000) || '(空)'}`,
    '正文摘录:',
    promptText(page.bodyText || page.description || page.title),
  ].join('\n');
}

function buildChineseTranslationPrompt(config: LlmConfig, page: ExtractedPageData): string {
  const lengthRequirement = config.style === 'bullets'
    ? 'summary 为 1 句中文核心结论，highlights 提供 2 到 3 条中文短要点，每条不超过 15 个汉字。'
    : config.style === 'detailed'
      ? 'summary 为 2 到 4 句自然流畅的中文，控制在 120 到 260 个汉字，保留主要事实、数据和结论。'
      : config.style === 'full'
        ? 'summary 完整翻译并覆盖正文摘录中的事实、逻辑和重要细节，不设固定字数；可使用换行分段，不要压缩成摘要，也不要遗漏主要内容。highlights 返回空数组以避免重复。'
        : 'summary 为 1 到 2 句自然流畅的中文，控制在 80 个汉字以内，同时尽量保留核心事实。';
  const translationRequirement = config.style === 'full'
    ? 'summary 应尽量逐段完整翻译正文，而不是概括；专有名词可保留原文，其他说明性内容都必须转换为自然中文。'
    : 'summary 不是逐字机翻原文，而是在不丢失关键信息的前提下，用适合分享卡片展示的中文准确表达原网页核心内容。';
  const styleGoal = config.style === 'full' ? '完整、准确、自然' : '自然、准确、简洁';
  return [
    `你是专业翻译与中文卡片文案编辑。请把分享卡片中需要展示的内容转换为${styleGoal}的简体中文。`,
    '只返回一个合法 JSON 对象，不要输出 Markdown、解释或额外文字。JSON 结构：',
    '{"title":"中文卡片标题","summary":"中文核心内容","highlights":["中文要点1","中文要点2"],"tags":["中文标签1","中文标签2"]}',
    'title 必须中文化；产品名、项目名、用户名、专有名词可保留原文，但不要保留无关后缀或营销话术。',
    lengthRequirement,
    translationRequirement,
    'highlights 和 tags 如提供，也必须全部使用简体中文；无法提炼时返回空数组。',
    '正文摘录只用于理解上下文；不要复述输入字段名，不要转储 Base64、data URL 或原始 JSON。',
    '',
    `网页类型: ${page.siteType}`,
    `URL: ${page.url}`,
    `域名: ${page.domain}`,
    `原始标题: ${page.title}`,
    `原始简介: ${promptText(page.description, 1000) || '(空)'}`,
    '正文摘录:',
    promptText(page.bodyText || page.description || page.title, config.style === 'full' ? 6000 : 2500),
  ].join('\n');
}

async function runPrompt(
  config: LlmConfig,
  prompt: string,
  openCodeSessionId: string | undefined,
  signal?: AbortSignal,
  strictJson = false,
): Promise<AiSummaryResult> {
  if (!config.model.trim()) throw new LlmError('请先填写或选择 Model ID');
  const headers = await buildHeaders(config, openCodeSessionId);
  const requestBody: Record<string, unknown> = {
    model: config.model.trim(),
    messages: [
      {
        role: 'system',
        content: '你是严谨的多语言网页内容编辑助手，只输出用户要求的 JSON。',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.2,
  };
  if (config.provider === 'deepseek') {
    requestBody.response_format = { type: 'json_object' };
    requestBody.thinking = { type: 'disabled' };
    requestBody.max_tokens = config.style === 'full' ? 6000 : config.style === 'detailed' ? 2400 : 1200;
  }
  const timeoutMs = config.style === 'full' ? 60_000 : DEFAULT_TIMEOUT_MS;
  const payload = await fetchJson<ChatCompletionResponse>(endpoint(config.baseUrl, '/chat/completions'), {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
  }, timeoutMs, signal);

  const content = responseContent(payload);
  if (!content.trim()) throw new LlmError('模型返回为空，请更换模型或重试');
  return parseAiSummaryContent(content, { strictJson });
}

export function parseAiSummaryContent(content: string, options: { strictJson?: boolean } = {}): AiSummaryResult {
  let cleaned = content
    .replace(/<think[\s\S]*?<\/think>/gi, '')
    .trim();

  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) cleaned = fence[1].trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<AiSummaryResult>;
    if (parsed && typeof parsed === 'object' && typeof parsed.summary === 'string' && parsed.summary.trim()) {
      return {
        title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
        summary: parsed.summary.trim(),
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights.filter((item): item is string => typeof item === 'string').slice(0, 3) : undefined,
        tags: Array.isArray(parsed.tags) ? parsed.tags.filter((item): item is string => typeof item === 'string').slice(0, 4) : undefined,
      };
    }
  } catch {
    // Fall through to lenient object extraction or plain-text fallback.
  }

  const objectStart = cleaned.indexOf('{');
  const objectEnd = cleaned.lastIndexOf('}');
  if (objectStart >= 0 && objectEnd > objectStart) {
    try {
      const parsed = JSON.parse(cleaned.slice(objectStart, objectEnd + 1)) as Partial<AiSummaryResult>;
      if (typeof parsed.summary === 'string' && parsed.summary.trim()) {
        return {
          title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
          summary: parsed.summary.trim(),
          highlights: Array.isArray(parsed.highlights) ? parsed.highlights.filter((item): item is string => typeof item === 'string').slice(0, 3) : undefined,
          tags: Array.isArray(parsed.tags) ? parsed.tags.filter((item): item is string => typeof item === 'string').slice(0, 4) : undefined,
        };
      }
    } catch {
      // Plain-text fallback below.
    }
  }

  if (options.strictJson) {
    throw new LlmError('模型没有返回可解析的 JSON，请重试或更换模型');
  }
  const fallback = cleaned.replace(/^```(?:json)?|```$/gim, '').trim();
  return { summary: fallback.slice(0, 500) || '模型未返回可用内容' };
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
}

function responseContent(payload: ChatCompletionResponse): string {
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((part) => part.text || '').join('\n');
  return '';
}

export async function summarizePage(
  config: LlmConfig,
  page: ExtractedPageData,
  openCodeSessionId: string | undefined,
  signal?: AbortSignal,
): Promise<AiSummaryResult> {
  return runPrompt(config, buildPrompt(config, page), openCodeSessionId, signal);
}

export async function translatePageToChinese(
  config: LlmConfig,
  page: ExtractedPageData,
  openCodeSessionId: string | undefined,
  signal?: AbortSignal,
): Promise<AiSummaryResult> {
  return runPrompt(config, buildChineseTranslationPrompt(config, page), openCodeSessionId, signal, true);
}

export async function testConnection(config: LlmConfig, openCodeSessionId?: string): Promise<LlmTestResult> {
  if (!config.model.trim()) throw new LlmError('请先填写或选择 Model ID');
  const startedAt = performance.now();
  const headers = await buildHeaders(config, openCodeSessionId);
  await fetchJson<ChatCompletionResponse>(endpoint(config.baseUrl, '/chat/completions'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model.trim(),
      messages: [{ role: 'user', content: 'ping' }],
      temperature: 0,
      ...(config.provider === 'deepseek' ? { thinking: { type: 'disabled' }, max_tokens: 32 } : {}),
    }),
  }, DEFAULT_TIMEOUT_MS);
  return {
    latencyMs: Math.round(performance.now() - startedAt),
    model: config.model.trim(),
  };
}
