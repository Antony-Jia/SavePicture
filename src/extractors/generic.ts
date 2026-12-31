import type { ExtractedPageData } from '../types';
import { absoluteUrl, extractFaviconUrl, firstMeta, pageDomain } from './utils';

export function extractGeneric(): ExtractedPageData {
  const title =
    firstMeta([
      'meta[property="og:title"]',
      'meta[name="twitter:title"]',
    ]) || document.title.trim() || pageDomain();

  const description = firstMeta([
    'meta[property="og:description"]',
    'meta[name="description"]',
    'meta[name="twitter:description"]',
  ]);

  const imageUrl = absoluteUrl(firstMeta([
    'meta[property="og:image"]',
    'meta[property="og:image:url"]',
    'meta[name="twitter:image"]',
    'meta[name="twitter:image:src"]',
  ]));

  return {
    siteType: 'generic',
    url: window.location.href,
    domain: pageDomain(),
    title,
    description,
    imageUrl,
    faviconUrl: extractFaviconUrl(),
  };
}
