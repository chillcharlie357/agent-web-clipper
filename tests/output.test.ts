import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { renderResult, writeOutput } from '../src/output.js';
import type { ClipResult } from '../src/types.js';

const temporaryDirectories: string[] = [];

function result(): ClipResult {
  return {
    requestedUrl: 'https://example.com/original',
    acquisition: {
      html: '<article>content</article>',
      finalUrl: 'https://example.com/final',
      strategy: 'browser',
    },
    document: {
      title: 'Quoted: title',
      author: 'Ada Lovelace',
      description: 'A useful article',
      domain: 'example.com',
      favicon: '',
      image: 'https://example.com/cover.jpg',
      language: 'en',
      published: '2026-07-20T10:00:00Z',
      site: 'Example Journal',
      wordCount: 42,
      markdown: '# Body\n\nUseful content.\n',
      schemaOrgData: { '@type': 'Article' },
      metaTags: [],
    },
    warnings: ['HTTP acquisition failed: HTTP 403'],
  };
}

afterEach(async () => {
  const { rm } = await import('node:fs/promises');
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {
    recursive: true,
    force: true,
  })));
});

describe('renderResult', () => {
  it('renders safe deterministic YAML frontmatter and Markdown', () => {
    const rendered = renderResult(result(), {
      format: 'markdown',
      frontmatter: true,
      now: () => new Date('2026-07-27T00:00:00.000Z'),
    });

    expect(rendered).toMatch(/^---\n/);
    expect(rendered).toContain('title: "Quoted: title"');
    expect(rendered).toContain('source: https://example.com/final');
    expect(rendered).toContain('clipped_at: 2026-07-27T00:00:00.000Z');
    expect(rendered).toContain('strategy: browser');
    expect(rendered).toMatch(/---\n\n# Body\n\nUseful content\.\n$/);
  });

  it('can render Markdown without frontmatter', () => {
    expect(renderResult(result(), {
      format: 'markdown',
      frontmatter: false,
      now: () => new Date(0),
    })).toBe('# Body\n\nUseful content.\n');
  });

  it('renders structured JSON without embedding acquired HTML', () => {
    const parsed = JSON.parse(renderResult(result(), {
      format: 'json',
      frontmatter: true,
      now: () => new Date('2026-07-27T00:00:00.000Z'),
    })) as Record<string, unknown>;

    expect(parsed).toMatchObject({
      source: 'https://example.com/final',
      strategy: 'browser',
      clippedAt: '2026-07-27T00:00:00.000Z',
      title: 'Quoted: title',
      content: '# Body\n\nUseful content.\n',
      warnings: ['HTTP acquisition failed: HTTP 403'],
    });
    expect(parsed).not.toHaveProperty('html');
  });
});

describe('writeOutput', () => {
  it('creates parent directories and atomically writes UTF-8 output', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webclip-output-'));
    temporaryDirectories.push(directory);
    const destination = join(directory, 'nested', 'article.md');

    await writeOutput(destination, 'Durable Markdown\n');

    expect(await readFile(destination, 'utf8')).toBe('Durable Markdown\n');
    expect((await stat(destination)).isFile()).toBe(true);
  });
});
