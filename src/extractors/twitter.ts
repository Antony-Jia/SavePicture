import type { ExtractedPageData } from '../types';
import { absoluteUrl, cleanText, extractFaviconUrl, firstMeta, innerTextOf, pageDomain, parseMetricText } from './utils';

function isTwitterHost(hostname: string): boolean {
  const host = hostname.replace(/^www\./, '').toLowerCase();
  return host === 'x.com' || host === 'twitter.com' || host.endsWith('.x.com') || host.endsWith('.twitter.com');
}

function isTwitterStatusPage(): boolean {
  return isTwitterHost(window.location.hostname) && /^\/[^/]+\/status\/\d+/.test(window.location.pathname);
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

function currentStatusId(): string {
  return window.location.pathname.match(/^\/[^/]+\/status\/(\d+)/)?.[1] || '';
}

function statusIdFromHref(href: string | null | undefined): string {
  if (!href) return '';
  try {
    const url = new URL(href, window.location.origin);
    if (!isTwitterHost(url.hostname)) return '';
    return url.pathname.match(/^\/(?:[^/]+|i)\/status\/(\d+)(?:\/(?:photo|video)\/\d+)?\/?$/)?.[1] || '';
  } catch {
    return '';
  }
}

function isEmbeddedTweetPart(article: Element, element: Element): boolean {
  if (element.closest('article') !== article) return true;
  return Boolean(element.closest('[data-testid="tweetText"], [data-testid="card.wrapper"], [data-testid="quoteTweet"], div[role="link"]'));
}

function ownedElements(article: Element, selector: string): Element[] {
  return Array.from(article.querySelectorAll(selector))
    .filter((element) => !isEmbeddedTweetPart(article, element));
}

function analyticsStatusId(link: Element): string {
  const href = link.getAttribute('href') || '';
  try {
    const url = new URL(href, window.location.origin);
    if (!/\/analytics\/?$/.test(url.pathname)) return '';
    return statusIdFromHref(`${url.origin}${url.pathname.replace(/\/analytics\/?$/, '')}`);
  } catch {
    return '';
  }
}

function articleMatchesStatus(article: Element, statusId: string): boolean {
  if (article.parentElement?.closest('article')) return false;
  const times = ownedElements(article, 'time');
  if (times.length !== 1) return false;

  const analyticsIds = ownedElements(article, 'a[href*="/analytics"]')
    .map((link) => analyticsStatusId(link))
    .filter(Boolean);
  if (analyticsIds.some((id) => id !== statusId)) return false;

  const permalink = times[0].closest('a[href]');
  if (permalink) return statusIdFromHref(permalink.getAttribute('href')) === statusId;

  return analyticsIds.includes(statusId);
}

export function selectFocusedTweetArticle(): Element | null {
  const articles = Array.from(document.querySelectorAll('article[data-testid="tweet"], article'));
  if (!articles.length) return null;

  const statusId = currentStatusId();
  if (statusId) {
    const matches = articles.filter((article) => articleMatchesStatus(article, statusId));
    if (matches.length) return matches[0];
  }
  return articles[0];
}

function metricFromButton(article: Element, selector: string): string | undefined {
  const button = article.querySelector(selector);
  return parseMetricText(button?.getAttribute('aria-label') || cleanText(button?.textContent));
}

export function extractTwitter(): ExtractedPageData | null {
  if (!isTwitterStatusPage()) return null;
  const article = selectFocusedTweetArticle();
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
      likes: metricFromButton(article, '[data-testid="like"], [data-testid="unlike"]') || parseMetricText(likesMatch?.[1]),
      retweets: metricFromButton(article, '[data-testid="retweet"], [data-testid="unretweet"]') || parseMetricText(retweetsMatch?.[1]),
    },
  };
}
