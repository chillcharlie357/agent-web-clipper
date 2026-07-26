import { randomUUID } from 'node:crypto';
import { mkdir, rename, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import YAML from 'yaml';

import type { ClipResult } from './types.js';

export interface RenderOptions {
  format: 'markdown' | 'json';
  frontmatter: boolean;
  now: () => Date;
}

function metadata(result: ClipResult, clippedAt: string) {
  const document = result.document;
  return {
    title: document.title,
    ...(document.author ? { author: document.author } : {}),
    source: result.acquisition.finalUrl,
    ...(document.published ? { published: document.published } : {}),
    ...(document.site ? { site: document.site } : {}),
    ...(document.description ? { description: document.description } : {}),
    ...(document.image ? { image: document.image } : {}),
    ...(document.language ? { language: document.language } : {}),
    clipped_at: clippedAt,
    strategy: result.acquisition.strategy,
  };
}

export function renderResult(result: ClipResult, options: RenderOptions): string {
  const clippedAt = options.now().toISOString();
  if (options.format === 'json') {
    const document = result.document;
    return `${JSON.stringify({
      source: result.acquisition.finalUrl,
      requestedUrl: result.requestedUrl,
      strategy: result.acquisition.strategy,
      clippedAt,
      title: document.title,
      author: document.author,
      description: document.description,
      site: document.site,
      domain: document.domain,
      language: document.language,
      published: document.published,
      image: document.image,
      favicon: document.favicon,
      wordCount: document.wordCount,
      schemaOrgData: document.schemaOrgData,
      metaTags: document.metaTags,
      content: document.markdown,
      warnings: result.warnings,
      ...(document.debug ? { debug: document.debug } : {}),
    }, null, 2)}\n`;
  }

  const markdown = `${result.document.markdown.trim()}\n`;
  if (!options.frontmatter) return markdown;
  const frontmatter = YAML.stringify(metadata(result, clippedAt), { lineWidth: 0 }).trimEnd();
  return `---\n${frontmatter}\n---\n\n${markdown}`;
}

export async function writeOutput(destination: string, content: string): Promise<void> {
  const directory = dirname(destination);
  await mkdir(directory, { recursive: true });
  const temporary = join(directory, `.${basename(destination)}.${process.pid}.${randomUUID()}.tmp`);

  try {
    await writeFile(temporary, content, { encoding: 'utf8', mode: 0o600 });
    await rename(temporary, destination);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
}
