import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { AcquisitionError, acquireHttp } from '../src/http.js';

const servers: Server[] = [];

async function serve(
  handler: RequestListener,
): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }),
  };
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => {
    server.close(() => resolve());
  })));
});

describe('acquireHttp', () => {
  it('follows redirects and sends browser-like request headers', async () => {
    let seenAgent = '';
    let seenLanguage = '';
    const server = await serve((request, response) => {
      if (request.url === '/start') {
        response.writeHead(302, { location: '/article' }).end();
        return;
      }
      seenAgent = request.headers['user-agent'] ?? '';
      seenLanguage = request.headers['accept-language'] ?? '';
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end('<html><article>Redirected article</article></html>');
    });

    const result = await acquireHttp(`${server.baseUrl}/start`, {
      timeoutMs: 1_000,
      userAgent: 'ClipperBrowser/1.0',
      language: 'zh-CN',
    });

    expect(result.strategy).toBe('http');
    expect(result.finalUrl).toBe(`${server.baseUrl}/article`);
    expect(result.html).toContain('Redirected article');
    expect(seenAgent).toBe('ClipperBrowser/1.0');
    expect(seenLanguage).toContain('zh-CN');
  });

  it('marks anti-bot and server statuses as browser-fallback candidates', async () => {
    const server = await serve((_request, response) => {
      response.writeHead(403, { 'content-type': 'text/html' }).end('Forbidden');
    });

    await expect(acquireHttp(server.baseUrl, { timeoutMs: 1_000 })).rejects.toMatchObject({
      name: 'AcquisitionError',
      retryableInBrowser: true,
      statusCode: 403,
    });
  });

  it('rejects non-HTML responses', async () => {
    const server = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"value":1}');
    });

    await expect(acquireHttp(server.baseUrl, { timeoutMs: 1_000 })).rejects.toThrow(
      'Expected HTML but received application/json',
    );
  });

  it('aborts a request after the configured timeout', async () => {
    const server = await serve((_request, response) => {
      setTimeout(() => response.end('<html>late</html>'), 200);
    });

    await expect(acquireHttp(server.baseUrl, { timeoutMs: 20 })).rejects.toMatchObject({
      name: 'AcquisitionError',
      retryableInBrowser: true,
    });
  });

  it('rejects a response larger than the configured limit', async () => {
    const server = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end(`<html>${'x'.repeat(200)}</html>`);
    });

    await expect(acquireHttp(server.baseUrl, { timeoutMs: 1_000, maxBytes: 100 })).rejects.toBeInstanceOf(
      AcquisitionError,
    );
  });
});
