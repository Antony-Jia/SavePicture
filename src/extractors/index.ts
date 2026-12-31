import type { ExtractedPageData } from '../types';
import { extractGeneric } from './generic';
import { extractGitHub } from './github';
import { extractTwitter } from './twitter';
import { extractReadableContent } from './readable';

export function extractPageData(): ExtractedPageData {
  const data = extractGitHub() || extractTwitter() || extractGeneric();
  return {
    ...data,
    bodyText: extractReadableContent(data.siteType, data.description),
  };
}

(window as unknown as { __snapcardExtractPageData?: typeof extractPageData }).__snapcardExtractPageData = extractPageData;
