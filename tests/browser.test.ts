import { describe, expect, it, vi } from 'vitest';

import { acquireBrowser, type BrowserDriver } from '../src/browser.js';

function fakePage() {
  return {
    goto: vi.fn().mockResolvedValue(undefined),
    waitForSelector: vi.fn().mockResolvedValue(undefined),
    waitForTimeout: vi.fn().mockResolvedValue(undefined),
    evaluate: vi.fn().mockResolvedValue({ promoted: 2, scrolls: 3 }),
    content: vi.fn().mockResolvedValue('<html><article>Rendered article</article></html>'),
    url: vi.fn().mockReturnValue('https://example.com/rendered'),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

function fakeContext(page = fakePage()) {
  return {
    newPage: vi.fn().mockResolvedValue(page),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

describe('acquireBrowser', () => {
  it('launches an isolated browser, hydrates the page, and closes owned resources', async () => {
    const page = fakePage();
    const context = fakeContext(page);
    const browser = {
      newContext: vi.fn().mockResolvedValue(context),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const driver: BrowserDriver = {
      launch: vi.fn().mockResolvedValue(browser),
      launchPersistentContext: vi.fn(),
      connectOverCDP: vi.fn(),
    };

    const result = await acquireBrowser('https://example.com/article', {
      timeoutMs: 5_000,
      headless: true,
      browserChannel: 'chrome',
      waitFor: 'article',
      waitMs: 25,
      maxScrolls: 5,
    }, driver);

    expect(result).toEqual({
      html: '<html><article>Rendered article</article></html>',
      finalUrl: 'https://example.com/rendered',
      strategy: 'browser',
    });
    expect(driver.launch).toHaveBeenCalledWith(expect.objectContaining({ headless: true, channel: 'chrome' }));
    expect(page.goto).toHaveBeenCalledWith('https://example.com/article', expect.objectContaining({
      waitUntil: 'domcontentloaded',
      timeout: 5_000,
    }));
    expect(page.waitForSelector).toHaveBeenCalledWith('article', { timeout: 5_000 });
    expect(page.waitForTimeout).toHaveBeenCalledWith(25);
    expect(page.evaluate).toHaveBeenCalledOnce();
    expect(page.close).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    expect(browser.close).toHaveBeenCalledOnce();
  });

  it('uses a dedicated persistent profile when requested', async () => {
    const context = fakeContext();
    const driver: BrowserDriver = {
      launch: vi.fn(),
      launchPersistentContext: vi.fn().mockResolvedValue(context),
      connectOverCDP: vi.fn(),
    };

    await acquireBrowser('https://example.com', {
      profile: '/profiles/webclip',
      headless: false,
      browserChannel: 'msedge',
    }, driver);

    expect(driver.launchPersistentContext).toHaveBeenCalledWith(
      '/profiles/webclip',
      expect.objectContaining({ headless: false, channel: 'msedge' }),
    );
    expect(driver.launch).not.toHaveBeenCalled();
    expect(context.close).toHaveBeenCalledOnce();
  });

  it('attaches over CDP without closing an existing browser context', async () => {
    const page = fakePage();
    const context = fakeContext(page);
    const browser = {
      contexts: vi.fn().mockReturnValue([context]),
      newContext: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const driver: BrowserDriver = {
      launch: vi.fn(),
      launchPersistentContext: vi.fn(),
      connectOverCDP: vi.fn().mockResolvedValue(browser),
    };

    await acquireBrowser('https://example.com/private', {
      cdpUrl: 'http://127.0.0.1:9222',
    }, driver);

    expect(driver.connectOverCDP).toHaveBeenCalledWith('http://127.0.0.1:9222', { timeout: 20_000 });
    expect(page.close).toHaveBeenCalledOnce();
    expect(context.close).not.toHaveBeenCalled();
    expect(browser.close).toHaveBeenCalledOnce();
  });

  it('returns actionable guidance when no browser executable is available', async () => {
    const driver: BrowserDriver = {
      launch: vi.fn().mockRejectedValue(new Error('Executable does not exist')),
      launchPersistentContext: vi.fn(),
      connectOverCDP: vi.fn(),
    };

    await expect(acquireBrowser('https://example.com', {}, driver)).rejects.toThrow(
      /Chrome.*--cdp-url/,
    );
  });
});
