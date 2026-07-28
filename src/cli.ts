import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  Command,
  CommanderError,
  InvalidArgumentError,
  Option,
} from 'commander';

import { clipUrl } from './clip.js';
import { renderResult, writeOutput } from './output.js';
import type { ClipOptions, ClipResult, RequestedStrategy } from './types.js';

export interface CliIo {
  stdout(value: string): void;
  stderr(value: string): void;
  now(): Date;
}

export interface CliDependencies {
  clip(url: string, options: ClipOptions): Promise<ClipResult>;
  write(destination: string, content: string): Promise<void>;
}

const defaultIo: CliIo = {
  stdout: (value) => process.stdout.write(value),
  stderr: (value) => process.stderr.write(value),
  now: () => new Date(),
};

const defaultDependencies: CliDependencies = { clip: clipUrl, write: writeOutput };

function integer(value: string, minimum: number, label: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum) {
    throw new InvalidArgumentError(`${label} must be an integer greater than or equal to ${minimum}`);
  }
  return parsed;
}

function positiveInteger(value: string): number {
  return integer(value, 1, 'value');
}

function nonNegativeInteger(value: string): number {
  return integer(value, 0, 'value');
}

const weChatArticleIdentityParameters = new Set(['__biz', 'mid', 'idx', 'sn', 'chksm']);

function normalizePageUrl(url: URL): URL {
  const isWeChatArticle = url.hostname === 'mp.weixin.qq.com'
    && (url.pathname === '/s' || url.pathname === '/s/')
    && ['__biz', 'mid', 'idx', 'sn'].every((parameter) => url.searchParams.has(parameter));
  if (!isWeChatArticle) return url;

  for (const parameter of [...url.searchParams.keys()]) {
    if (!weChatArticleIdentityParameters.has(parameter)) url.searchParams.delete(parameter);
  }
  return url;
}

interface ParsedOptions {
  strategy: RequestedStrategy;
  output?: string;
  json: boolean;
  frontmatter: boolean;
  timeout: number;
  minContentLength: number;
  userAgent?: string;
  language?: string;
  headed: boolean;
  browser: 'chrome' | 'msedge';
  profile?: string;
  cdpUrl?: string;
  waitFor?: string;
  waitMs: number;
  maxScrolls: number;
  scroll: boolean;
  debug: boolean;
}

function createProgram(io: CliIo): Command {
  const program = new Command();
  return program
    .name('webclip')
    .description('Clip a web page to durable Markdown with automatic real-browser fallback')
    .version('0.1.3')
    .argument('<url>', 'http(s) URL to clip')
    .addOption(new Option('--strategy <strategy>', 'acquisition strategy')
      .choices(['auto', 'http', 'browser'])
      .default('auto'))
    .option('-o, --output <path>', 'write output to a file instead of stdout')
    .option('-j, --json', 'emit structured JSON instead of Markdown', false)
    .option('--no-frontmatter', 'omit YAML frontmatter from Markdown')
    .option('--timeout <milliseconds>', 'per-acquisition timeout', positiveInteger, 20_000)
    .option('--min-content-length <characters>', 'minimum readable characters in auto mode', nonNegativeInteger, 200)
    .option('--user-agent <value>', 'override the browser user agent')
    .option('--language <code>', 'preferred BCP 47 language, for example zh-CN')
    .option('--headed', 'show the browser window for interactive challenges', false)
    .addOption(new Option('--browser <channel>', 'installed Chrome or Edge channel')
      .choices(['chrome', 'msedge'])
      .default('chrome'))
    .option('--profile <directory>', 'dedicated persistent browser profile directory')
    .option('--cdp-url <url>', 'attach to an already-running Chromium remote-debugging endpoint')
    .option('--wait-for <selector>', 'wait for a CSS selector before clipping')
    .option('--wait-ms <milliseconds>', 'additional wait after navigation', nonNegativeInteger, 0)
    .option('--max-scrolls <count>', 'maximum lazy-loading scroll passes', nonNegativeInteger, 40)
    .option('--no-scroll', 'disable lazy-loading scroll passes')
    .option('--debug', 'include extractor diagnostics in JSON output', false)
    .exitOverride()
    .configureOutput({
      writeOut: (value) => io.stdout(value),
      writeErr: (value) => io.stderr(value),
    });
}

export async function run(
  argv: string[],
  io: CliIo = defaultIo,
  dependencyOverrides: Partial<CliDependencies> = {},
): Promise<number> {
  const dependencies = { ...defaultDependencies, ...dependencyOverrides };
  const program = createProgram(io);

  try {
    await program.parseAsync(argv, { from: 'user' });
    const pageUrl = program.args[0] ?? '';
    const parsed = program.opts<ParsedOptions>();
    if (parsed.profile && parsed.cdpUrl) {
      io.stderr('Error: --profile and --cdp-url cannot be used together\n');
      return 2;
    }

    let url: URL;
    try {
      url = new URL(pageUrl);
    } catch {
      io.stderr(`Error: invalid URL: ${pageUrl}\n`);
      return 2;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      io.stderr(`Error: only http(s) URLs can be clipped: ${pageUrl}\n`);
      return 2;
    }
    url = normalizePageUrl(url);

    const result = await dependencies.clip(url.href, {
      strategy: parsed.strategy,
      timeoutMs: parsed.timeout,
      minContentLength: parsed.minContentLength,
      headless: !parsed.headed,
      browserChannel: parsed.browser,
      waitMs: parsed.waitMs,
      maxScrolls: parsed.maxScrolls,
      scroll: parsed.scroll,
      debug: parsed.debug,
      ...(parsed.userAgent ? { userAgent: parsed.userAgent } : {}),
      ...(parsed.language ? { language: parsed.language } : {}),
      ...(parsed.profile ? { profile: parsed.profile } : {}),
      ...(parsed.cdpUrl ? { cdpUrl: parsed.cdpUrl } : {}),
      ...(parsed.waitFor ? { waitFor: parsed.waitFor } : {}),
    });
    const content = renderResult(result, {
      format: parsed.json ? 'json' : 'markdown',
      frontmatter: parsed.frontmatter,
      now: io.now,
    });

    for (const warning of result.warnings) io.stderr(`Warning: ${warning}\n`);
    if (parsed.output) {
      await dependencies.write(parsed.output, content);
      io.stderr(`Saved ${parsed.output}\n`);
    } else {
      io.stdout(content);
    }
    return 0;
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode === 0 ? 0 : 2;
    const message = error instanceof Error ? error.message : String(error);
    io.stderr(`Error: ${message}\n`);
    return 1;
  }
}

export function isDirectExecution(moduleUrl: string, executablePath: string | undefined): boolean {
  if (!executablePath) return false;
  try {
    const modulePath = realpathSync(fileURLToPath(moduleUrl));
    const entryPath = realpathSync(executablePath);
    return modulePath === entryPath;
  } catch {
    return moduleUrl === pathToFileURL(executablePath).href;
  }
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  process.exitCode = await run(process.argv.slice(2));
}
