import { useState } from 'react';
import type { ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { CardStyleConfig, ExtractedPageData } from '../../../types';

export interface TemplateProps {
  data: ExtractedPageData;
  config: CardStyleConfig;
  summaryHighlights?: string[];
  summaryTags?: string[];
  chineseUi?: boolean;
}

export function SmartImage({
  src,
  alt,
  className,
  fallback,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <>{fallback || null}</>;
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} draggable={false} />;
}

export function themeClasses(theme: 'light' | 'dark') {
  const dark = theme === 'dark';
  return {
    dark,
    card: dark
      ? 'border-white/10 bg-slate-950 text-slate-50 shadow-2xl shadow-black/30'
      : 'border-black/5 bg-white text-slate-950 shadow-2xl shadow-slate-950/10',
    muted: dark ? 'text-slate-400' : 'text-slate-500',
    subtle: dark ? 'text-slate-300' : 'text-slate-600',
    divider: dark ? 'border-white/10' : 'border-slate-100',
    chip: dark ? 'bg-white/10 text-slate-200' : 'bg-slate-100 text-slate-600',
  };
}

export function InitialFallback({ label, dark }: { label: string; dark: boolean }) {
  return (
    <div className={`flex h-full w-full items-center justify-center text-2xl font-bold ${dark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-500'}`}>
      {label.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function CardOverlays({ data, config, dark }: { data: ExtractedPageData; config: CardStyleConfig; dark: boolean }) {
  const compactUrl = `${data.domain}${new URL(data.url).pathname === '/' ? '' : new URL(data.url).pathname}`.slice(0, 58);
  return (
    <>
      {config.showUrlCapsule && (
        <div className="absolute bottom-4 left-4 z-20 flex max-w-[70%] items-center gap-2 rounded-full bg-slate-950/80 py-1.5 pl-2 pr-3 text-[11px] font-medium text-white shadow-lg backdrop-blur-sm">
          {data.faviconBase64 ? (
            <img src={data.faviconBase64} alt="" className="h-4 w-4 rounded-sm" draggable={false} />
          ) : (
            <span className="h-4 w-4 rounded-sm bg-white/25" />
          )}
          <span className="truncate">{compactUrl}</span>
        </div>
      )}
      {config.showQrCode && (
        <div className={`absolute bottom-4 right-4 z-20 rounded-xl p-1.5 shadow-lg ${dark ? 'bg-white' : 'bg-white'}`}>
          <QRCodeSVG value={data.url} size={54} bgColor="#ffffff" fgColor="#0f172a" level="M" />
        </div>
      )}
    </>
  );
}

export function HighlightChips({ highlights, tags, dark }: { highlights?: string[]; tags?: string[]; dark: boolean }) {
  const chips = [...(highlights || []), ...(tags || []).map((tag) => `#${tag}`)].filter(Boolean).slice(0, 5);
  if (!chips.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {chips.map((chip, index) => (
        <span
          key={`${chip}-${index}`}
          className={`rounded-full px-2 py-1 text-[11px] font-medium ${dark ? 'bg-indigo-400/15 text-indigo-200' : 'bg-indigo-50 text-indigo-600'}`}
        >
          {chip}
        </span>
      ))}
    </div>
  );
}
