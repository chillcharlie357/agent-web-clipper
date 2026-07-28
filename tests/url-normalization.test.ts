import { describe, expect, it } from 'vitest';

import { normalizeUrl } from '../src/url-normalization.js';

describe('normalizeUrl', () => {
  it('uses the first matching registered strategy', () => {
    const calls: string[] = [];
    const strategies = [
      {
        matches: () => true,
        normalize: (url: URL) => {
          calls.push('first');
          url.searchParams.set('normalized', 'first');
          return url;
        },
      },
      {
        matches: () => true,
        normalize: (url: URL) => {
          calls.push('second');
          url.searchParams.set('normalized', 'second');
          return url;
        },
      },
    ];

    const original = new URL('https://example.com/article?source=share');
    const normalized = normalizeUrl(original, strategies);

    expect(normalized.href).toBe('https://example.com/article?source=share&normalized=first');
    expect(original.href).toBe('https://example.com/article?source=share');
    expect(calls).toEqual(['first']);
  });

  it('uses the registered WeChat strategy by default', () => {
    const original = new URL(
      'https://mp.weixin.qq.com/s?__biz=example%3D%3D&mid=123&idx=1&sn=abc&chksm=def&mpshare=1&sessionid=expired&exportkey=expired',
    );
    const normalized = normalizeUrl(original);

    expect(normalized.href).toBe(
      'https://mp.weixin.qq.com/s?__biz=example%3D%3D&mid=123&idx=1&sn=abc&chksm=def',
    );
    expect(original.searchParams.has('sessionid')).toBe(true);
  });
});
