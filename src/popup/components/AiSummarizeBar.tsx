import { Languages, Loader2, RotateCcw, Settings, Sparkles, X } from 'lucide-react';
import type { LlmConfig, SummaryLanguage, SummaryStyle } from '../../types';

interface AiSummarizeBarProps {
  config: LlmConfig;
  summarizing: boolean;
  aiApplied: boolean;
  onConfigChange: (patch: Partial<LlmConfig>) => void;
  onSummarize: () => void;
  onTranslate: () => void;
  onCancel: () => void;
  onRestore: () => void;
  onOpenSettings: () => void;
}

export default function AiSummarizeBar({
  config,
  summarizing,
  aiApplied,
  onConfigChange,
  onSummarize,
  onTranslate,
  onCancel,
  onRestore,
  onOpenSettings,
}: AiSummarizeBarProps) {
  const selectClass = 'h-8 rounded-lg border border-slate-200 bg-white px-2 text-[12px] text-slate-600 outline-none focus:border-indigo-400';

  return (
    <div className="border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-2">
        {summarizing ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex h-9 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 text-[13px] font-semibold text-white transition hover:bg-slate-700"
          >
            <Loader2 size={15} className="animate-spin" />
            取消总结
          </button>
        ) : (
          <button
            type="button"
            onClick={onSummarize}
            className="flex h-9 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-105"
          >
            <Sparkles size={15} />
            AI 总结
          </button>
        )}
        {!summarizing && (
          <button
            type="button"
            onClick={onTranslate}
            title="使用当前模型将卡片内容翻译为简体中文"
            className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-[13px] font-semibold text-indigo-600 transition hover:bg-indigo-100"
          >
            <Languages size={15} />
            中文化
          </button>
        )}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="模型设置"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
        >
          <Settings size={16} />
        </button>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <select
          className={selectClass}
          value={config.language}
          onChange={(event) => onConfigChange({ language: event.target.value as SummaryLanguage })}
          title="目标语言"
        >
          <option value="auto">跟随页面</option>
          <option value="zh-CN">简体中文</option>
          <option value="en">English</option>
        </select>
        <select
          className={selectClass}
          value={config.style}
          onChange={(event) => onConfigChange({ style: event.target.value as SummaryStyle })}
          title="总结风格"
        >
          <option value="concise">极简卡片</option>
          <option value="bullets">要点提炼</option>
          <option value="detailed">详细摘要</option>
          <option value="full">完整内容</option>
        </select>
        <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] text-slate-500" title="允许模型覆写标题">
          <input
            type="checkbox"
            checked={config.overwriteTitle}
            onChange={(event) => onConfigChange({ overwriteTitle: event.target.checked })}
            className="h-3.5 w-3.5 accent-indigo-500"
          />
          覆写标题
        </label>
        {aiApplied && (
          <button
            type="button"
            onClick={onRestore}
            className="flex h-8 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-indigo-600 transition hover:bg-indigo-50"
          >
            <RotateCcw size={13} />
            还原原文
          </button>
        )}
        {summarizing && <X size={14} className="hidden" />}
      </div>
    </div>
  );
}
