import { describe, expect, it } from 'vitest';

import { assessExtraction, plainTextLength } from '../src/quality.js';

describe('plainTextLength', () => {
  it('counts readable text without Markdown syntax', () => {
    expect(plainTextLength('# Hello **wide** [world](https://example.com)')).toBe(16);
  });
});

describe('assessExtraction', () => {
  it('rejects empty extracted content', () => {
    expect(assessExtraction('', '<html></html>', 200)).toEqual({
      acceptable: false,
      reason: 'extracted content is empty',
    });
  });

  it('rejects content below the configured plain-text threshold', () => {
    expect(assessExtraction('A short note.', '<article>A short note.</article>', 200)).toEqual({
      acceptable: false,
      reason: 'extracted content has 13 readable characters; minimum is 200',
    });
  });

  it.each([
    '<title>Just a moment...</title><p>Verify you are human</p>',
    '<h1>Access denied</h1><div>cf-chl-widget</div>',
    '<p>环境异常，请进行验证</p>',
  ])('rejects a browser challenge page even with enough extracted text', (html) => {
    const markdown = 'Apparently readable words. '.repeat(20);
    expect(assessExtraction(markdown, html, 200)).toMatchObject({
      acceptable: false,
      reason: expect.stringContaining('challenge'),
    });
  });

  it('accepts a normal article at or above the threshold', () => {
    const markdown = 'A useful article sentence. '.repeat(12);
    expect(assessExtraction(markdown, '<article><p>Useful</p></article>', 200)).toEqual({
      acceptable: true,
    });
  });

  it('allows intentionally short pages when the threshold is zero', () => {
    expect(assessExtraction('Tiny.', '<main>Tiny.</main>', 0)).toEqual({
      acceptable: true,
    });
  });
});
