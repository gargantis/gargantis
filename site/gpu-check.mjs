// Checks the GPU primitives in static/gpu/: opens static/gpu/check.html in a
// headless browser for each, all at once, and prints what they find. Rerun when
// anything there changes.
//
//   node site/gpu-check.mjs [--gpu] [browser] [primitive ...]
//
// It checks every primitive that has a -check.mjs file, or only those named.
// The browser is any Chromium: the one named, or $CHROME, or the newest that
// Playwright has installed (npx playwright install chromium). It draws in
// software, so this needs no GPU; --gpu lets it use the machine's own. To check
// another browser, serve site/static/ and open /gpu/check.html in it.

import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('static', import.meta.url));
const TYPES = { '.html': 'text/html', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.css': 'text/css' };
const IN_SOFTWARE = [
  '--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist',
];
const PATIENCE = 120_000;

const all = readdirSync(join(ROOT, 'gpu')).filter((name) => name.endsWith('-check.mjs')).map((name) => name.replace('-check.mjs', ''));
const args = process.argv.slice(2);
const useGpu = args.includes('--gpu');
const named = args.filter((arg) => all.includes(arg));
const browser = args.find((arg) => !arg.startsWith('--') && !named.includes(arg)) ?? process.env.CHROME ?? newestPlaywrightChromium();
if (!browser) {
  console.error('No browser found. Name one: node site/gpu-check.mjs /path/to/chrome');
  process.exit(2);
}

const awaited = new Map();  // where each page reports to, and what takes its report
const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (request.method === 'POST') {
    let body = '';
    for await (const chunk of request) body += chunk;
    response.end();
    awaited.get(path)?.(JSON.parse(body));
    return;
  }
  try {
    const body = await readFile(join(ROOT, path));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain; charset=utf-8' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const outcomes = await Promise.all((named.length ? named : all).map(check));
server.close();
server.closeAllConnections();
for (const { primitive, summary, results = [], error } of outcomes) {
  console.log(`${primitive}:`);
  for (const { name, problem, detail } of results) {
    console.log(problem ? `FAIL  ${name}\n      ${problem}` : `ok    ${name}${detail && ` (${detail})`}`);
  }
  console.log(error ? `The checks did not run: ${error.message}` : summary);
}
process.exitCode = outcomes.some(({ error }) => error) ? 2 : Number(outcomes.some(({ results }) => results.some(({ problem }) => problem)));

/** Check one primitive in a browser of its own. */
async function check(primitive) {
  const reportTo = `/report-${primitive}`;
  const report = new Promise((resolve) => { awaited.set(reportTo, resolve); });
  const profile = await mkdtemp(join(tmpdir(), 'gpu-check-'));
  const child = spawn(browser, [
    '--headless=new', `--user-data-dir=${profile}`, '--no-first-run', ...(useGpu ? ['--enable-unsafe-webgpu'] : IN_SOFTWARE),
    `http://localhost:${server.address().port}/gpu/check.html?only=${primitive}&report=${reportTo}`,
  ], { stdio: 'ignore' });
  const failure = new Promise((_, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => reject(new Error(`the browser stopped early, with code ${code}`)));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => reject(new Error(`stopped by ${signal}`)));
    setTimeout(() => reject(new Error(`no answer in ${PATIENCE / 1000} s`)), PATIENCE).unref();
  });
  try {
    return { primitive, ...await Promise.race([report, failure]) };
  } catch (error) {
    return { primitive, error };
  } finally {
    child.removeAllListeners('exit');
    const gone = new Promise((resolve) => { child.on('exit', resolve); });
    if (child.exitCode === null && child.kill()) await gone;
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

function newestPlaywrightChromium() {
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (!existsSync(cache)) return undefined;
  return readdirSync(cache)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))
    .map((name) => join(cache, name, 'chrome-linux64', 'chrome'))
    .find(existsSync);
}
