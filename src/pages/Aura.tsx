/**
 * AURA, the museum guide.
 * - Local mode (default, free): src/lib/brain.ts understands greetings, years,
 *   rooms, "surprise me" and follow-ups about the last exhibit.
 * - Remote mode (VITE_AURA_REMOTE=true + ANTHROPIC_API_KEY on the server): asks
 *   Claude through /api/aura, and falls back to the local brain if that fails.
 * Voice: answers can be read aloud, questions can be asked with the microphone
 * (Web Speech API, hidden when the browser lacks it).
 * The conversation is capped (MAX_MESSAGES) so a long chat cannot grow memory.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { loadJson, useJson, type KbEntry, type L10n, type RoomIndex } from '../lib/data';
import { think, type Source } from '../lib/brain';
import { getLang, pick, useLang, useT } from '../lib/i18n';
import { Link } from '../lib/router';
import { canListen, canSpeak, listen, speak, stopSpeaking } from '../lib/speech';
import { prefersReducedMotion } from '../lib/settings';
import { trackedFetch, trackedInterval, trackedTimeout } from '../performance/resourceTracker';

const REMOTE = import.meta.env.VITE_AURA_REMOTE === 'true';
const MAX_MESSAGES = 20;
const MAX_QUESTION = 500;
const REMOTE_TIMEOUT_MS = 25000;

type Msg = { id: number; role: 'user' | 'aura'; text: string; sources?: Source[]; note?: string };

const SUGGESTIONS: L10n[] = [
  { fr: 'Surprends-moi', en: 'Surprise me' },
  { fr: 'Comment fonctionne le réacteur de poche ?', en: 'How does the pocket reactor work?' },
  { fr: 'Que s’est-il passé en 2040 ?', en: 'What happened in 2040?' },
  { fr: 'Parle-moi des océans', en: 'Tell me about the oceans' },
  { fr: 'Que sais-tu faire ?', en: 'What can you do?' },
];

let nextId = 1;

/** Reveals text progressively, like someone typing. Instant with reduced motion. */
function Typed({ text, onDone }: { text: string; onDone?: () => void }) {
  const [n, setN] = useState(() => (prefersReducedMotion() ? text.length : 0));
  useEffect(() => {
    if (n >= text.length) {
      onDone?.();
      return;
    }
    return trackedInterval(() => setN((v) => Math.min(v + 4, text.length)), 16, 'aura.typing');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n >= text.length, text]);
  return <p>{text.slice(0, n)}</p>;
}

export default function Aura() {
  const t = useT();
  const lang = useLang();
  const { data: rooms } = useJson<RoomIndex[]>('/data/rooms.json');
  const hues = new Map(rooms?.map((r) => [r.id, r.hue]) ?? []);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const kb = useRef<KbEntry[] | null>(null);
  const topic = useRef<string | undefined>(undefined);
  const cancel = useRef<(() => void) | null>(null);
  const stopMic = useRef<(() => void) | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const voiceOut = canSpeak();
  const voiceIn = canListen();

  useEffect(() => {
    document.title = `AURA — HUMANITY 2046`;
    // /aura?q=... (from an exhibit's "Ask AURA" button) asks once on arrival. It is
    // deferred so React StrictMode's mount/unmount/mount in development asks only once.
    const q = new URLSearchParams(location.search).get('q');
    const clear = q ? trackedTimeout(() => void ask(getLang() === 'fr' ? `Parle-moi de ${q}` : `Tell me about ${q}`), 0, 'aura.initial') : null;
    return () => {
      clear?.();
      cancel.current?.(); // abort any request in flight when leaving the page
      stopMic.current?.();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [msgs, busy]);

  const push = (m: Omit<Msg, 'id'>) => setMsgs((prev) => [...prev, { ...m, id: nextId++ }].slice(-MAX_MESSAGES));

  async function ask(raw: string) {
    const q = raw.trim().slice(0, MAX_QUESTION);
    if (!q || busy) return;
    const l = getLang();
    push({ role: 'user', text: q });
    setInput('');
    setBusy(true);
    stopSpeaking();
    setSpeakingId(null);
    const ctrl = new AbortController();
    cancel.current = () => ctrl.abort();
    try {
      kb.current ??= await loadJson<KbEntry[]>('/data/kb.json', ctrl.signal);
      const roomIndex = await loadJson<RoomIndex[]>('/data/rooms.json', ctrl.signal);
      const local = () => {
        const r = think(kb.current!, roomIndex, q, l, topic.current);
        if (r.topic) topic.current = r.topic;
        return r;
      };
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
          if (json.sources?.[0]) topic.current = json.sources[0].id;
          push({ role: 'aura', text: json.answer, sources: json.sources });
          return;
        } catch (e) {
          if (ctrl.signal.aborted) return;
          console.warn('[AURA] remote failed, answering locally:', e);
          push({ role: 'aura', ...local(), note: t('auraFallback') });
          return;
        }
      }
      // A short pause so the answer feels considered rather than instant.
      await new Promise<void>((ok) => trackedTimeout(ok, 350, 'aura.pause'));
      if (!ctrl.signal.aborted) push({ role: 'aura', ...local() });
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

  const mic = () => {
    if (hearing) {
      stopMic.current?.();
      return;
    }
    stopSpeaking();
    setHearing(true);
    stopMic.current = listen(
      getLang(),
      (text) => void ask(text),
      () => {
        setHearing(false);
        stopMic.current = null;
      },
    );
  };

  const readAloud = (m: Msg) => {
    if (speakingId === m.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(m.id);
    speak(m.text, getLang(), () => setSpeakingId((id) => (id === m.id ? null : id)));
  };

  return (
    <section className="aura">
      <header className="aura-head">
        <div className={`orb${busy || speakingId !== null || hearing ? ' talking' : ''}`} aria-hidden="true" />
        <div>
          <h1 tabIndex={-1}>{t('auraTitle')}</h1>
          <p className="muted">{t('auraIntro')}</p>
        </div>
      </header>

      <ol className="chat" ref={list} aria-live="polite">
        {msgs.map((m) => (
          <li key={m.id} className={`msg ${m.role}`}>
            {m.role === 'aura' ? <Typed text={m.text} /> : <p>{m.text}</p>}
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
            {m.role === 'aura' && voiceOut && (
              <button className="btn small ghost speak" onClick={() => readAloud(m)} aria-pressed={speakingId === m.id}>
                {speakingId === m.id ? '⏹' : '🔊'} {t('auraSpeak')}
              </button>
            )}
          </li>
        ))}
        {busy && (
          <li className="msg aura typing" role="status" aria-label={t('auraThinking')}>
            <span />
            <span />
            <span />
          </li>
        )}
      </ol>

      {msgs.length === 0 && (
        <div className="suggest">
          <span className="muted">{t('auraTry')}</span>
          {SUGGESTIONS.map((s) => (
            <button key={s.en} className="chip as-btn" onClick={() => void ask(pick(s, lang))}>
              {pick(s, lang)}
            </button>
          ))}
        </div>
      )}

      <form className="ask" onSubmit={submit}>
        <label className="sr-only" htmlFor="aura-q">
          {t('auraPlaceholder')}
        </label>
        <input
          id="aura-q"
          value={input}
          maxLength={MAX_QUESTION}
          onChange={(e) => setInput(e.target.value)}
          placeholder={hearing ? t('auraListening') : t('auraPlaceholder')}
          autoComplete="off"
        />
        {voiceIn && (
          <button type="button" className={`btn${hearing ? ' live' : ''}`} onClick={mic} aria-pressed={hearing}>
            {hearing ? t('auraListening') : t('auraMic')}
          </button>
        )}
        <button className="btn primary" disabled={busy || !input.trim()}>
          {t('auraSend')}
        </button>
        {msgs.length > 0 && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              stopSpeaking();
              setSpeakingId(null);
              topic.current = undefined;
              setMsgs([]);
            }}
          >
            {t('auraClear')}
          </button>
        )}
      </form>
    </section>
  );
}
