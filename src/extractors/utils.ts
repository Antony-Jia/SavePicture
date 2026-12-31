export function cleanText(value: string | null | undefined): string {
  return (value || '').replace(/\s+/g, ' ').trim();
}

export function metaContent(selector: string): string {
  return cleanText(document.querySelector<HTMLMetaElement>(selector)?.getAttribute('content'));
}

export function firstMeta(selectors: string[]): string {
  for (const selector of selectors) {
    const value = metaContent(selector);
    if (value) return value;
  }
  return '';
}

export function absoluteUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return undefined;
  }
}

export function pageDomain(): string {
  return window.location.hostname.replace(/^www\./, '');
}

export function extractFaviconUrl(): string | undefined {
  const icon = document.querySelector<HTMLLinkElement>(
    'link[rel~="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]',
  )?.href;
  if (icon?.startsWith('data:')) return icon.startsWith('data:image/') ? icon : undefined;
  return absoluteUrl(icon) || absoluteUrl('/favicon.ico');
}

export function truncateText(text: string, maxLength = 6000): string {
  const cleaned = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trim()}…` : cleaned;
}

export function innerTextOf(element: Element | null | undefined): string {
  if (!element) return '';
  return cleanText((element as HTMLElement).innerText || element.textContent || '');
}

export function parseMetricText(text: string | null | undefined): string | undefined {
  const normalized = cleanText(text).replace(/,/g, '');
  const match = normalized.match(/\d+(?:\.\d+)?\s*[kKmMbB]?/);
  return match ? match[0].replace(/\s+/g, '') : undefined;
}
