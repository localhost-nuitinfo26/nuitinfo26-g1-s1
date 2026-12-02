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
import Anthropic from '@anthropic-ai/sdk';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile(join(root, '.env'));
} catch {
  /* no .env file: use the process environment */
}

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '127.0.0.1';
const MODEL = process.env.AURA_MODEL || 'claude-haiku-5-5';
const DIST = join(root, 'dist');
const MAX_BODY = 8 * 1024;
const MAX_QUESTION = 500;
const RATE = { windowMs: 60_000, max: 12 };

/* ---------------- knowledge base ---------------- */
const kb = JSON.parse(await readFile(join(root, 'public', 'data', 'kb.json'), 'utf8'));

// The whole museum (24 entries, a few thousand tokens) goes into a frozen system
// prompt that is cached, so every question pays only for its own few tokens.
const SYSTEM = [
  'Tu es AURA, la guide du musée numérique « HUMANITY 2046 ». Le musée présente, comme une exposition d’anticipation, des inventions imaginaires datées de 2030 à 2046.',
  'Réponds uniquement à partir des fiches ci-dessous. Si la question sort du musée, dis-le en une phrase et propose une salle ou une invention proche.',
  'Réponds dans la langue demandée (fr ou en), en 2 à 5 phrases, sur un ton chaleureux et clair, sans markdown. Cite le titre de l’invention et sa date.',
  'Ces inventions sont des fictions de musée : ne les présente pas comme des faits réels actuels.',
  '',
  'FICHES DU MUSÉE :',
  ...kb.map((e) => `- [${e.room}/${e.id}] ${e.title.fr} / ${e.title.en} (${e.year}), salle ${e.roomTitle.fr}. FR: ${e.text.fr} EN: ${e.text.en}`),
].join('\n');

/* Same keyword scoring as src/lib/search.ts: used to pick the links shown under the answer. */
const STOP = new Set(
  'les des une un le la de du et en est que qui quoi dans pour par sur avec pas plus comment pourquoi quand quel quelle quels quelles ce cette ces son sa ses leur leurs au aux il elle ils elles nous vous on je tu me te se ne mais ou donc car what how why when which who the and for with are was does did this that from into about your you can there their tell explain parle moi'.split(' '),
);
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
const toks = (s) => norm(s).split(/\s+/).filter((w) => w.length >= 3 && !STOP.has(w));
const stem = (w) => (w.length > 5 ? w.slice(0, 5) : w);
function sources(question, lang) {
  const q = [...new Set(toks(question).map(stem))];
  return kb
    .map((e) => {
      const title = toks(`${e.title.fr} ${e.title.en} ${e.id.replace(/-/g, " ")}`).map(stem);
      const room = toks(`${e.roomTitle.fr} ${e.roomTitle.en} ${e.room}`).map(stem);
      const text = toks(e.text[lang]).map(stem);
      let score = 0;
      for (const w of q) score += (title.includes(w) ? 3 : 0) + (room.includes(w) ? 2 : 0) + (text.includes(w) ? 1 : 0);
      return { e, score };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ e }) => ({ room: e.room, id: e.id, title: e.title[lang] }));
}

/* ---------------- Claude ---------------- */
let client = null;
function getClient() {
  // Credentials come from ANTHROPIC_API_KEY (or another SDK-supported source).
  client ??= new Anthropic();
  return client;
}

async function askClaude(question, lang) {
  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low' }, // short factual answers: low effort keeps latency and cost down
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: `Langue de réponse : ${lang}\nQuestion du visiteur : ${question}` }],
  });
  if (response.stop_reason === 'refusal') {
    return lang === 'fr'
      ? 'Je préfère ne pas répondre à cette question. Parlons plutôt des inventions du musée !'
      : 'I would rather not answer that. Let’s talk about the museum’s inventions instead!';
  }
  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  return text || (lang === 'fr' ? 'Je n’ai pas de réponse pour le moment.' : 'I have no answer right now.');
}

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

const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE.windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > RATE.windowMs) hits.delete(k);
  return list.length > RATE.max;
}

async function handleAura(req, res) {
  const ip = req.socket.remoteAddress ?? 'unknown';
  if (rateLimited(ip)) return send(res, 429, { error: 'Too many requests' });
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (e) {
    return send(res, e.status ?? 400, { error: e.status ? e.message : 'Invalid JSON' });
  }
  const question = typeof payload?.question === 'string' ? payload.question.trim().slice(0, MAX_QUESTION) : '';
  const lang = payload?.lang === 'en' ? 'en' : 'fr';
  if (!question) return send(res, 400, { error: 'Missing question' });

  try {
    const answer = await askClaude(question, lang);
    return send(res, 200, { answer, sources: sources(question, lang) });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      console.error('[aura] authentication failed: check ANTHROPIC_API_KEY');
      return send(res, 503, { error: 'AI service not configured' });
    }
    if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'AI service busy, retry later' });
    if (e instanceof Anthropic.APIError) {
      console.error(`[aura] API error ${e.status}:`, e.message);
      return send(res, 502, { error: 'AI service error' });
    }
    console.error('[aura] unavailable:', e instanceof Error ? e.message : e, '(set ANTHROPIC_API_KEY in .env)');
    return send(res, 503, { error: 'AI service unavailable' });
  }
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
  if (url === '/api/health') return send(res, 200, { ok: true, model: MODEL });
  if (url.startsWith('/api/')) return send(res, 404, { error: 'Not found' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
  return void serveStatic(req, res);
}).listen(PORT, HOST, () => {
  console.log(`AURA server on http://${HOST}:${PORT} (model ${MODEL})`);
});
