import { Globe } from 'lucide-react';
import type { TemplateProps } from './cardParts';
import { CardOverlays, HighlightChips, SmartImage, themeClasses } from './cardParts';

export default function MinimalCard({ data, config, summaryHighlights, summaryTags }: TemplateProps) {
  const theme = themeClasses(config.theme);
  const hasImage = Boolean(data.imageBase64);
  const expandable = config.aspectRatio === 'auto';
  const titleClamp = expandable ? '' : 'line-clamp-3';
  const descriptionClamp = expandable ? 'whitespace-pre-line break-words' : 'line-clamp-4';

  return (
    <div
      className={`relative flex h-full w-full overflow-hidden border ${theme.card}`}
      style={{ borderRadius: config.borderRadius, minHeight: config.aspectRatio === 'auto' ? 280 : undefined }}
    >
      <div className="flex min-w-0 flex-1 flex-col p-7" style={{ paddingBottom: config.showUrlCapsule || config.showQrCode ? 48 : 28 }}>
        <div className={`mb-4 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] ${theme.muted}`}>
          {data.faviconBase64 ? (
            <img src={data.faviconBase64} alt="" className="h-4 w-4 rounded-sm" draggable={false} />
          ) : (
            <Globe size={15} />
          )}
          <span>{data.domain}</span>
        </div>
        <h1 className={`${titleClamp} text-[31px] font-extrabold leading-[1.15] tracking-[-0.03em]`}>
          {data.title}
        </h1>
        {data.description && (
          <p className={`mt-3 ${descriptionClamp} text-[15px] leading-[1.55] ${theme.subtle}`}>
            {data.description}
          </p>
        )}
        <HighlightChips highlights={summaryHighlights} tags={summaryTags} dark={theme.dark} />
        <div className="mt-auto" style={{ minHeight: config.showQrCode ? 8 : 0 }} />
        {!config.showUrlCapsule && (
          <div className={`flex items-center gap-2 border-t pt-4 text-[12px] ${theme.divider} ${theme.muted}`}>
            <span className="truncate" style={{ paddingRight: config.showQrCode ? 76 : 0 }}>{data.url.replace(/^https?:\/\//, '')}</span>
          </div>
        )}
      </div>
      {hasImage && (
        <div className="w-[34%] shrink-0">
          <SmartImage
            src={data.imageBase64}
            alt=""
            className="h-full w-full object-cover"
            fallback={<div className={`h-full w-full ${theme.dark ? 'bg-slate-900' : 'bg-slate-100'}`} />}
          />
        </div>
      )}
      <CardOverlays data={data} config={config} dark={theme.dark} />
    </div>
  );
}
