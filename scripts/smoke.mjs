import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fixture = await readFile(join(root, 'tests/fixtures/lazy-page.html'), 'utf8');
const server = createServer((request, response) => {
  if (request.url === '/images/diagram.svg') {
    response.writeHead(200, { 'content-type': 'image/svg+xml' });
    response.end('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><text x="20" y="40">lazy image</text></svg>');
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(fixture);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Smoke server did not bind to TCP');
const url = `http://127.0.0.1:${address.port}/article`;

try {
  const child = spawn(process.execPath, [
    join(root, 'dist/cli.js'),
    url,
    '--strategy', 'auto',
    '--browser', 'chrome',
    '--wait-for', 'article',
    '--no-frontmatter',
    '--timeout', '15000',
  ], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  const exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });

  if (exitCode !== 0) throw new Error(`Browser smoke failed (${exitCode}): ${stderr}`);
  if (!stdout.includes('## Rendered details')) throw new Error('Browser smoke missed rendered article content');
  const expectedImage = `![Lazy architecture](http://127.0.0.1:${address.port}/images/diagram.svg)`;
  if (!stdout.includes(expectedImage)) throw new Error(`Browser smoke missed hydrated image: ${stdout}`);
  if (stdout.includes('navigation must not appear')) throw new Error('Browser smoke retained navigation clutter');
  if (!stderr.includes('HTTP extraction was weak')) throw new Error(`Auto fallback warning missing: ${stderr}`);
  process.stdout.write(`Auto browser-fallback smoke passed for ${url}\n`);
} finally {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}
