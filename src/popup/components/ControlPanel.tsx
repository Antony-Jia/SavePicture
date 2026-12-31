import type { ChangeEvent, ReactNode } from 'react';
import type { AspectRatio, CardStyleConfig, ExtractedPageData, TemplateId } from '../../types';

interface ControlPanelProps {
  data: ExtractedPageData;
  config: CardStyleConfig;
  onDataChange: (patch: Partial<ExtractedPageData>) => void;
  onConfigChange: (patch: Partial<CardStyleConfig>) => void;
}

const GRADIENTS = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
  'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
  'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
  'linear-gradient(135deg, #43cea2 0%, #185a9d 100%)',
  'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
  'linear-gradient(135deg, #232526 0%, #414345 100%)',
];

const SOLID_COLORS = ['#ffffff', '#f8fafc', '#0f172a', '#111827', '#fef3c7', '#dbeafe', '#fce7f3', '#dcfce7'];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-slate-200 px-4 py-4">
      <h2 className="mb-3 text-[12px] font-bold uppercase tracking-[0.12em] text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col rounded-xl bg-slate-100 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-2 py-1.5 text-[12px] font-medium transition ${
            value === option.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-[13px] font-medium text-slate-700">
      <span>{label}</span>
      <span className={`relative h-5 w-9 rounded-full transition ${checked ? 'bg-indigo-500' : 'bg-slate-300'}`}>
        <input type="checkbox" className="sr-only" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </label>
  );
}

export default function ControlPanel({ data, config, onDataChange, onConfigChange }: ControlPanelProps) {
  const updateBackgroundType = (backgroundType: CardStyleConfig['backgroundType']) => {
    if (backgroundType === 'solid' && config.backgroundValue.includes('gradient')) {
      onConfigChange({ backgroundType, backgroundValue: '#f8fafc' });
    } else if (backgroundType === 'gradient' && !config.backgroundValue.includes('gradient')) {
      onConfigChange({ backgroundType, backgroundValue: GRADIENTS[0] });
    } else {
      onConfigChange({ backgroundType });
    }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100';
  const aspectOptions: Array<{ value: AspectRatio; label: string }> = [
    { value: 'auto', label: 'Auto' },
    { value: '1.91:1', label: '1.91:1' },
    { value: '16:9', label: '16:9' },
    { value: '4:3', label: '4:3' },
  ];

  return (
    <div className="pb-4">
      <Section title="内容微调">
        <label className="mb-3 block">
          <span className="mb-1 block text-[12px] font-medium text-slate-500">标题</span>
          <textarea
            rows={2}
            className={`${inputClass} resize-none`}
            value={data.title}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onDataChange({ title: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-medium text-slate-500">简介</span>
          <textarea
            rows={4}
            className={`${inputClass} resize-none leading-relaxed`}
            value={data.description}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onDataChange({ description: event.target.value })}
          />
        </label>
      </Section>

      <Section title="模板与主题">
        <div className="space-y-3">
          <select
            className={inputClass}
            value={config.template}
            onChange={(event) => onConfigChange({ template: event.target.value as TemplateId })}
          >
            <option value="github-classic">GitHub 经典卡片</option>
            <option value="social-showcase">社交精装卡片</option>
            <option value="minimal">极简图文卡片</option>
          </select>
          <Segmented
            value={config.theme}
            options={[
              { value: 'light', label: '浅色' },
              { value: 'dark', label: '深色' },
            ]}
            onChange={(theme) => onConfigChange({ theme })}
          />
        </div>
      </Section>

      <Section title="背景">
        <div className="space-y-3">
          <Segmented
            value={config.backgroundType}
            options={[
              { value: 'gradient', label: '渐变' },
              { value: 'solid', label: '纯色' },
              { value: 'transparent', label: '透明' },
            ]}
            onChange={updateBackgroundType}
          />
          {config.backgroundType === 'gradient' && (
            <div className="grid grid-cols-4 gap-2">
              {GRADIENTS.map((gradient) => (
                <button
                  key={gradient}
                  type="button"
                  aria-label="选择渐变背景"
                  onClick={() => onConfigChange({ backgroundValue: gradient })}
                  className={`h-10 rounded-xl border-2 ${config.backgroundValue === gradient ? 'border-indigo-500' : 'border-white/60'}`}
                  style={{ background: gradient }}
                />
              ))}
            </div>
          )}
          {config.backgroundType === 'solid' && (
            <div className="flex flex-wrap items-center gap-2">
              {SOLID_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`选择纯色 ${color}`}
                  onClick={() => onConfigChange({ backgroundValue: color })}
                  className={`h-8 w-8 rounded-lg border-2 ${config.backgroundValue === color ? 'border-indigo-500' : 'border-slate-200'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input
                type="color"
                aria-label="自定义背景色"
                value={/^#[0-9a-f]{6}$/i.test(config.backgroundValue) ? config.backgroundValue : '#ffffff'}
                onChange={(event) => onConfigChange({ backgroundValue: event.target.value })}
                className="h-8 w-10 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
              />
            </div>
          )}
          {config.backgroundType === 'transparent' && (
            <p className="rounded-xl bg-slate-100 px-3 py-2 text-[12px] leading-relaxed text-slate-500">
              导出时外层背景为真透明，仅保留卡片自身圆角。
            </p>
          )}
        </div>
      </Section>

      <Section title="几何与比例">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 flex justify-between text-[12px] font-medium text-slate-500">
              <span>外边距 Padding</span><span>{config.padding}px</span>
            </span>
            <input
              type="range" min={0} max={64} step={2} value={config.padding}
              onChange={(event) => onConfigChange({ padding: Number(event.target.value) })}
              className="w-full"
            />
          </label>
          <label className="block">
            <span className="mb-1 flex justify-between text-[12px] font-medium text-slate-500">
              <span>卡片圆角</span><span>{config.borderRadius}px</span>
            </span>
            <input
              type="range" min={0} max={32} step={1} value={config.borderRadius}
              onChange={(event) => onConfigChange({ borderRadius: Number(event.target.value) })}
              className="w-full"
            />
          </label>
          <div>
            <Segmented value={config.aspectRatio} options={aspectOptions} onChange={(aspectRatio) => onConfigChange({ aspectRatio })} />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              Auto 会按内容自动增高并完整显示；固定比例会受卡片高度限制。
            </p>
          </div>
        </div>
      </Section>

      <Section title="元素与导出">
        <Toggle label="显示统计指标" checked={config.showMetrics} onChange={(showMetrics) => onConfigChange({ showMetrics })} />
        <Toggle label="显示来源胶囊条" checked={config.showUrlCapsule} onChange={(showUrlCapsule) => onConfigChange({ showUrlCapsule })} />
        <Toggle label="显示页面二维码" checked={config.showQrCode} onChange={(showQrCode) => onConfigChange({ showQrCode })} />
        <div className="mt-3">
          <span className="mb-1 block text-[12px] font-medium text-slate-500">导出倍率</span>
          <Segmented
            value={String(config.exportScale) as '2' | '3'}
            options={[
              { value: '2', label: '2x 高清' },
              { value: '3', label: '3x 超清' },
            ]}
            onChange={(value) => onConfigChange({ exportScale: Number(value) as 2 | 3 })}
          />
        </div>
      </Section>
    </div>
  );
}
