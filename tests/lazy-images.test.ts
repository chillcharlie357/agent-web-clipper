import { parseHTML } from 'linkedom';
import { afterEach, describe, expect, it } from 'vitest';

import { hydrateLazyContent } from '../src/lazy-images.js';

const originalDocument = globalThis.document;
const originalWindow = globalThis.window;

afterEach(() => {
  Object.assign(globalThis, { document: originalDocument, window: originalWindow });
});

describe('hydrateLazyContent', () => {
  it('promotes common lazy image and source attributes before serialization', async () => {
    const { document, window } = parseHTML(`
      <html><body>
        <img id="wechat" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP" data-src="https://img.example/wechat.jpg">
        <img id="original" data-original="/photos/original.png">
        <picture>
          <source id="responsive" data-srcset="small.jpg 1x, large.jpg 2x">
          <img src="placeholder.gif" data-lazy-src="fallback.jpg">
        </picture>
      </body></html>
    `);
    Object.assign(globalThis, { document, window });

    const result = await hydrateLazyContent({
      scroll: false,
      maxScrolls: 0,
      stepDelayMs: 0,
      imageTimeoutMs: 0,
    });

    expect(document.querySelector('#wechat')?.getAttribute('src')).toBe('https://img.example/wechat.jpg');
    expect(document.querySelector('#original')?.getAttribute('src')).toBe('/photos/original.png');
    expect(document.querySelector('#responsive')?.getAttribute('srcset')).toBe(
      'small.jpg 1x, large.jpg 2x',
    );
    expect(Array.from(document.querySelectorAll('img')).every((image) => image.loading === 'eager')).toBe(true);
    expect(result.promoted).toBe(4);
    expect(result.scrolls).toBe(0);
  });

  it('does not replace an already loaded real image URL', async () => {
    const { document, window } = parseHTML(
      '<html><body><img src="https://img.example/real.jpg" data-src="https://img.example/stale.jpg"></body></html>',
    );
    Object.assign(globalThis, { document, window });

    await hydrateLazyContent({ scroll: false, maxScrolls: 0, stepDelayMs: 0, imageTimeoutMs: 0 });

    expect(document.querySelector('img')?.getAttribute('src')).toBe('https://img.example/real.jpg');
  });
});
