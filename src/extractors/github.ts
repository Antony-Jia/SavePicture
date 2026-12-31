import type { ExtractedPageData, LanguageBarItem } from '../types';
import {
  cleanText,
  extractFaviconUrl,
  firstMeta,
  innerTextOf,
  pageDomain,
  parseMetricText,
} from './utils';

const RESERVED_SEGMENTS = new Set([
  'settings',
  'notifications',
  'explore',
  'topics',
  'trending',
  'marketplace',
  'pricing',
  'features',
  'login',
  'signup',
  'orgs',
  'users',
  'search',
  'new',
]);

function repositoryPath(): { owner: string; repo: string } | null {
  const segments = window.location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (segments.length < 2) return null;
  const [owner, repo] = segments;
  if (!owner || !repo || RESERVED_SEGMENTS.has(owner.toLowerCase())) return null;
  if (repo.endsWith('.git')) return { owner, repo: repo.slice(0, -4) };
  return { owner, repo };
}


type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : undefined;
}

function embeddedAppData(): JsonObject | undefined {
  const script = document.querySelector<HTMLScriptElement>('script[type="application/json"][data-target="react-app.embeddedData"]');
  if (!script?.textContent) return undefined;
  try {
    return JSON.parse(script.textContent) as JsonObject;
  } catch {
    return undefined;
  }
}

function sidebarAboutData(): JsonObject | undefined {
  const root = embeddedAppData();
  const payload = asObject(root?.payload);
  const direct = asObject(payload?.sidebarAbout);
  if (direct) return direct;
  const route = asObject(payload?.codeViewRepoRoute);
  const overview = asObject(route?.overview);
  return asObject(overview?.sidebarAboutData);
}

function formatCompactCount(value: number): string | undefined {
  if (!Number.isFinite(value) || value < 0) return undefined;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(Math.round(value));
}

function numericField(object: JsonObject | undefined, key: string): string | undefined {
  const value = object?.[key];
  return typeof value === 'number' ? formatCompactCount(value) : undefined;
}

function findIssueCount(value: unknown, depth = 0): string | undefined {
  if (depth > 24 || !value) return undefined;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findIssueCount(item, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  if (typeof value !== 'object') return undefined;
  const object = value as JsonObject;
  if (object.id === 'issues' && typeof object.count === 'number') {
    return formatCompactCount(object.count);
  }
  for (const child of Object.values(object)) {
    const found = findIssueCount(child, depth + 1);
    if (found) return found;
  }
  return undefined;
}

function embeddedIssueCount(): string | undefined {
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="application/json"]')).slice(0, 24);
  for (const script of scripts) {
    if (!script.textContent?.includes('"id":"issues"')) continue;
    try {
      const found = findIssueCount(JSON.parse(script.textContent));
      if (found) return found;
    } catch {
      // Try the next embedded JSON payload.
    }
  }
  return undefined;
}

function embeddedOwnerAvatar(owner: string): string {
  const sidebar = sidebarAboutData();
  const repoObject = asObject(sidebar?.repo);
  const embedded = repoObject?.ownerAvatarUrl;
  if (typeof embedded === 'string' && embedded) return embedded.replace(/([?&]s=)\d+/, '$1256');
  return `https://github.com/${encodeURIComponent(owner)}.png`;
}

function extractCount(suffix: string): string | undefined {
  const anchor = document.querySelector<HTMLAnchorElement>(`a[href$="${suffix}"]`);
  if (!anchor) return undefined;
  const preferred = anchor.querySelector('strong, .Counter, [data-view-component="true"]');
  return parseMetricText(preferred?.textContent) || parseMetricText(anchor.textContent);
}

function extractLanguages(): LanguageBarItem[] | undefined {
  const items = Array.from(document.querySelectorAll<HTMLElement>('.Progress-item'))
    .map((item) => {
      const label = item.getAttribute('aria-label') || item.getAttribute('title') || '';
      const name = cleanText(label.replace(/\d+(?:\.\d+)?%/, '')) || 'Unknown';
      const widthMatch = (item.style.width || '').match(/[\d.]+/);
      const labelMatch = label.match(/([\d.]+)%/);
      const percentage = widthMatch
        ? Number.parseFloat(widthMatch[0])
        : labelMatch
          ? Number.parseFloat(labelMatch[1])
          : 0;
      const color = item.style.backgroundColor || window.getComputedStyle(item).backgroundColor;
      return { name, color, percentage };
    })
    .filter((item) => item.percentage > 0 && item.color);

  if (!items.length) return undefined;
  const total = items.reduce((sum, item) => sum + item.percentage, 0);
  if (total > 0 && Math.abs(total - 100) > 2) {
    return items.map((item) => ({ ...item, percentage: (item.percentage / total) * 100 }));
  }
  return items;
}

function extractDescription(repo: string): string {
  const embeddedDescription = sidebarAboutData()?.description;
  if (typeof embeddedDescription === 'string' && embeddedDescription.trim()) return embeddedDescription.trim();
  const domDescription = innerTextOf(
    document.querySelector('[data-testid="repository-description"]') ||
      document.querySelector('p.f4.my-3') ||
      document.querySelector('[class*="repository-description"]'),
  );
  if (domDescription) return domDescription;

  const metaDescription = firstMeta(['meta[property="og:description"]', 'meta[name="description"]']);
  return metaDescription
    .replace(new RegExp(`^${repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[-–—:]\\s*`, 'i'), '')
    .replace(/Contribute to .* development by creating an account on GitHub\.?/i, '')
    .trim();
}

export function extractGitHub(): ExtractedPageData | null {
  if (window.location.hostname !== 'github.com') return null;
  const path = repositoryPath();
  if (!path) return null;

  const { owner, repo } = path;
  const ogTitle = firstMeta(['meta[property="og:title"]']);
  const titleMatch = ogTitle.match(/^([^/\s]+\/[^:\s]+)/);
  const title = titleMatch?.[1] || `${owner}/${repo}`;

  return {
    siteType: 'github',
    url: window.location.href,
    domain: pageDomain(),
    title,
    description: extractDescription(repo),
    imageUrl: embeddedOwnerAvatar(owner),
    faviconUrl: extractFaviconUrl(),
    github: {
      owner,
      repo,
      stars: extractCount('/stargazers') || numericField(sidebarAboutData(), 'stargazerCount'),
      forks: extractCount('/forks') || numericField(sidebarAboutData(), 'forksCount'),
      issues: extractCount('/issues') || embeddedIssueCount(),
      contributors: extractCount('/graphs/contributors') || extractCount('/contributors'),
      languages: extractLanguages(),
    },
  };
}
