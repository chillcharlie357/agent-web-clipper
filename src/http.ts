import type { AcquisitionResult, HttpAcquireOptions } from './types.js';

export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;

export class AcquisitionError extends Error {
  readonly retryableInBrowser: boolean;
  readonly statusCode?: number;

  constructor(message: string, options: { retryableInBrowser: boolean; statusCode?: number }) {
    super(message);
    this.name = 'AcquisitionError';
    this.retryableInBrowser = options.retryableInBrowser;
    if (options.statusCode !== undefined) this.statusCode = options.statusCode;
  }
}

function assertPageUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AcquisitionError(`Invalid page URL: ${value}`, { retryableInBrowser: false });
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AcquisitionError(`Only http(s) URLs can be clipped: ${value}`, {
      retryableInBrowser: false,
    });
  }
  return url;
}

async function readLimitedBody(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new AcquisitionError(`HTML response exceeds ${maxBytes} bytes`, {
          retryableInBrowser: false,
        });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(combined);
}

export async function acquireHttp(
  pageUrl: string,
  options: HttpAcquireOptions = {},
): Promise<AcquisitionResult> {
  const url = assertPageUrl(pageUrl);
  const timeoutMs = options.timeoutMs ?? 20_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        'accept-language': options.language
          ? `${options.language},en;q=0.8`
          : 'en-US,en;q=0.9',
        'cache-control': 'no-cache',
        'user-agent': options.userAgent ?? DEFAULT_USER_AGENT,
      },
    });

    if (!response.ok) {
      throw new AcquisitionError(`HTTP ${response.status} ${response.statusText}`.trim(), {
        retryableInBrowser: response.status === 401
          || response.status === 403
          || response.status === 407
          || response.status === 429
          || response.status >= 500,
        statusCode: response.status,
      });
    }

    const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
    if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      throw new AcquisitionError(`Expected HTML but received ${contentType.split(';')[0]}`, {
        retryableInBrowser: false,
        statusCode: response.status,
      });
    }

    const html = await readLimitedBody(response, options.maxBytes ?? DEFAULT_MAX_BYTES);
    return { html, finalUrl: response.url || url.href, strategy: 'http' };
  } catch (error) {
    if (error instanceof AcquisitionError) throw error;
    if (controller.signal.aborted) {
      throw new AcquisitionError(`HTTP request timed out after ${timeoutMs} ms`, {
        retryableInBrowser: true,
      });
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new AcquisitionError(`HTTP request failed: ${message}`, { retryableInBrowser: true });
  } finally {
    clearTimeout(timer);
  }
}
