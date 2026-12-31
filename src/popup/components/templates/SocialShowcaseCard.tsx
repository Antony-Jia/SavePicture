import { Heart, MessageCircle, Repeat2, Sparkles } from 'lucide-react';
import type { TemplateProps } from './cardParts';
import { CardOverlays, HighlightChips, InitialFallback, SmartImage, themeClasses } from './cardParts';

function formatTime(timestamp?: string): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function SocialShowcaseCard({ data, config, summaryHighlights, summaryTags, chineseUi = false }: TemplateProps) {
  const theme = themeClasses(config.theme);
  const twitter = data.twitter;
  const hero = data.mediaBase64 || (data.siteType !== 'twitter' ? data.imageBase64 : undefined);
  const avatar = data.avatarBase64 || (data.siteType === 'twitter' && !data.mediaBase64 ? data.imageBase64 : undefined);
  const expandable = config.aspectRatio === 'auto';
  const titleClamp = expandable ? '' : 'line-clamp-2';
  const descriptionClamp = expandable ? 'whitespace-pre-line break-words' : 'line-clamp-4';

  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden border ${theme.card}`}
      style={{ borderRadius: config.borderRadius, minHeight: config.aspectRatio === 'auto' ? 280 : undefined }}
    >
      {hero && (
        <div className="relative shrink-0 overflow-hidden" style={{ height: config.aspectRatio === 'auto' ? 132 : '38%' }}>
          <img src={hero} alt="" className="h-full w-full object-cover" draggable={false} />
          <div className={`absolute inset-0 ${theme.dark ? 'bg-gradient-to-t from-slate-950/80 to-transparent' : 'bg-gradient-to-t from-black/35 to-transparent'}`} />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col p-7" style={{ paddingBottom: config.showUrlCapsule || config.showQrCode ? 48 : 28 }}>
        <div className="mb-4 flex items-center gap-3">
          <div className={`h-12 w-12 shrink-0 overflow-hidden rounded-full border ${theme.dark ? 'border-white/10 bg-slate-900' : 'border-slate-200 bg-slate-100'}`}>
            <SmartImage
              src={avatar || data.faviconBase64}
              alt={twitter?.authorName || data.domain}
              className="h-full w-full object-cover"
              fallback={<InitialFallback label={twitter?.authorName || data.domain} dark={theme.dark} />}
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold">
              {twitter?.authorName || data.domain}
            </div>
            <div className={`truncate text-[12px] ${theme.muted}`}>
              {twitter?.authorHandle || data.url.replace(/^https?:\/\//, '').slice(0, 42)}
              {twitter?.timestamp ? ` · ${formatTime(twitter.timestamp)}` : ''}
            </div>
          </div>
          {data.siteType === 'twitter' && (
            <div className="ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-black text-white">
              <span className="text-[17px] font-black leading-none">𝕏</span>
            </div>
          )}
        </div>

        {data.siteType !== 'twitter' && (
          <h1 className={`${titleClamp} text-[27px] font-extrabold leading-[1.15] tracking-[-0.025em]`}>{data.title}</h1>
        )}
        <p className={`${data.siteType === 'twitter' ? 'text-[22px] leading-[1.35] font-medium' : 'mt-2 text-[15px] leading-[1.55]'} ${descriptionClamp} ${data.siteType === 'twitter' ? '' : theme.subtle}`}>
          {data.description}
        </p>
        <HighlightChips highlights={summaryHighlights} tags={summaryTags} dark={theme.dark} />

        <div className="mt-auto pt-4" style={{ paddingRight: config.showQrCode ? 76 : 0 }}>
          {config.showMetrics && data.siteType === 'twitter' ? (
            <div className={`flex items-center gap-5 border-t pt-3 text-[13px] font-medium ${theme.divider} ${theme.muted}`}>
              {twitter?.retweets && <span className="flex items-center gap-1.5"><Repeat2 size={15} />{twitter.retweets}</span>}
              {twitter?.likes && <span className="flex items-center gap-1.5"><Heart size={15} />{twitter.likes}</span>}
              {!twitter?.retweets && !twitter?.likes && <span className="flex items-center gap-1.5"><MessageCircle size={15} />{chineseUi ? '对话' : 'Conversation'}</span>}
            </div>
          ) : (
            <div className={`flex items-center gap-2 border-t pt-3 text-[12px] font-medium ${theme.divider} ${theme.muted}`}>
              <Sparkles size={14} />
              <span className="truncate">{data.title}</span>
            </div>
          )}
        </div>
      </div>
      <CardOverlays data={data} config={config} dark={theme.dark} />
    </div>
  );
}
