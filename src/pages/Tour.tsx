/**
 * Guided tour: AURA walks the visitor through every room, one step per screen.
 * Narration uses the browser's speech synthesis (free, offline-capable). Without
 * it, "play" still advances on a reading-time timer, so the tour always works.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Picture } from '../components/Picture';
import { Status } from '../components/Status';
import { loadJson, type Exhibit, type Room, type RoomIndex } from '../lib/data';
import { pick, useLang, useT, type Lang } from '../lib/i18n';
import { Link } from '../lib/router';
import { canSpeak, speak, stopSpeaking } from '../lib/speech';
import { trackedListener, trackedTimeout } from '../performance/resourceTracker';

type Step = { kind: 'room'; room: Room; n: number } | { kind: 'exhibit'; room: Room; ex: Exhibit } | { kind: 'end' };

function narration(s: Step, lang: Lang, endText: string): string {
  if (s.kind === 'room') return `${pick(s.room.title, lang)}. ${pick(s.room.tagline, lang)} ${pick(s.room.intro, lang)}`;
  if (s.kind === 'exhibit') return `${pick(s.ex.title, lang)}, ${s.ex.year}. ${pick(s.ex.summary, lang)} ${pick(s.ex.body, lang)}`;
  return endText;
}

export default function Tour() {
  const t = useT();
  const lang = useLang();
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [auto, setAuto] = useState(true);
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const voice = canSpeak();

  useEffect(() => {
    document.title = `${t('tourTitle')} — HUMANITY 2046`;
  }, [t]);

  // Load the index, then the room files in parallel (about 15 KB in total).
  useEffect(() => {
    const ctrl = new AbortController();
    loadJson<RoomIndex[]>('/data/rooms.json', ctrl.signal)
      .then((index) => Promise.all(index.map((r) => loadJson<Room>(`/data/rooms/${r.id}.json`, ctrl.signal))))
      .then(setRooms)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      ctrl.abort();
      stopSpeaking();
    };
  }, []);

  const steps = useMemo<Step[]>(() => {
    if (!rooms) return [];
    const list: Step[] = [];
    rooms.forEach((room, n) => {
      list.push({ kind: 'room', room, n: n + 1 });
      room.exhibits.forEach((ex) => list.push({ kind: 'exhibit', room, ex }));
    });
    list.push({ kind: 'end' });
    return list;
  }, [rooms]);

  const last = steps.length - 1;
  const step = steps[Math.min(i, Math.max(last, 0))];

  // Narrate the current step while playing; at the end, go on (auto) or stop.
  useEffect(() => {
    if (!playing || !step) return;
    let alive = true;
    const done = () => {
      if (!alive) return;
      if (autoRef.current && i < last) setI(i + 1);
      else setPlaying(false);
    };
    const text = narration(step, lang, t('tourEndText'));
    let clear: (() => void) | null = null;
    if (voice) speak(text, lang, done);
    else clear = trackedTimeout(done, Math.max(4000, text.length * 55), 'tour.read');
    return () => {
      alive = false;
      clear?.();
      stopSpeaking();
    };
  }, [playing, i, step, lang, last, voice, t]);

  // Keyboard: ← → to move, Space to play/pause (unless a control has focus).
  useEffect(
    () =>
      trackedListener(
        window,
        'keydown',
        ((e: KeyboardEvent) => {
          const tag = (e.target as HTMLElement).tagName;
          if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(tag)) return;
          if (e.key === 'ArrowRight') setI((v) => Math.min(v + 1, last));
          else if (e.key === 'ArrowLeft') setI((v) => Math.max(v - 1, 0));
          else if (e.key === ' ') {
            e.preventDefault();
            setPlaying((p) => !p);
          }
        }) as EventListener,
        'tour.keys',
      ),
    [last],
  );

  const go = (n: number) => setI(Math.max(0, Math.min(n, last)));

  return (
    <section className="tour">
      <h1 tabIndex={-1}>{t('tourTitle')}</h1>
      <p className="muted">{t('tourText')}</p>
      <Status loading={!rooms && !error} error={error} />

      {step && (
        <>
          <ol className="tour-progress" aria-label={t('tourTitle')}>
            {steps.map((s, n) => (
              <li key={n} style={{ ['--h' as string]: s.kind === 'end' ? 45 : s.room.hue }}>
                <button
                  className={n === i ? 'on' : n < i ? 'done' : ''}
                  onClick={() => go(n)}
                  aria-label={`${n + 1}/${steps.length}`}
                  aria-current={n === i ? 'step' : undefined}
                />
              </li>
            ))}
          </ol>

          <article className="stage" style={{ ['--h' as string]: step.kind === 'end' ? 45 : step.room.hue }} aria-live="polite">
            {step.kind === 'end' ? (
              <div className="stage-end">
                <div className={`orb${playing ? ' talking' : ''}`} aria-hidden="true" />
                <h2>{t('tourEndTitle')}</h2>
                <p className="lead">{t('tourEndText')}</p>
                <div className="actions">
                  <Link className="btn primary" href="/inventeur">
                    💡 {t('invTitle')}
                  </Link>
                  <Link className="btn" href="/quiz">
                    🏅 {t('quizTitle')}
                  </Link>
                  <button className="btn ghost" onClick={() => go(0)}>
                    ↺ {t('tourRestart')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Picture
                  key={step.kind === 'room' ? `room-${step.room.id}` : step.ex.id}
                  id={step.kind === 'room' ? `room-${step.room.id}` : step.ex.id}
                  alt=""
                  eager
                  sizes="(max-width: 800px) 92vw, 520px"
                  className="stage-pic"
                />
                <div className="stage-text">
                  <p className="kicker">
                    {t('tourRoomIntro')} {step.kind === 'room' ? step.n : rooms!.indexOf(step.room) + 1}/{rooms!.length} · {pick(step.room.title, lang)}
                  </p>
                  {step.kind === 'room' ? (
                    <>
                      <h2>{pick(step.room.title, lang)}</h2>
                      <p className="lead">{pick(step.room.tagline, lang)}</p>
                      <p>{pick(step.room.intro, lang)}</p>
                    </>
                  ) : (
                    <>
                      <span className="year">{step.ex.year}</span>
                      <h2>{pick(step.ex.title, lang)}</h2>
                      <p className="lead">{pick(step.ex.summary, lang)}</p>
                      <p>{pick(step.ex.body, lang)}</p>
                    </>
                  )}
                  <div className="aura-line">
                    <div className={`orb small${playing ? ' talking' : ''}`} aria-hidden="true" />
                    <span className="muted">AURA</span>
                  </div>
                </div>
              </>
            )}
          </article>

          <div className="tour-controls">
            <button className="btn" onClick={() => go(i - 1)} disabled={i === 0}>
              {t('tourPrev')}
            </button>
            <button className="btn primary big" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
              {playing ? t('tourPause') : t('tourListen')}
            </button>
            <button className="btn" onClick={() => go(i + 1)} disabled={i === last}>
              {t('tourNext')}
            </button>
          </div>
          <div className="tour-options">
            <label className="check">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              {t('tourAuto')}
            </label>
            <span className="muted small">
              {i + 1}/{steps.length} · {voice ? t('tourKeys') : t('tourNoVoice')}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
