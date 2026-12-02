/**
 * Real memory measurement of HUMANITY 2046 in a real browser (Chrome or Edge,
 * driven by puppeteer-core). Nothing is estimated:
 *  - JS heap, DOM nodes and listeners come from the DevTools protocol, after a forced GC;
 *  - renderer and GPU process memory come from the operating system
 *    (Windows: private working set via PowerShell; Linux: /proc; macOS: ps RSS).
 *
 * Usage:
 *   npm run build && npm run preview      (in another terminal)
 *   npm run measure                       (BASE_URL=http://localhost:4173 by default)
 * Options (env): BASE_URL, BROWSER_PATH, LOOPS (stress navigation loops, default 3), LITE=1
 * Output: a table on stdout, perf-results/summary.json and perf-results/raw-<timestamp>.json
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import puppeteer from 'puppeteer-core';

const run = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.BASE_URL ?? 'http://localhost:4173').replace(/\/$/, '');
const LOOPS = Number(process.env.LOOPS ?? 3);
const LIMIT_MB = 300;
const MB = 1024 * 1024;

const CANDIDATES = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const executablePath = CANDIDATES.find((p) => existsSync(p));
if (!executablePath) {
  console.error('No Chrome/Edge found. Set BROWSER_PATH to a Chromium-based browser.');
  process.exit(1);
}

const rooms = JSON.parse(await readFile(join(root, 'public', 'data', 'rooms.json'), 'utf8')).map((r) => `/salles/${r.id}`);
const ROUTES = ['/', ...rooms, '/musee-3d', '/aura', '/inventeur'];

/** Memory of one OS process in bytes, or null if it cannot be read. */
async function processBytes(pid) {
  try {
    if (process.platform === 'win32') {
      // Private working set: what Chrome's Task Manager shows as "Memory footprint" on Windows.
      const { stdout } = await run('powershell.exe', [
        '-NoProfile',
        '-Command',
        `(Get-CimInstance Win32_PerfFormattedData_PerfProc_Process -Filter "IDProcess=${pid}").WorkingSetPrivate`,
      ]);
      const v = Number(stdout.trim());
      return Number.isFinite(v) && v > 0 ? v : null;
    }
    if (process.platform === 'linux') {
      const s = await readFile(`/proc/${pid}/status`, 'utf8');
      const m = /VmRSS:\s+(\d+) kB/.exec(s);
      return m ? Number(m[1]) * 1024 : null;
    }
    const { stdout } = await run('ps', ['-o', 'rss=', '-p', String(pid)]);
    return Number(stdout.trim()) * 1024 || null;
  } catch {
    return null;
  }
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--enable-precise-memory-info', '--js-flags=--expose-gc', '--no-first-run', '--no-default-browser-check'],
  userDataDir: join(root, `.chrome-profile-measure`),
});

const page = await browser.newPage();
await page.setViewport({ width: 1366, height: 800 });
const cdp = await page.createCDPSession();
await cdp.send('Performance.enable');
const browserCdp = await browser.target().createCDPSession();

async function sample(step, route) {
  await cdp.send('HeapProfiler.collectGarbage');
  await new Promise((r) => setTimeout(r, 300));
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const { processInfo } = await browserCdp.send('SystemInfo.getProcessInfo');
  const renderers = processInfo.filter((p) => p.type === 'renderer');
  const gpu = processInfo.find((p) => p.type === 'GPU');
  const rendererBytes = (await Promise.all(renderers.map((p) => processBytes(p.id)))).filter((v) => v != null);
  const gpuBytes = gpu ? await processBytes(gpu.id) : null;
  const row = {
    step,
    route,
    jsHeapMB: +(m.JSHeapUsedSize / MB).toFixed(1),
    domNodes: m.Nodes,
    listeners: m.JSEventListeners,
    rendererMB: rendererBytes.length ? +(Math.max(...rendererBytes) / MB).toFixed(1) : null,
    gpuMB: gpuBytes != null ? +(gpuBytes / MB).toFixed(1) : null,
  };
  return row;
}

async function go(route) {
  // Client-side navigation, exactly like a visitor clicking a link (the router listens to popstate).
  await page.evaluate((r) => {
    history.pushState(null, '', r);
    dispatchEvent(new PopStateEvent('popstate'));
  }, route);
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 15000 }).catch(() => undefined);
  await new Promise((r) => setTimeout(r, 800)); // let the 3D scene render a few frames
}

const rows = [];
const query = process.env.LITE === '1' ? '?lite=1' : '?lite=0';
await page.goto(`${BASE}/${query}`, { waitUntil: 'networkidle0' });
rows.push(await sample('initial', '/'));
for (const r of ROUTES.slice(1)) {
  await go(r);
  rows.push(await sample('first visit', r));
}
for (let i = 1; i <= LOOPS; i++) {
  for (const r of ROUTES) await go(r);
  rows.push(await sample(`stress loop ${i}`, ROUTES[ROUTES.length - 1]));
}
await go('/');
rows.push(await sample('back home', '/'));

await browser.close();

console.table(rows);
const peak = (k) => Math.max(...rows.map((r) => r[k] ?? 0));
const summary = {
  date: new Date().toISOString(),
  browser: executablePath,
  baseUrl: BASE,
  lite: process.env.LITE === '1',
  limitMB: LIMIT_MB,
  peakRendererMB: peak('rendererMB'),
  peakGpuMB: peak('gpuMB'),
  peakJsHeapMB: peak('jsHeapMB'),
  peakTabMB: +Math.max(...rows.map((r) => (r.rendererMB ?? 0) + (r.gpuMB ?? 0))).toFixed(1),
  heapGrowthAfterStressMB: +(rows[rows.length - 1].jsHeapMB - rows[0].jsHeapMB).toFixed(1),
  rows,
};
summary.underLimit = summary.peakTabMB > 0 ? summary.peakTabMB < LIMIT_MB : null;
console.log(
  `\nPeak renderer ${summary.peakRendererMB} MB · GPU ${summary.peakGpuMB} MB · renderer+GPU ${summary.peakTabMB} MB` +
    ` (limit ${LIMIT_MB} MB) · JS heap growth after stress ${summary.heapGrowthAfterStressMB} MB`,
);

const out = join(root, 'perf-results');
await mkdir(out, { recursive: true });
await writeFile(join(out, `raw-${Date.now()}.json`), JSON.stringify(summary, null, 2));
await writeFile(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
