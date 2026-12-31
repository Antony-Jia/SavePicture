import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Download, Loader2, RotateCcw } from 'lucide-react';
import type {
  AiSummaryResult,
  CardStyleConfig,
  ExtractedPageData,
  GitHubRepoMetadataResult,
  ImageBase64Result,
  LlmConfig,
} from '../types';
import { LLM_PROVIDER_PRESETS } from '../shared/llmPresets';
import AiSummarizeBar from './components/AiSummarizeBar';
import ControlPanel from './components/ControlPanel';
import LlmSettingsModal from './components/LlmSettingsModal';
import PreviewStage from './components/PreviewStage';
import { copyNodeAsPng, downloadNodeAsPng } from './utils/exportImage';
import { sendRuntimeMessage } from './utils/messages';
import {
  DEFAULT_STYLE_CONFIG,
  loadLlmConfig,
  loadStyleConfig,
  saveLlmConfig,
  saveStyleConfig,
} from './utils/storage';

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => {
      window.setTimeout(() => reject(new Error('请求超时')), timeoutMs);
    }),
  ]);
}

async function imageUrlToBase64(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  if (url.startsWith('data:image/')) return url;
  if (url.startsWith('data:')) return undefined;
  try {
    const result = await withTimeout(sendRuntimeMessage<ImageBase64Result>({ type: 'FETCH_IMAGE_BASE64', url }), 9000);
    return result.dataUrl;
  } catch {
    return undefined;
  }
}

async function resolveImages(data: ExtractedPageData): Promise<ExtractedPageData> {
  const [imageBase64, faviconBase64, avatarBase64, mediaBase64] = await Promise.all([
    imageUrlToBase64(data.imageUrl),
    imageUrlToBase64(data.faviconUrl),
    imageUrlToBase64(data.avatarUrl),
    imageUrlToBase64(data.mediaUrl),
  ]);
  return {
    ...data,
    imageBase64,
    faviconBase64,
    avatarBase64,
    mediaBase64,
  };
}


function formatCompactCount(value?: number): string | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return undefined;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(Math.round(value));
}

async function fetchGitHubMetadata(data: ExtractedPageData): Promise<GitHubRepoMetadataResult | undefined> {
  if (data.siteType !== 'github' || !data.github?.owner || !data.github.repo) return undefined;
  try {
    return await withTimeout(sendRuntimeMessage<GitHubRepoMetadataResult>({
      type: 'GITHUB_REPO_METADATA',
      owner: data.github.owner,
      repo: data.github.repo,
    }), 7000);
  } catch {
    return undefined;
  }
}

function mergeGitHubMetadata(data: ExtractedPageData, metadata?: GitHubRepoMetadataResult): ExtractedPageData {
  if (!metadata || !data.github) return data;
  return {
    ...data,
    github: {
      ...data.github,
      stars: data.github.stars || formatCompactCount(metadata.stars),
      forks: data.github.forks || formatCompactCount(metadata.forks),
      issues: data.github.issues || formatCompactCount(metadata.issues),
      contributors: data.github.contributors || formatCompactCount(metadata.contributors),
      languages: data.github.languages?.length ? data.github.languages : metadata.languages,
    },
  };
}

async function enrichExtractedData(data: ExtractedPageData): Promise<ExtractedPageData> {
  const [withImages, metadata] = await Promise.all([resolveImages(data), fetchGitHubMetadata(data)]);
  return mergeGitHubMetadata(withImages, metadata);
}

function templateForSite(data: ExtractedPageData): CardStyleConfig['template'] {
  if (data.siteType === 'github') return 'github-classic';
  if (data.siteType === 'twitter') return 'social-showcase';
  return 'minimal';
}

function pageDataForLlm(data: ExtractedPageData): ExtractedPageData {
  return {
    siteType: data.siteType,
    url: data.url,
    domain: data.domain,
    title: data.title,
    description: data.description,
    bodyText: data.bodyText,
    github: data.github,
    twitter: data.twitter,
  };
}

export default function App() {
  const [pageData, setPageData] = useState<ExtractedPageData | null>(null);
  const [originalData, setOriginalData] = useState<ExtractedPageData | null>(null);
  const [styleConfig, setStyleConfig] = useState<CardStyleConfig>(DEFAULT_STYLE_CONFIG);
  const [llmConfig, setLlmConfig] = useState<LlmConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [aiApplied, setAiApplied] = useState(false);
  const [summaryResult, setSummaryResult] = useState<AiSummaryResult | null>(null);
  const [chineseUi, setChineseUi] = useState(false);

  const exportRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const templateTouchedRef = useRef(false);
  const toastTimerRef = useRef<number | undefined>();

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    window.clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const extractCurrentPage = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      if (typeof chrome === 'undefined' || !chrome.tabs?.query || !chrome.scripting?.executeScript) {
        throw new Error('请在 Chrome 扩展环境中使用 SnapCard');
      }
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('未找到当前活动标签页');
      if (tab.url && /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
        throw new Error('浏览器内部页面不支持注入提取，请在普通网页中使用');
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['extractor.js'],
      });
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const extractor = (window as unknown as { __snapcardExtractPageData?: () => ExtractedPageData }).__snapcardExtractPageData;
          return extractor ? extractor() : undefined;
        },
      });
      const extracted = results[0]?.result as ExtractedPageData | undefined;
      if (!extracted?.title) throw new Error('页面数据提取失败，请刷新页面后重试');

      const enriched = await enrichExtractedData(extracted);
      const snapshot = cloneData(enriched);
      setOriginalData(snapshot);
      setPageData(cloneData(enriched));
      setAiApplied(false);
      setSummaryResult(null);
      setChineseUi(false);
      if (!templateTouchedRef.current) {
        setStyleConfig((current) => ({ ...current, template: templateForSite(enriched) }));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setLoadError(message.includes('Cannot access') ? '当前页面不允许扩展访问，请更换网页或刷新后重试' : message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    void (async () => {
      const [storedStyle, storedLlm] = await Promise.all([loadStyleConfig(), loadLlmConfig()]);
      setStyleConfig(storedStyle);
      setLlmConfig(storedLlm);
      await extractCurrentPage();
    })();
  }, [extractCurrentPage]);

  const updateStyleConfig = useCallback((patch: Partial<CardStyleConfig>) => {
    if (Object.prototype.hasOwnProperty.call(patch, 'template')) templateTouchedRef.current = true;
    setStyleConfig((current) => {
      const next = { ...current, ...patch };
      void saveStyleConfig(next);
      return next;
    });
  }, []);

  const updateLlmConfig = useCallback((patch: Partial<LlmConfig>) => {
    setLlmConfig((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      void saveLlmConfig(next);
      return next;
    });
  }, []);

  const updatePageData = useCallback((patch: Partial<ExtractedPageData>) => {
    setPageData((current) => current ? { ...current, ...patch } : current);
  }, []);

  const resetStyles = useCallback(() => {
    const next = {
      ...DEFAULT_STYLE_CONFIG,
      template: pageData ? templateForSite(pageData) : DEFAULT_STYLE_CONFIG.template,
    };
    templateTouchedRef.current = false;
    setStyleConfig(next);
    void saveStyleConfig(next);
    showToast('success', '样式已重置');
  }, [pageData, showToast]);

  const exportOptions = useCallback(() => ({
    scale: styleConfig.exportScale,
    transparent: styleConfig.backgroundType === 'transparent',
  }), [styleConfig.backgroundType, styleConfig.exportScale]);

  const handleCopy = useCallback(async () => {
    const node = exportRef.current;
    if (!node || copying) return;
    setCopying(true);
    try {
      await copyNodeAsPng(node, exportOptions());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      showToast('success', '高清 PNG 已复制到剪贴板');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : '复制图片失败');
    } finally {
      setCopying(false);
    }
  }, [copying, exportOptions, showToast]);

  const handleDownload = useCallback(async () => {
    const node = exportRef.current;
    if (!node || !pageData || downloading) return;
    setDownloading(true);
    try {
      await downloadNodeAsPng(node, { ...exportOptions(), domain: pageData.domain });
      showToast('success', 'PNG 下载已开始');
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : '下载图片失败');
    } finally {
      setDownloading(false);
    }
  }, [downloading, exportOptions, pageData, showToast]);

  const handleSummarize = useCallback(async () => {
    if (!llmConfig || !originalData || summarizing) return;
    const preset = LLM_PROVIDER_PRESETS[llmConfig.provider];
    if (!llmConfig.model.trim() || (preset.requiresApiKey && !llmConfig.apiKey.trim())) {
      setSettingsOpen(true);
      showToast('error', '请先完成模型与 API Key 配置');
      return;
    }

    setSummarizing(true);
    try {
      const result = await sendRuntimeMessage<AiSummaryResult>({
        type: 'LLM_SUMMARIZE',
        config: llmConfig,
        page: pageDataForLlm(originalData),
      });
      setSummaryResult(result);
      setAiApplied(true);
      setChineseUi(llmConfig.language === 'zh-CN');
      setPageData((current) => current ? {
        ...current,
        title: llmConfig.overwriteTitle && result.title?.trim() ? result.title.trim() : current.title,
        description: result.summary,
      } : current);
      showToast('success', 'AI 总结已应用到卡片');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI 总结失败';
      if (message !== '已取消本次 AI 总结') showToast('error', message);
    } finally {
      setSummarizing(false);
    }
  }, [llmConfig, originalData, showToast, summarizing]);

  const handleTranslateToChinese = useCallback(async () => {
    if (!llmConfig || !originalData || summarizing) return;
    const preset = LLM_PROVIDER_PRESETS[llmConfig.provider];
    if (!llmConfig.model.trim() || (preset.requiresApiKey && !llmConfig.apiKey.trim())) {
      setSettingsOpen(true);
      showToast('error', '请先完成模型与 API Key 配置；DeepSeek 已内置为服务商预设');
      return;
    }

    setSummarizing(true);
    try {
      const result = await sendRuntimeMessage<AiSummaryResult>({
        type: 'LLM_TRANSLATE_ZH',
        config: llmConfig,
        page: pageDataForLlm(originalData),
      });
      setSummaryResult(result);
      setAiApplied(true);
      setChineseUi(true);
      setPageData((current) => current ? {
        ...current,
        title: result.title?.trim() || current.title,
        description: result.summary,
      } : current);
      showToast('success', '卡片内容已切换为中文');
    } catch (error) {
      const message = error instanceof Error ? error.message : '中文化失败';
      if (message !== '已取消本次 AI 总结') showToast('error', message);
    } finally {
      setSummarizing(false);
    }
  }, [llmConfig, originalData, showToast, summarizing]);

  const cancelSummarize = useCallback(() => {
    void sendRuntimeMessage<boolean>({ type: 'LLM_CANCEL' }).catch(() => undefined);
  }, []);

  const restoreOriginal = useCallback(() => {
    if (!originalData) return;
    setPageData(cloneData(originalData));
    setSummaryResult(null);
    setAiApplied(false);
    setChineseUi(false);
    showToast('success', '已还原为页面原始内容');
  }, [originalData, showToast]);

  const canExport = Boolean(pageData) && !loading && !loadError;

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-slate-100 text-slate-900">
      <main className="flex w-[62%] min-w-0 flex-col">
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-[11px] font-black text-white">S</div>
            <div>
              <div className="text-[13px] font-bold leading-none">SnapCard</div>
              <div className="mt-0.5 text-[10px] leading-none text-slate-400">网页圆角分享卡片</div>
            </div>
          </div>
          {pageData && (
            <div className="max-w-[230px] truncate rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">
              {pageData.domain}
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1">
          {loading ? (
            <div className="checkerboard flex h-full flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 size={26} className="animate-spin text-indigo-500" />
              <div className="text-[13px] font-medium">正在提取当前网页…</div>
            </div>
          ) : loadError ? (
            <div className="checkerboard flex h-full items-center justify-center p-8">
              <div className="max-w-[360px] rounded-2xl bg-white p-5 text-center shadow-xl">
                <div className="text-[15px] font-bold text-slate-900">无法提取当前页面</div>
                <p className="mt-2 text-[12px] leading-relaxed text-slate-500">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void extractCurrentPage()}
                  className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-[12px] font-semibold text-white"
                >
                  重试
                </button>
              </div>
            </div>
          ) : pageData ? (
            <PreviewStage
              ref={exportRef}
              data={pageData}
              config={styleConfig}
              summaryHighlights={summaryResult?.highlights}
              summaryTags={summaryResult?.tags}
              chineseUi={chineseUi}
            />
          ) : null}
        </div>

        <footer className="flex h-[62px] shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-4">
          <button
            type="button"
            disabled={!canExport || copying}
            onClick={() => void handleCopy()}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 text-[13px] font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {copying ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />}
            {copied ? '已复制 ✓' : copying ? '正在导出…' : '复制图片'}
          </button>
          <button
            type="button"
            disabled={!canExport || downloading}
            onClick={() => void handleDownload()}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[13px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
          >
            {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {downloading ? '正在导出…' : '下载 PNG'}
          </button>
          <button
            type="button"
            onClick={resetStyles}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            title="重置样式"
          >
            <RotateCcw size={16} />
          </button>
        </footer>
      </main>

      <aside className="control-scroll flex h-full w-[38%] flex-col overflow-y-auto border-l border-slate-200 bg-white">
        {llmConfig && (
          <AiSummarizeBar
            config={llmConfig}
            summarizing={summarizing}
            aiApplied={aiApplied}
            onConfigChange={updateLlmConfig}
            onSummarize={() => void handleSummarize()}
            onTranslate={() => void handleTranslateToChinese()}
            onCancel={cancelSummarize}
            onRestore={restoreOriginal}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
        {pageData && !loading && !loadError ? (
          <ControlPanel
            data={pageData}
            config={styleConfig}
            onDataChange={updatePageData}
            onConfigChange={updateStyleConfig}
          />
        ) : (
          <div className="p-4 text-[12px] text-slate-400">等待页面数据加载…</div>
        )}
      </aside>

      {llmConfig && (
        <LlmSettingsModal
          open={settingsOpen}
          config={llmConfig}
          onClose={() => setSettingsOpen(false)}
          onSave={(config) => {
            setLlmConfig(config);
            void saveLlmConfig(config);
            showToast('success', '模型配置已保存');
          }}
        />
      )}

      {toast && (
        <div className={`pointer-events-none absolute bottom-[74px] left-4 z-[60] max-w-[420px] rounded-xl px-3 py-2 text-[12px] font-medium shadow-xl ${toast.type === 'success' ? 'bg-slate-900 text-white' : 'bg-red-600 text-white'}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
