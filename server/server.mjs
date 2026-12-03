/**
 * AURA backend + production static server. No framework: node:http only.
 *
 *   POST /api/aura   { question: string, lang: 'fr' | 'en' }  ->  { answer, sources }
 *   GET  /api/health
 *   GET  /*          files from dist/ with COOP/COEP headers and SPA fallback
 *
 * The API key is read from the environment (or .env) on the server only; it is
 * never sent to the browser. Run: npm run build && npm run api
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize as normPath, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_BODY, answerAura, getModel, getProvider, rateLimited } from './aura-core.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile(join(root, '.env'));
} catch {
  /* no .env file: use the process environment */
}

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '127.0.0.1';
const DIST = join(root, 'dist');

/* ---------------- HTTP helpers ---------------- */
const SECURITY_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    ...(isJson ? { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } : {}),
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('Body too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleAura(req, res) {
  if (rateLimited(req.socket.remoteAddress ?? 'unknown')) return send(res, 429, { error: 'Too many requests' });
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (e) {
    return send(res, e.status ?? 400, { error: e.status ? e.message : 'Invalid JSON' });
  }
  const { status, body } = await answerAura(payload);
  return send(res, status, body);
}

/* ---------------- static files (production) ---------------- */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

async function serveStatic(req, res) {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send(res, 400, 'Bad request', { 'Content-Type': 'text/plain' });
  }
  const file = normPath(join(DIST, path));
  if (file !== DIST && !file.startsWith(DIST + sep)) return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
  let target = file;
  try {
    if (!(await stat(target)).isFile()) throw new Error('dir');
  } catch {
    // Unknown data/asset files are real 404s; anything else is an SPA route.
    if (/^\/(assets|data|img)\//.test(path)) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    target = join(DIST, 'index.html');
  }
  try {
    const body = await readFile(target);
    const hashed = target.includes(`${sep}assets${sep}`);
    send(res, 200, body, {
      'Content-Type': TYPES[extname(target)] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
  } catch {
    send(res, 404, 'Run "npm run build" first.', { 'Content-Type': 'text/plain' });
  }
}

/* ---------------- server ---------------- */
createServer((req, res) => {
  const url = req.url ?? '/';
  if (url === '/api/aura' && req.method === 'POST') return void handleAura(req, res);
  if (url === '/api/health') return send(res, 200, { ok: true, provider: getProvider(), model: getModel() });
  if (url.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
  return void serveStatic(req, res);
}).listen(PORT, HOST, () => {
  console.log(`AURA server on http://${HOST}:${PORT} (${getProvider()}, model ${getModel()})`);
});
