/**
 * AURA, the museum guide.
 * - Local demo mode (default): answers from kb.json with keyword retrieval. No
 *   network call besides the 13 KB knowledge file, no AI cost.
 * - Remote mode (VITE_AURA_REMOTE=true): asks server/server.mjs, which calls
 *   Claude with the matching exhibits as context. If the server fails, AURA
 *   falls back to the local answer and says so.
 * The conversation is capped (MAX_MESSAGES) so a long chat cannot grow memory.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { loadJson, useJson, type KbEntry, type RoomIndex } from '../lib/data';
import { getLang, pick, useT, type Lang } from '../lib/i18n';
import { Link } from '../lib/router';
import { search } from '../lib/search';
import { trackedFetch, trackedTimeout } from '../performance/resourceTracker';

const REMOTE = import.meta.env.VITE_AURA_REMOTE === 'true';
const MAX_MESSAGES = 20;
const MAX_QUESTION = 500;
const REMOTE_TIMEOUT_MS = 25000;

type Source = { room: string; id: string; title: string };
type Msg = { id: number; role: 'user' | 'aura'; text: string; sources?: Source[]; note?: string };

let nextId = 1;

function localAnswer(kb: KbEntry[], q: string, lang: Lang, noMatch: string): Omit<Msg, 'id' | 'role'> {
  const hits = search(kb, q, lang, 3);
  if (hits.length === 0) return { text: noMatch };
  const [best, ...rest] = hits;
  const e = best.entry;
  const intro =
    lang === 'fr'
      ? `${pick(e.title, lang)} (${e.year}, salle « ${pick(e.roomTitle, lang)} ») : `
      : `${pick(e.title, lang)} (${e.year}, “${pick(e.roomTitle, lang)}” room): `;
  const related = rest.filter((h) => h.score >= best.score / 2);
  return {
    text: intro + e.text[lang],
    sources: [best, ...related].map((h) => ({ room: h.entry.room, id: h.entry.id, title: pick(h.entry.title, lang) })),
  };
}

export default function Aura() {
  const t = useT();
  // Room colours for the source links (1.3 KB index, usually already in the cache).
  const { data: rooms } = useJson<RoomIndex[]>('/data/rooms.json');
  const hues = new Map(rooms?.map((r) => [r.id, r.hue]) ?? []);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const kb = useRef<KbEntry[] | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    document.title = `AURA — HUMANITY 2046`;
    // /aura?q=... (from an exhibit's "Ask AURA" button) asks once on arrival. It is
    // deferred so React StrictMode's mount/unmount/mount in development asks only once.
    const q = new URLSearchParams(location.search).get('q');
    const clear = q ? trackedTimeout(() => void ask(getLang() === 'fr' ? `Parle-moi de ${q}` : `Tell me about ${q}`), 0, 'aura.initial') : null;
    return () => {
      clear?.();
      cancel.current?.(); // abort any request in flight when leaving the page
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [msgs]);

  const push = (m: Omit<Msg, 'id'>) => setMsgs((prev) => [...prev, { ...m, id: nextId++ }].slice(-MAX_MESSAGES));

  async function ask(raw: string) {
    const q = raw.trim().slice(0, MAX_QUESTION);
    if (!q || busy) return;
    const l = getLang();
    push({ role: 'user', text: q });
    setInput('');
    setBusy(true);
    const ctrl = new AbortController();
    cancel.current = () => ctrl.abort();
    try {
      kb.current ??= await loadJson<KbEntry[]>('/data/kb.json', ctrl.signal);
      if (REMOTE) {
        try {
          const { promise, abort } = trackedFetch(
            '/api/aura',
            { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q, lang: l }) },
            'aura.remote',
          );
          ctrl.signal.addEventListener('abort', abort, { once: true });
          const clearTimer = trackedTimeout(abort, REMOTE_TIMEOUT_MS, 'aura.timeout');
          const r = await promise.finally(clearTimer);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const json = (await r.json()) as { answer: string; sources?: Source[] };
          push({ role: 'aura', text: json.answer, sources: json.sources });
          return;
        } catch (e) {
          if (ctrl.signal.aborted) return;
          console.warn('[AURA] remote failed, answering locally:', e);
          push({ role: 'aura', ...localAnswer(kb.current, q, l, t('auraNoMatch')), note: t('auraFallback') });
          return;
        }
      }
      push({ role: 'aura', ...localAnswer(kb.current, q, l, t('auraNoMatch')) });
    } catch (e) {
      if (!ctrl.signal.aborted) push({ role: 'aura', text: `${t('loadError')} (${e instanceof Error ? e.message : String(e)})` });
    } finally {
      if (!ctrl.signal.aborted) setBusy(false);
      cancel.current = null;
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  return (
    <section className="aura">
      <h1 tabIndex={-1}>{t('auraTitle')}</h1>
      <p className="pill">{REMOTE ? t('auraModeRemote') : t('auraModeLocal')}</p>
      <ol className="chat" ref={list} aria-live="polite">
        <li className="msg aura">{t('auraIntro')}</li>
        {msgs.map((m) => (
          <li key={m.id} className={`msg ${m.role}`}>
            <p>{m.text}</p>
            {m.note && <small className="muted">{m.note}</small>}
            {m.sources && m.sources.length > 0 && (
              <p className="sources">
                {t('auraSources')}{' '}
                {m.sources.map((s) => (
                  <Link
                    key={s.id}
                    className="chip"
                    href={`/salles/${s.room}#${s.id}`}
                    style={hues.has(s.room) ? { ['--h' as string]: hues.get(s.room) } : undefined}
                  >
                    {s.title}
                  </Link>
                ))}
              </p>
            )}
          </li>
        ))}
        {busy && (
          <li className="msg aura muted" role="status">
            {t('auraThinking')}
          </li>
        )}
      </ol>
      <form className="ask" onSubmit={submit}>
        <label className="sr-only" htmlFor="aura-q">
          {t('auraPlaceholder')}
        </label>
        <input
          id="aura-q"
          value={input}
          maxLength={MAX_QUESTION}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('auraPlaceholder')}
          autoComplete="off"
        />
        <button className="btn primary" disabled={busy || !input.trim()}>
          {t('auraSend')}
        </button>
        {msgs.length > 0 && (
          <button type="button" className="btn" onClick={() => setMsgs([])}>
            {t('auraClear')}
          </button>
        )}
      </form>
    </section>
  );
}
