import type { ReactNode } from 'react';
import { CircleDot, GitFork, Github, Star, Users } from 'lucide-react';
import type { TemplateProps } from './cardParts';
import { CardOverlays, HighlightChips, InitialFallback, SmartImage, themeClasses } from './cardParts';

function Metric({ icon, value, label, dark }: { icon: ReactNode; value?: string; label: string; dark: boolean }) {
  if (!value) return null;
  return (
    <div className={`flex items-center gap-1.5 text-[13px] font-semibold ${dark ? 'text-slate-200' : 'text-slate-700'}`}>
      <span className={dark ? 'text-slate-400' : 'text-slate-400'}>{icon}</span>
      <span>{value}</span>
      <span className={`font-normal ${dark ? 'text-slate-500' : 'text-slate-400'}`}>{label}</span>
    </div>
  );
}

export default function GitHubClassicCard({ data, config, summaryHighlights, summaryTags, chineseUi = false }: TemplateProps) {
  const theme = themeClasses(config.theme);
  const github = data.github;
  const languages = github?.languages?.slice(0, 8) || [];
  const expandable = config.aspectRatio === 'auto';
  const titleClamp = expandable ? '' : 'line-clamp-2';
  const descriptionClamp = expandable ? 'whitespace-pre-line break-words' : 'line-clamp-3';

  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden border ${theme.card}`}
      style={{ borderRadius: config.borderRadius, minHeight: config.aspectRatio === 'auto' ? 280 : undefined }}
    >
      <div className="flex min-h-0 flex-1 gap-6 p-7 pb-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className={`mb-3 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] ${theme.muted}`}>
            <Github size={15} />
            <span>{chineseUi ? 'GitHub 仓库' : 'GitHub Repository'}</span>
          </div>
          <h1 className={`${titleClamp} text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em]`}>
            {data.title}
          </h1>
          <p className={`mt-3 ${descriptionClamp} text-[16px] leading-[1.5] ${theme.subtle}`}>
            {data.description || '这个仓库暂无简介。'}
          </p>
          <HighlightChips highlights={summaryHighlights} tags={summaryTags} dark={theme.dark} />
        </div>
        <div className="shrink-0">
          <div className={`h-[104px] w-[104px] overflow-hidden rounded-3xl border ${theme.dark ? 'border-white/10 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
            <SmartImage
              src={data.imageBase64}
              alt={github?.owner || 'Repository owner'}
              className="h-full w-full object-cover"
              fallback={<InitialFallback label={github?.owner || data.domain} dark={theme.dark} />}
            />
          </div>
        </div>
      </div>

      {config.showMetrics && (
        <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 px-7 pt-1 ${github?.languages?.length ? '' : 'mb-2'}`}
          style={{ paddingBottom: config.showUrlCapsule || config.showQrCode ? 42 : 16, paddingRight: config.showQrCode ? 104 : 28 }}>
          <Metric icon={<Star size={16} />} value={github?.stars} label={chineseUi ? '星标' : 'stars'} dark={theme.dark} />
          <Metric icon={<GitFork size={16} />} value={github?.forks} label={chineseUi ? '分叉' : 'forks'} dark={theme.dark} />
          <Metric icon={<CircleDot size={16} />} value={github?.issues} label={chineseUi ? '议题' : 'issues'} dark={theme.dark} />
          <Metric icon={<Users size={16} />} value={github?.contributors} label={chineseUi ? '贡献者' : 'contributors'} dark={theme.dark} />
        </div>
      )}

      {languages.length > 0 && (
        <div className="mt-auto flex h-2.5 w-full overflow-hidden">
          {languages.map((language) => (
            <div
              key={`${language.name}-${language.color}`}
              title={`${language.name} ${language.percentage.toFixed(1)}%`}
              style={{ width: `${language.percentage}%`, backgroundColor: language.color }}
            />
          ))}
        </div>
      )}
      <CardOverlays data={data} config={config} dark={theme.dark} />
    </div>
  );
}
