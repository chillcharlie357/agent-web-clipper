import { Defuddle } from 'defuddle/node';

import type { ExtractedDocument } from './types.js';

export interface ExtractOptions {
  debug?: boolean;
  language?: string;
}

function assertPageUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Expected an http(s) page URL, received: ${value}`);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Expected an http(s) page URL, received: ${value}`);
  }
  return url;
}

export async function extractHtml(
  html: string,
  pageUrl: string,
  options: ExtractOptions = {},
): Promise<ExtractedDocument> {
  const url = assertPageUrl(pageUrl).href;
  const response = await Defuddle(html, url, {
    markdown: true,
    useAsync: false,
    debug: options.debug ?? false,
    ...(options.language ? { language: options.language } : {}),
  });

  return {
    title: response.title ?? '',
    author: response.author ?? '',
    description: response.description ?? '',
    domain: response.domain ?? new URL(url).hostname,
    favicon: response.favicon ?? '',
    image: response.image ?? '',
    language: response.language ?? '',
    published: response.published ?? '',
    site: response.site ?? '',
    wordCount: response.wordCount ?? 0,
    markdown: response.contentMarkdown ?? response.content ?? '',
    schemaOrgData: response.schemaOrgData ?? null,
    metaTags: response.metaTags ?? [],
    ...(response.debug ? { debug: response.debug } : {}),
  };
}
