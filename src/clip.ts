import { AcquisitionError, acquireHttp as defaultAcquireHttp } from './http.js';
import { acquireBrowser as defaultAcquireBrowser } from './browser.js';
import { extractHtml as defaultExtractHtml } from './extract.js';
import { assessExtraction } from './quality.js';
import type {
  AcquisitionResult,
  BrowserAcquireOptions,
  ClipDependencies,
  ClipOptions,
  ClipResult,
  ExtractedDocument,
} from './types.js';

export class ClipError extends Error {
  readonly attempts: string[];

  constructor(message: string, attempts: string[]) {
    super(message);
    this.name = 'ClipError';
    this.attempts = attempts;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const defaults: ClipDependencies = {
  acquireHttp: defaultAcquireHttp,
  acquireBrowser: defaultAcquireBrowser,
  extractHtml: defaultExtractHtml,
};

async function extractAcquisition(
  acquisition: AcquisitionResult,
  options: ClipOptions,
  dependencies: ClipDependencies,
): Promise<ExtractedDocument> {
  return dependencies.extractHtml(acquisition.html, acquisition.finalUrl, {
    debug: options.debug ?? false,
    ...(options.language ? { language: options.language } : {}),
  });
}

function browserOptions(options: ClipOptions): BrowserAcquireOptions {
  return {
    ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
    ...(options.userAgent ? { userAgent: options.userAgent } : {}),
    ...(options.language ? { language: options.language } : {}),
    ...(options.headless !== undefined ? { headless: options.headless } : {}),
    ...(options.browserChannel ? { browserChannel: options.browserChannel } : {}),
    ...(options.profile ? { profile: options.profile } : {}),
    ...(options.cdpUrl ? { cdpUrl: options.cdpUrl } : {}),
    ...(options.waitFor ? { waitFor: options.waitFor } : {}),
    ...(options.waitMs !== undefined ? { waitMs: options.waitMs } : {}),
    ...(options.maxScrolls !== undefined ? { maxScrolls: options.maxScrolls } : {}),
    ...(options.scroll !== undefined ? { scroll: options.scroll } : {}),
  };
}

export async function clipUrl(
  pageUrl: string,
  options: ClipOptions = {},
  dependencyOverrides: Partial<ClipDependencies> = {},
): Promise<ClipResult> {
  const dependencies = { ...defaults, ...dependencyOverrides };
  const strategy = options.strategy ?? 'auto';
  const minContentLength = options.minContentLength ?? 200;
  const warnings: string[] = [];

  if (strategy === 'http') {
    const acquisition = await dependencies.acquireHttp(pageUrl, options);
    const document = await extractAcquisition(acquisition, options, dependencies);
    const quality = assessExtraction(document.markdown, acquisition.html, minContentLength);
    if (!quality.acceptable && quality.reason) warnings.push(`HTTP extraction was weak: ${quality.reason}`);
    return { requestedUrl: pageUrl, acquisition, document, warnings };
  }

  if (strategy === 'browser') {
    const acquisition = await dependencies.acquireBrowser(pageUrl, browserOptions(options));
    const document = await extractAcquisition(acquisition, options, dependencies);
    const quality = assessExtraction(document.markdown, acquisition.html, minContentLength);
    if (!quality.acceptable && quality.reason) warnings.push(`Browser extraction was weak: ${quality.reason}`);
    return { requestedUrl: pageUrl, acquisition, document, warnings };
  }

  const attempts: string[] = [];
  try {
    const acquisition = await dependencies.acquireHttp(pageUrl, options);
    const document = await extractAcquisition(acquisition, options, dependencies);
    const quality = assessExtraction(document.markdown, acquisition.html, minContentLength);
    if (quality.acceptable) return { requestedUrl: pageUrl, acquisition, document, warnings };
    const reason = quality.reason ?? 'unknown quality issue';
    warnings.push(`HTTP extraction was weak: ${reason}`);
    attempts.push(`HTTP extraction was weak: ${reason}`);
  } catch (error) {
    if (error instanceof AcquisitionError && !error.retryableInBrowser) throw error;
    const warning = `HTTP acquisition failed: ${messageOf(error)}`;
    warnings.push(warning);
    attempts.push(warning);
  }

  try {
    const acquisition = await dependencies.acquireBrowser(pageUrl, browserOptions(options));
    const document = await extractAcquisition(acquisition, options, dependencies);
    const quality = assessExtraction(document.markdown, acquisition.html, minContentLength);
    if (!quality.acceptable) {
      throw new Error(`browser extraction was weak: ${quality.reason ?? 'unknown quality issue'}`);
    }
    return { requestedUrl: pageUrl, acquisition, document, warnings };
  } catch (error) {
    attempts.push(`Browser acquisition failed: ${messageOf(error)}`);
    throw new ClipError(`Unable to clip ${pageUrl}. ${attempts.join('; ')}`, attempts);
  }
}
