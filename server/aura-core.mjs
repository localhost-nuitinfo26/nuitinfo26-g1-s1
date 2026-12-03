/**
 * AURA logic shared by the local server (server/server.mjs) and the Vercel
 * function (api/aura.js): input validation, rate limiting, the AI call (Gemini
 * or Claude) and the "see in the museum" links. Returns { status, body }; the caller sends it.
 */
import Anthropic from '@anthropic-ai/sdk';
import kb from '../public/data/kb.json' with { type: 'json' };

export const MAX_BODY = 8 * 1024;
const MAX_QUESTION = 500;
const RATE = { windowMs: 60_000, max: 12 };

/**
 * Which AI answers: Gemini when GEMINI_API_KEY is set (free tier), otherwise
 * Claude. AURA_PROVIDER=gemini|anthropic forces one. Read when called, so a .env
 * loaded after this module is imported still applies.
 */
export const getProvider = () =>
  process.env.AURA_PROVIDER === 'anthropic' || process.env.AURA_PROVIDER === 'gemini'
    ? process.env.AURA_PROVIDER
    : process.env.GEMINI_API_KEY
      ? 'gemini'
      : 'anthropic';

export const getModel = () =>
  getProvider() === 'gemini' ? process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite' : process.env.AURA_MODEL || 'claude-haiku-5-5';

// The whole museum (57 entries, a few thousand tokens) goes into a frozen system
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
      const title = toks(`${e.title.fr} ${e.title.en} ${e.id.replace(/-/g, ' ')}`).map(stem);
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

let client = null;
function getClient() {
  // Credentials come from ANTHROPIC_API_KEY (or another SDK-supported source).
  client ??= new Anthropic();
  return client;
}

async function askClaude(question, lang) {
  const response = await getClient().messages.create({
    model: getModel(),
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

/* ---------------- Gemini (REST, no extra dependency) ---------------- */
class GeminiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function askGemini(question, lang) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError(401, 'GEMINI_API_KEY is not set');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(getModel())}:generateContent`;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: `Langue de réponse : ${lang}\nQuestion du visiteur : ${question}` }] }],
    generationConfig: { maxOutputTokens: 2048, temperature: 0.7 },
  });
  const call = () =>
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, // key in a header, never in the URL
      signal: AbortSignal.timeout(15_000),
      body,
    });
  let r = await call();
  // The free tier is often briefly overloaded (500/503): one retry after a short pause.
  if (r.status === 500 || r.status === 503) {
    await new Promise((ok) => setTimeout(ok, 1200));
    r = await call();
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new GeminiError(r.status, json?.error?.message ?? `HTTP ${r.status}`);

  const candidate = json.candidates?.[0];
  if (!candidate || json.promptFeedback?.blockReason || candidate.finishReason === 'SAFETY') {
    return lang === 'fr'
      ? 'Je préfère ne pas répondre à cette question. Parlons plutôt des inventions du musée !'
      : 'I would rather not answer that. Let’s talk about the museum’s inventions instead!';
  }
  const text = (candidate.content?.parts ?? [])
    .filter((p) => typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();
  return text || (lang === 'fr' ? 'Je n’ai pas de réponse pour le moment.' : 'I have no answer right now.');
}

/** Per-IP sliding window. In-memory: per process locally, per warm instance on Vercel. */
const hits = new Map();
export function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < RATE.windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > RATE.windowMs) hits.delete(k);
  return list.length > RATE.max;
}

/** Validate a parsed request body and answer it. Never throws. */
export async function answerAura(payload) {
  const question = typeof payload?.question === 'string' ? payload.question.trim().slice(0, MAX_QUESTION) : '';
  const lang = payload?.lang === 'en' ? 'en' : 'fr';
  if (!question) return { status: 400, body: { error: 'Missing question' } };

  try {
    const answer = getProvider() === 'gemini' ? await askGemini(question, lang) : await askClaude(question, lang);
    return { status: 200, body: { answer, sources: sources(question, lang) } };
  } catch (e) {
    if (e instanceof GeminiError) {
      console.error(`[aura] Gemini error ${e.status} (model ${getModel()}):`, e.message);
      if (e.status === 429) return { status: 429, body: { error: 'AI service busy, retry later' } };
      if (e.status === 400 || e.status === 401 || e.status === 403) return { status: 503, body: { error: 'AI service not configured' } };
      return { status: 502, body: { error: 'AI service error' } };
    }
    if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      console.error('[aura] AI request timed out');
      return { status: 504, body: { error: 'AI service timed out' } };
    }
    if (e instanceof Anthropic.AuthenticationError) {
      console.error('[aura] authentication failed: check ANTHROPIC_API_KEY');
      return { status: 503, body: { error: 'AI service not configured' } };
    }
    if (e instanceof Anthropic.RateLimitError) return { status: 429, body: { error: 'AI service busy, retry later' } };
    if (e instanceof Anthropic.APIError) {
      console.error(`[aura] API error ${e.status}:`, e.message);
      return { status: 502, body: { error: 'AI service error' } };
    }
    console.error('[aura] unavailable:', e instanceof Error ? e.message : e, '(set ANTHROPIC_API_KEY)');
    return { status: 503, body: { error: 'AI service unavailable' } };
  }
}
