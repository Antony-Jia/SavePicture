import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, PlugZap, RefreshCw, X } from 'lucide-react';
import type { LlmConfig, LlmProviderId, LlmTestResult } from '../../types';
import { LLM_PROVIDER_PRESETS } from '../../shared/llmPresets';
import { sendRuntimeMessage } from '../utils/messages';

interface LlmSettingsModalProps {
  open: boolean;
  config: LlmConfig;
  onClose: () => void;
  onSave: (config: LlmConfig) => void;
}

type Status = { type: 'idle' } | { type: 'success' | 'error'; text: string };

export default function LlmSettingsModal({ open, config, onClose, onSave }: LlmSettingsModalProps) {
  const [draft, setDraft] = useState<LlmConfig>(config);
  const [models, setModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<Status>({ type: 'idle' });

  useEffect(() => {
    if (open) {
      setDraft(config);
      setStatus({ type: 'idle' });
    }
  }, [open, config]);

  if (!open) return null;

  const preset = LLM_PROVIDER_PRESETS[draft.provider];
  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100';

  const patch = (value: Partial<LlmConfig>) => setDraft((current) => ({ ...current, ...value }));

  const changeProvider = (provider: LlmProviderId) => {
    const next = LLM_PROVIDER_PRESETS[provider];
    setModels([]);
    patch({ provider, baseUrl: next.defaultBaseUrl, model: provider === 'deepseek' ? 'deepseek-flash' : '' });
  };

  const pullModels = async () => {
    setLoadingModels(true);
    setStatus({ type: 'idle' });
    try {
      const result = await sendRuntimeMessage<string[]>({ type: 'LLM_MODELS', config: draft });
      setModels(result);
      if (!draft.model && result[0]) patch({ model: result[0] });
      setStatus({ type: 'success', text: `已拉取 ${result.length} 个模型` });
    } catch (error) {
      setStatus({ type: 'error', text: error instanceof Error ? error.message : '模型列表拉取失败' });
    } finally {
      setLoadingModels(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setStatus({ type: 'idle' });
    try {
      const result = await sendRuntimeMessage<LlmTestResult>({ type: 'LLM_TEST', config: draft });
      setStatus({ type: 'success', text: `连接成功 · ${result.latencyMs}ms` });
    } catch (error) {
      setStatus({ type: 'error', text: error instanceof Error ? error.message : '连接测试失败' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-[2px]">
      <div className="flex max-h-[528px] w-[510px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-[16px] font-bold text-slate-900">模型设置</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">统一使用 OpenAI Chat Completions 协议</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="control-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-semibold text-slate-600">服务商预设</span>
            <select className={inputClass} value={draft.provider} onChange={(event) => changeProvider(event.target.value as LlmProviderId)}>
              {Object.values(LLM_PROVIDER_PRESETS).map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[12px] font-semibold text-slate-600">Base URL</span>
            <input className={inputClass} value={draft.baseUrl} onChange={(event) => patch({ baseUrl: event.target.value })} placeholder={preset.defaultBaseUrl} />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[12px] font-semibold text-slate-600">API Key{preset.requiresApiKey ? '' : '（本地服务可留空）'}</span>
            <input className={inputClass} type="password" value={draft.apiKey} onChange={(event) => patch({ apiKey: event.target.value })} placeholder="sk-..." autoComplete="off" />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-slate-600">Model ID</span>
              <button
                type="button"
                onClick={pullModels}
                disabled={loadingModels}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
              >
                {loadingModels ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                拉取模型列表
              </button>
            </div>
            <input
              className={inputClass}
              value={draft.model}
              onChange={(event) => patch({ model: event.target.value })}
              placeholder={preset.defaultModelPlaceholder}
              list="snapcard-model-list"
            />
            <datalist id="snapcard-model-list">
              {models.map((model) => <option key={model} value={model} />)}
            </datalist>
            {models.length > 0 && (
              <select className={`${inputClass} mt-2`} value={draft.model} onChange={(event) => patch({ model: event.target.value })}>
                <option value="" disabled>从列表选择模型</option>
                {models.map((model) => <option key={model} value={model}>{model}</option>)}
              </select>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-[12px] leading-relaxed text-slate-500">
            API Key 仅保存在本地 chrome.storage.local，不经过任何第三方中转服务器。OpenCode 请求会由后台自动携带稳定的 x-opencode-session。
          </div>

          {status.type !== 'idle' && (
            <div className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-[12px] leading-relaxed ${status.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
              {status.type === 'success' ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> : <X size={15} className="mt-0.5 shrink-0" />}
              <span>{status.text}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={testConnection}
            disabled={testing}
            className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-3 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {testing ? <Loader2 size={15} className="animate-spin" /> : <PlugZap size={15} />}
            测试连接
          </button>
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="h-9 rounded-xl px-3 text-[13px] font-semibold text-slate-500 hover:bg-slate-100">
            取消
          </button>
          <button
            type="button"
            onClick={() => { onSave(draft); onClose(); }}
            className="h-9 rounded-xl bg-slate-900 px-4 text-[13px] font-semibold text-white hover:bg-slate-700"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}
