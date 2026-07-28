import { mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { isDirectExecution, run, type CliIo } from '../src/cli.js';
import type { ClipResult } from '../src/types.js';

const temporaryDirectories: string[] = [];

function clipResult(): ClipResult {
  return {
    requestedUrl: 'https://example.com/article',
    acquisition: {
      html: '<article>content</article>',
      finalUrl: 'https://example.com/article',
      strategy: 'http',
    },
    document: {
      title: 'Example',
      author: '',
      description: '',
      domain: 'example.com',
      favicon: '',
      image: '',
      language: 'en',
      published: '',
      site: 'Example',
      wordCount: 20,
      markdown: '# Example\n\nContent.\n',
      schemaOrgData: null,
      metaTags: [],
    },
    warnings: [],
  };
}

function captureIo() {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io: CliIo = {
    stdout: (value) => stdout.push(value),
    stderr: (value) => stderr.push(value),
    now: () => new Date('2026-07-27T00:00:00.000Z'),
  };
  return { io, stdout, stderr };
}

afterEach(async () => {
  const { rm } = await import('node:fs/promises');
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {
    recursive: true,
    force: true,
  })));
});

describe('run', () => {
  it('recognizes npm bin symlinks as direct execution', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webclip-bin-'));
    temporaryDirectories.push(directory);
    const actual = join(directory, 'package', 'dist', 'cli.js');
    const link = join(directory, 'bin', 'webclip');
    const { mkdir } = await import('node:fs/promises');
    await mkdir(join(directory, 'package', 'dist'), { recursive: true });
    await mkdir(join(directory, 'bin'), { recursive: true });
    await writeFile(actual, '#!/usr/bin/env node\n');
    await symlink(actual, link);

    expect(isDirectExecution(pathToFileURL(actual).href, link)).toBe(true);
  });

  it('writes Markdown to clean stdout and passes clipping options', async () => {
    const { io, stdout, stderr } = captureIo();
    const clip = vi.fn().mockResolvedValue(clipResult());

    const exitCode = await run([
      'https://example.com/article',
      '--strategy', 'http',
      '--timeout', '1234',
      '--min-content-length', '0',
      '--no-frontmatter',
    ], io, { clip });

    expect(exitCode).toBe(0);
    expect(stdout.join('')).toBe('# Example\n\nContent.\n');
    expect(stderr).toEqual([]);
    expect(clip).toHaveBeenCalledWith('https://example.com/article', expect.objectContaining({
      strategy: 'http',
      timeoutMs: 1234,
      minContentLength: 0,
    }));
  });

  it('writes valid JSON to stdout', async () => {
    const { io, stdout } = captureIo();

    expect(await run(['https://example.com/article', '--json'], io, {
      clip: vi.fn().mockResolvedValue(clipResult()),
    })).toBe(0);

    expect(JSON.parse(stdout.join(''))).toMatchObject({ title: 'Example', strategy: 'http' });
  });

  it('removes volatile share parameters from WeChat article URLs', async () => {
    const { io } = captureIo();
    const clip = vi.fn().mockResolvedValue(clipResult());

    expect(await run([
      'https://mp.weixin.qq.com/s?__biz=example%3D%3D&mid=123&idx=1&sn=abc&chksm=def&mpshare=1&sessionid=expired&exportkey=expired&pass_ticket=expired&wx_header=3',
    ], io, { clip })).toBe(0);

    expect(clip).toHaveBeenCalledWith(
      'https://mp.weixin.qq.com/s?__biz=example%3D%3D&mid=123&idx=1&sn=abc&chksm=def',
      expect.any(Object),
    );
  });

  it('writes an output file and keeps stdout empty', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webclip-cli-'));
    temporaryDirectories.push(directory);
    const output = join(directory, 'article.md');
    const { io, stdout, stderr } = captureIo();

    expect(await run(['https://example.com/article', '--output', output], io, {
      clip: vi.fn().mockResolvedValue(clipResult()),
    })).toBe(0);

    expect(stdout).toEqual([]);
    expect(stderr.join('')).toContain(`Saved ${output}`);
    expect(await readFile(output, 'utf8')).toContain('# Example');
  });

  it('rejects conflicting profile and CDP options before clipping', async () => {
    const { io, stderr } = captureIo();
    const clip = vi.fn();

    expect(await run([
      'https://example.com/private',
      '--profile', './profile',
      '--cdp-url', 'http://127.0.0.1:9222',
    ], io, { clip })).toBe(2);

    expect(stderr.join('')).toContain('--profile and --cdp-url cannot be used together');
    expect(clip).not.toHaveBeenCalled();
  });

  it('rejects the Playwright-managed chromium channel', async () => {
    const { io, stderr } = captureIo();
    const clip = vi.fn().mockResolvedValue(clipResult());

    expect(await run([
      'https://example.com/article',
      '--browser', 'chromium',
    ], io, { clip })).toBe(2);

    expect(stderr.join('')).toContain('Allowed choices are chrome, msedge');
    expect(clip).not.toHaveBeenCalled();
  });

  it('returns a failure exit code and concise stderr on clipping errors', async () => {
    const { io, stdout, stderr } = captureIo();

    expect(await run(['https://example.com'], io, {
      clip: vi.fn().mockRejectedValue(new Error('both acquisition strategies failed')),
    })).toBe(1);

    expect(stdout).toEqual([]);
    expect(stderr.join('')).toBe('Error: both acquisition strategies failed\n');
  });
});
