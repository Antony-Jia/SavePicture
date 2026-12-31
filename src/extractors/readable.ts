import type { SiteType } from '../types';
import { cleanText, innerTextOf, truncateText } from './utils';
import { extractAuthor, selectFocusedTweetArticle } from './twitter';

function textWithoutNoise(root: Element): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style, nav, footer, aside, iframe, noscript, svg, form, button').forEach((node) => node.remove());
  return (clone.innerText || clone.textContent || '').trim();
}

function githubReadable(seedDescription = ''): string {
  const embeddedOrDomAbout = innerTextOf(document.querySelector('[data-testid="repository-description"]') || document.querySelector('p.f4.my-3'));
  const about = embeddedOrDomAbout || seedDescription;
  const topics = Array.from(new Set(
    Array.from(document.querySelectorAll('a[href*="/topics/"], a[data-octo-click="topic_click"]'))
      .map((node) => cleanText(node.textContent))
      .filter(Boolean),
  )).slice(0, 12).join(', ');
  const readme = textWithoutNoise(document.querySelector('article.markdown-body') || document.createElement('div'));
  return [about, topics && `Topics: ${topics}`, readme].filter(Boolean).join('\n\n');
}

function twitterReadable(): string {
  const articles = Array.from(document.querySelectorAll('article[data-testid="tweet"], article'));
  const focused = selectFocusedTweetArticle();
  const startIndex = focused ? Math.max(0, articles.indexOf(focused)) : 0;
  const candidates = articles.slice(startIndex);
  const firstHandle = candidates[0] ? extractAuthor(candidates[0]).handle : '';
  return candidates
    .filter((article, index) => index === 0 || (firstHandle && extractAuthor(article).handle === firstHandle))
    .slice(0, 5)
    .map((article) => innerTextOf(article.querySelector('[data-testid="tweetText"]')))
    .filter(Boolean)
    .join('\n\n');
}

function genericReadable(): string {
  const semanticRoot =
    document.querySelector('article') ||
    document.querySelector('main') ||
    document.querySelector('[role="main"]');
  if (semanticRoot) return textWithoutNoise(semanticRoot);
  return document.body ? textWithoutNoise(document.body) : '';
}

export function extractReadableContent(siteType: SiteType, seedDescription = ''): string {
  const raw = siteType === 'github'
    ? githubReadable(seedDescription)
    : siteType === 'twitter'
      ? twitterReadable()
      : genericReadable();
  return truncateText(raw, 6000);
}
