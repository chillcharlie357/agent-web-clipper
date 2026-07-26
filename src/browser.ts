import { chromium } from 'playwright-core';

import { DEFAULT_USER_AGENT } from './http.js';
import { hydrateLazyContent } from './lazy-images.js';
import type { AcquisitionResult, BrowserAcquireOptions } from './types.js';

interface BrowserPage {
  goto(url: string, options: { waitUntil: 'domcontentloaded'; timeout: number }): Promise<unknown>;
  waitForSelector(selector: string, options: { timeout: number }): Promise<unknown>;
  waitForTimeout(milliseconds: number): Promise<void>;
  evaluate<Result, Argument>(fn: (argument: Argument) => Promise<Result>, argument: Argument): Promise<Result>;
  content(): Promise<string>;
  url(): string;
  close(): Promise<void>;
}

interface BrowserContext {
  newPage(): Promise<BrowserPage>;
  close(): Promise<void>;
}

interface ConnectedBrowser {
  newContext(options?: Record<string, unknown>): Promise<BrowserContext>;
  contexts?(): BrowserContext[];
  close(): Promise<void>;
}

export interface BrowserDriver {
  launch(options?: Record<string, unknown>): Promise<ConnectedBrowser>;
  launchPersistentContext(profile: string, options?: Record<string, unknown>): Promise<BrowserContext>;
  connectOverCDP(endpoint: string, options?: { timeout: number }): Promise<ConnectedBrowser>;
}

const defaultDriver = chromium as unknown as BrowserDriver;

function assertPageUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid page URL: ${value}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Only http(s) URLs can be clipped: ${value}`);
  }
  return url.href;
}

function contextOptions(options: BrowserAcquireOptions): Record<string, unknown> {
  return {
    userAgent: options.userAgent ?? DEFAULT_USER_AGENT,
    locale: options.language ?? 'en-US',
  };
}

function launchOptions(options: BrowserAcquireOptions): Record<string, unknown> {
  return {
    headless: options.headless ?? true,
    channel: options.browserChannel ?? 'chrome',
  };
}

function actionableBrowserError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  if (/executable.*(?:does not exist|not found)|failed to launch/i.test(message)) {
    return new Error(
      `Chrome/Chromium could not be launched. Install Chrome, choose --browser msedge, `
      + `or attach to a running browser with --cdp-url. Original error: ${message}`,
    );
  }
  return new Error(`Browser acquisition failed: ${message}`);
}

export async function acquireBrowser(
  pageUrl: string,
  options: BrowserAcquireOptions = {},
  driver: BrowserDriver = defaultDriver,
): Promise<AcquisitionResult> {
  const url = assertPageUrl(pageUrl);
  const timeout = options.timeoutMs ?? 20_000;
  let browser: ConnectedBrowser | undefined;
  let context: BrowserContext | undefined;
  let page: BrowserPage | undefined;
  let ownsContext = false;

  try {
    if (options.cdpUrl) {
      browser = await driver.connectOverCDP(options.cdpUrl, { timeout });
      context = browser.contexts?.()[0];
      if (!context) {
        context = await browser.newContext(contextOptions(options));
        ownsContext = true;
      }
    } else if (options.profile) {
      context = await driver.launchPersistentContext(options.profile, {
        ...launchOptions(options),
        ...contextOptions(options),
      });
      ownsContext = true;
    } else {
      browser = await driver.launch(launchOptions(options));
      context = await browser.newContext(contextOptions(options));
      ownsContext = true;
    }

    page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    if (options.waitFor) await page.waitForSelector(options.waitFor, { timeout });
    if ((options.waitMs ?? 0) > 0) await page.waitForTimeout(options.waitMs ?? 0);
    await page.evaluate(hydrateLazyContent, {
      scroll: options.scroll ?? true,
      maxScrolls: options.maxScrolls ?? 40,
      stepDelayMs: 120,
      imageTimeoutMs: Math.min(5_000, timeout),
    });

    return {
      html: await page.content(),
      finalUrl: page.url(),
      strategy: 'browser',
    };
  } catch (error) {
    throw actionableBrowserError(error);
  } finally {
    await page?.close().catch(() => undefined);
    if (ownsContext) await context?.close().catch(() => undefined);
    await browser?.close().catch(() => undefined);
  }
}
