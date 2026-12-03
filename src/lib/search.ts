/**
 * Tiny keyword retrieval over kb.json (32 entries): accent-insensitive tokens,
 * a short stop-word list and 5-letter prefix matching so "réacteurs" finds
 * "réacteur". server/server.mjs uses the same scoring to pick the context it
 * sends to the model.
 */
import type { KbEntry } from './data';
import type { Lang } from './i18n';

const STOP = new Set(
  'les des une un le la de du et en est que qui quoi dans pour par sur avec pas plus comment pourquoi quand quel quelle quels quelles ce cette ces son sa ses leur leurs au aux il elle ils elles nous vous on je tu me te se ne mais ou donc car what how why when which who the and for with are was does did this that from into about your you can there their tell explain parle moi'.split(
    ' ',
  ),
);

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ');

export function tokens(s: string): string[] {
  return normalize(s)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
}

const stem = (w: string) => (w.length > 5 ? w.slice(0, 5) : w);

export type Hit = { entry: KbEntry; score: number };

export function search(kb: KbEntry[], query: string, lang: Lang, k = 3): Hit[] {
  const q = [...new Set(tokens(query).map(stem))];
  if (q.length === 0) return [];
  const hits: Hit[] = [];
  for (const entry of kb) {
    const title = tokens(`${entry.title.fr} ${entry.title.en} ${entry.id.replace(/-/g, " ")}`).map(stem);
    const room = tokens(`${entry.roomTitle.fr} ${entry.roomTitle.en} ${entry.room}`).map(stem);
    const text = tokens(entry.text[lang]).map(stem);
    let score = 0;
    for (const w of q) {
      if (title.includes(w)) score += 3;
      if (room.includes(w)) score += 2;
      if (text.includes(w)) score += 1;
      if (/^20\d\d$/.test(w) && String(entry.year) === w) score += 3;
    }
    if (score > 0) hits.push({ entry, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, k);
}
