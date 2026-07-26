import { describe, expect, it, vi } from 'vitest';

import { clipUrl } from '../src/clip.js';
import type { ClipError } from '../src/clip.js';
import { AcquisitionError } from '../src/http.js';
import type { AcquisitionResult, ExtractedDocument } from '../src/types.js';

function acquired(strategy: 'http' | 'browser', html = '<article>normal</article>'): AcquisitionResult {
  return { html, finalUrl: 'https://example.com/final', strategy };
}

function extracted(markdown = 'Useful article text. '.repeat(20)): ExtractedDocument {
  return {
    title: 'Useful article',
    author: '',
    description: '',
    domain: 'example.com',
    favicon: '',
    image: '',
    language: 'en',
    published: '',
    site: 'Example',
    wordCount: 60,
    markdown,
    schemaOrgData: null,
    metaTags: [],
  };
}

describe('clipUrl', () => {
  it('uses only HTTP when the explicit strategy is http', async () => {
    const acquireHttp = vi.fn().mockResolvedValue(acquired('http'));
    const acquireBrowser = vi.fn();

    const result = await clipUrl('https://example.com/article', { strategy: 'http' }, {
      acquireHttp,
      acquireBrowser,
      extractHtml: vi.fn().mockResolvedValue(extracted()),
    });

    expect(result.acquisition.strategy).toBe('http');
    expect(acquireBrowser).not.toHaveBeenCalled();
  });

  it('uses only the browser when the explicit strategy is browser', async () => {
    const acquireBrowser = vi.fn().mockResolvedValue(acquired('browser'));
    const acquireHttp = vi.fn();

    const result = await clipUrl('https://example.com/article', { strategy: 'browser' }, {
      acquireHttp,
      acquireBrowser,
      extractHtml: vi.fn().mockResolvedValue(extracted()),
    });

    expect(result.acquisition.strategy).toBe('browser');
    expect(acquireHttp).not.toHaveBeenCalled();
  });

  it('keeps an acceptable HTTP result in auto mode', async () => {
    const acquireBrowser = vi.fn();

    const result = await clipUrl('https://example.com/article', { strategy: 'auto' }, {
      acquireHttp: vi.fn().mockResolvedValue(acquired('http')),
      acquireBrowser,
      extractHtml: vi.fn().mockResolvedValue(extracted()),
    });

    expect(result.acquisition.strategy).toBe('http');
    expect(result.warnings).toEqual([]);
    expect(acquireBrowser).not.toHaveBeenCalled();
  });

  it('falls back to the browser when HTTP extraction is weak', async () => {
    const extractHtml = vi
      .fn()
      .mockResolvedValueOnce(extracted('Too short'))
      .mockResolvedValueOnce(extracted());

    const result = await clipUrl(
      'https://example.com/article',
      { strategy: 'auto', minContentLength: 200 },
      {
        acquireHttp: vi.fn().mockResolvedValue(acquired('http')),
        acquireBrowser: vi.fn().mockResolvedValue(acquired('browser')),
        extractHtml,
      },
    );

    expect(result.acquisition.strategy).toBe('browser');
    expect(result.warnings[0]).toContain('HTTP extraction was weak');
  });

  it('falls back to the browser when HTTP acquisition fails', async () => {
    const result = await clipUrl('https://example.com/article', { strategy: 'auto' }, {
      acquireHttp: vi.fn().mockRejectedValue(new Error('HTTP 403')),
      acquireBrowser: vi.fn().mockResolvedValue(acquired('browser')),
      extractHtml: vi.fn().mockResolvedValue(extracted()),
    });

    expect(result.acquisition.strategy).toBe('browser');
    expect(result.warnings).toEqual(['HTTP acquisition failed: HTTP 403']);
  });

  it('does not launch a browser for a non-retryable HTTP acquisition failure', async () => {
    const acquireBrowser = vi.fn();
    const failure = new AcquisitionError('HTTP 404 Not Found', {
      retryableInBrowser: false,
      statusCode: 404,
    });

    await expect(clipUrl('https://example.com/missing', { strategy: 'auto' }, {
      acquireHttp: vi.fn().mockRejectedValue(failure),
      acquireBrowser,
      extractHtml: vi.fn(),
    })).rejects.toBe(failure);

    expect(acquireBrowser).not.toHaveBeenCalled();
  });

  it('reports both attempt failures when auto mode cannot clip', async () => {
    await expect(clipUrl('https://example.com/article', { strategy: 'auto' }, {
      acquireHttp: vi.fn().mockRejectedValue(new Error('HTTP 403')),
      acquireBrowser: vi.fn().mockRejectedValue(new Error('browser executable missing')),
      extractHtml: vi.fn(),
    })).rejects.toEqual(expect.objectContaining<Partial<ClipError>>({
      name: 'ClipError',
      message: expect.stringContaining('HTTP 403'),
      attempts: [
        expect.stringContaining('HTTP 403'),
        expect.stringContaining('browser executable missing'),
      ],
    }));
  });
});
