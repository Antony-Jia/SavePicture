import type { ExtractedPageData } from '../types';
import { absoluteUrl, cleanText, extractFaviconUrl, firstMeta, innerTextOf, pageDomain, parseMetricText } from './utils';

function isTwitterStatusPage(): boolean {
  const host = window.location.hostname.replace(/^www\./, '');
  return (host === 'x.com' || host === 'twitter.com') && /^\/[^/]+\/status\/\d+/.test(window.location.pathname);
}

export function extractAuthor(article: Element): { name: string; handle: string } {
  const userBlock = article.querySelector('[data-testid="User-Name"]');
  const lines = (userBlock?.textContent || '')
    .split(/\n|(?=@)/)
    .map((part) => cleanText(part))
    .filter(Boolean);
  const spans = Array.from(userBlock?.querySelectorAll('span') || [])
    .map((span) => cleanText(span.textContent))
    .filter(Boolean);
  const candidates = [...lines, ...spans];
  const handle = candidates.find((part) => /^@[A-Za-z0-9_]+$/.test(part)) || '';
  const name = candidates.find((part) => part && !part.startsWith('@') && !/^[·•]$/.test(part)) || '';
  return { name, handle };
}

export function extractTwitter(): ExtractedPageData | null {
  if (!isTwitterStatusPage()) return null;
  const article = document.querySelector('article[data-testid="tweet"]') || document.querySelector('article');
  if (!article) return null;

  const { name, handle } = extractAuthor(article);
  const text = innerTextOf(article.querySelector('[data-testid="tweetText"]')) || firstMeta(['meta[property="og:description"]', 'meta[name="twitter:description"]']);
  if (!name || !handle) return null;

  const images = Array.from(article.querySelectorAll<HTMLImageElement>('img'));
  const avatar = images.find((img) => img.src.includes('profile_images'))?.src;
  const media = images.find((img) => img.src.includes('/media/'))?.src;
  const highResAvatar = avatar?.replace(/_normal(\.[^.?]+)/, '_400x400$1');
  const highResMedia = media?.replace(/([?&]name=)small\b/, '$1large');
  const time = article.querySelector('time');
  const socialText = cleanText(article.textContent);
  const likesMatch = socialText.match(/(\d+(?:\.\d+)?\s*[KMBkmb]?)\s*(?:Likes?|喜欢)/);
  const retweetsMatch = socialText.match(/(\d+(?:\.\d+)?\s*[KMBkmb]?)\s*(?:Reposts?|Retweets?|转帖)/);

  return {
    siteType: 'twitter',
    url: window.location.href,
    domain: pageDomain(),
    title: `${name} (${handle})`,
    description: text || '（媒体帖）',
    imageUrl: absoluteUrl(highResMedia || highResAvatar),
    avatarUrl: absoluteUrl(highResAvatar),
    mediaUrl: absoluteUrl(highResMedia),
    faviconUrl: extractFaviconUrl(),
    twitter: {
      authorName: name,
      authorHandle: handle,
      timestamp: time?.getAttribute('datetime') || cleanText(time?.textContent),
      likes: parseMetricText(likesMatch?.[1]),
      retweets: parseMetricText(retweetsMatch?.[1]),
    },
  };
}
