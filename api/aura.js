/**
 * Vercel serverless function: POST /api/aura { question, lang } -> { answer, sources }.
 * Same logic as the local server (server/aura-core.mjs). Set ANTHROPIC_API_KEY
 * (and optionally AURA_MODEL) in the Vercel project's Environment Variables.
 */
import { MAX_BODY, answerAura, rateLimited } from '../server/aura-core.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) return res.status(429).json({ error: 'Too many requests' });

  // Vercel parses JSON bodies; accept a raw string too.
  let payload = req.body;
  if (typeof payload === 'string') {
    if (payload.length > MAX_BODY) return res.status(413).json({ error: 'Body too large' });
    try {
      payload = JSON.parse(payload);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
  }
  if (JSON.stringify(payload ?? {}).length > MAX_BODY) return res.status(413).json({ error: 'Body too large' });

  const { status, body } = await answerAura(payload);
  return res.status(status).json(body);
}
