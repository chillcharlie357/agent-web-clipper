import { describe, expect, it } from 'vitest';

import { extractHtml } from '../src/extract.js';

const ARTICLE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <title>Example Article</title>
    <meta name="author" content="Ada Lovelace">
    <meta property="og:site_name" content="Example Journal">
    <meta property="article:published_time" content="2026-07-20T10:00:00Z">
  </head>
  <body>
    <nav>Navigation that should disappear</nav>
    <article>
      <h1>Example Article</h1>
      <p>${'A meaningful paragraph about reliable web clipping. '.repeat(8)}</p>
      <h2>Section</h2>
      <p>Read the <a href="/source">source material</a>.</p>
      <img src="/images/diagram.png" alt="Architecture diagram">
      <pre><code class="language-js">const answer = 42;</code></pre>
    </article>
  </body>
</html>`;

describe('extractHtml', () => {
  it('returns Markdown content and normalized metadata', async () => {
    const result = await extractHtml(ARTICLE_HTML, 'https://example.com/articles/clipper');

    expect(result.title).toBe('Example Article');
    expect(result.author).toBe('Ada Lovelace');
    expect(result.site).toBe('Example Journal');
    expect(result.published).toBe('2026-07-20T10:00:00Z');
    expect(result.language).toBe('en');
    expect(result.markdown).toContain('## Section');
    expect(result.markdown).toContain('[source material](https://example.com/source)');
    expect(result.markdown).toContain('![Architecture diagram](https://example.com/images/diagram.png)');
    expect(result.markdown).toContain('```js');
    expect(result.markdown).toContain('const answer = 42;');
    expect(result.markdown).not.toContain('Navigation that should disappear');
    expect(result.wordCount).toBeGreaterThan(20);
  });

  it('does not execute scripts in untrusted HTML', async () => {
    const html = ARTICLE_HTML.replace(
      '</article>',
      '<script>globalThis.__clipperScriptExecuted = true</script></article>',
    );

    await extractHtml(html, 'https://example.com/article');

    expect((globalThis as Record<string, unknown>).__clipperScriptExecuted).toBeUndefined();
  });

  it('rejects an invalid final URL', async () => {
    await expect(extractHtml(ARTICLE_HTML, 'file:///private/article')).rejects.toThrow(
      'Expected an http(s) page URL',
    );
  });
});
