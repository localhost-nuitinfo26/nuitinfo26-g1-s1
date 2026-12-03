/**
 * Quiz "Ready for 2046?": six questions generated from the museum's knowledge
 * base, different at every game (year, room, "which invention is this?"). The
 * result comes with a rank and a downloadable PNG certificate.
 */
import { useEffect, useMemo, useState } from 'react';
import { loadJson, type KbEntry, type L10n, type RoomIndex } from '../lib/data';
import { artParts, escapeXml } from '../lib/art';
import { pick, useLang, useT, type Lang } from '../lib/i18n';
import { downloadSvgAsPng, slug } from '../lib/png';
import { Link } from '../lib/router';
import { Status } from '../components/Status';

const COUNT = 6;
type Kind = 'year' | 'room' | 'which';
type Question = { kind: Kind; entry: KbEntry; options: string[]; answer: string };

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const firstSentence = (s: string) => s.split(/(?<=[.!?])\s/)[0];

function build(kb: KbEntry[], rooms: RoomIndex[], lang: Lang): Question[] {
  const kinds: Kind[] = shuffle(['year', 'year', 'room', 'room', 'which', 'which']);
  return shuffle(kb)
    .slice(0, COUNT)
    .map((entry, n) => {
      const kind = kinds[n];
      let answer: string;
      let pool: string[];
      if (kind === 'year') {
        answer = String(entry.year);
        pool = [...new Set(kb.map((e) => String(e.year)))];
      } else if (kind === 'room') {
        answer = pick(entry.roomTitle, lang);
        pool = rooms.map((r) => pick(r.title, lang));
      } else {
        answer = pick(entry.title, lang);
        pool = kb.map((e) => pick(e.title, lang));
      }
      const wrong = shuffle(pool.filter((p) => p !== answer)).slice(0, 3);
      return { kind, entry, answer, options: shuffle([answer, ...wrong]) };
    });
}

function prompt(q: Question, lang: Lang): string {
  const title = pick(q.entry.title, lang);
  if (q.kind === 'year') return lang === 'fr' ? `En quelle année apparaît « ${title} » ?` : `In which year does “${title}” appear?`;
  if (q.kind === 'room') return lang === 'fr' ? `Dans quelle salle trouve-t-on « ${title} » ?` : `In which room is “${title}”?`;
  return lang === 'fr' ? `Quelle invention est décrite ici : « ${firstSentence(q.entry.text.fr)} »` : `Which invention is this: “${firstSentence(q.entry.text.en)}”`;
}

const RANKS: Array<{ min: number; title: L10n; text: L10n }> = [
  { min: 6, title: { fr: 'Architecte de 2046', en: 'Architect of 2046' }, text: { fr: 'Sans faute ! Le futur peut compter sur vous.', en: 'Flawless! The future can count on you.' } },
  { min: 4, title: { fr: 'Visionnaire', en: 'Visionary' }, text: { fr: 'Vous avez l’œil pour les grandes idées.', en: 'You have an eye for big ideas.' } },
  { min: 2, title: { fr: 'Explorateur du futur', en: 'Future explorer' }, text: { fr: 'Belle visite ! Encore une salle ou deux et vous y êtes.', en: 'Nice visit! One or two more rooms and you are there.' } },
  { min: 0, title: { fr: 'Voyageur temporel débutant', en: 'Beginner time traveller' }, text: { fr: 'Le musée vous attend : la visite guidée est un bon début.', en: 'The museum awaits: the guided tour is a good start.' } },
];

function certificate(name: string, score: number, rank: (typeof RANKS)[number], lang: Lang) {
  const { defs, body } = artParts(45, 'rings', `cert-${name}-${score}`, 'q');
  const date = new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const who = name.trim() ? escapeXml(name.trim().slice(0, 40)) : lang === 'fr' ? 'Visiteur du futur' : 'Visitor from the future';
  const font = `font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" text-anchor="middle" fill="#eef0ff"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<defs>${defs}</defs><g transform="scale(1.25)">${body}</g>
<rect width="1600" height="1000" fill="#05060f" fill-opacity="0.72"/>
<rect x="40" y="40" width="1520" height="920" rx="28" fill="none" stroke="#ffcc00" stroke-width="4"/>
<rect x="60" y="60" width="1480" height="880" rx="20" fill="none" stroke="#ff2e63" stroke-width="1.5" stroke-opacity="0.7"/>
<g ${font}>
<text x="800" y="190" font-size="30" letter-spacing="10" fill="#ffcc00">HUMANITY 2046</text>
<text x="800" y="290" font-size="64" font-weight="800">${lang === 'fr' ? 'Certificat de visiteur du futur' : 'Visitor-from-the-future certificate'}</text>
<text x="800" y="380" font-size="30" fill="#a3a9d6">${lang === 'fr' ? 'décerné à' : 'awarded to'}</text>
<text x="800" y="490" font-size="96" font-weight="800">${who}</text>
<text x="800" y="600" font-size="44" fill="#ffcc00">${escapeXml(rank.title[lang])} · ${score}/${COUNT}</text>
<text x="800" y="670" font-size="30" fill="#a3a9d6">${escapeXml(rank.text[lang])}</text>
<text x="800" y="860" font-size="24" fill="#a3a9d6">${escapeXml(date)} · Nuit de l’Info 2026</text>
</g></svg>`;
}

export default function Quiz() {
  const t = useT();
  const lang = useLang();
  const [data, setData] = useState<{ kb: KbEntry[]; rooms: RoomIndex[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState(0); // 0: not started
  const [n, setN] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [name, setName] = useState('');

  useEffect(() => {
    document.title = `${t('quizTitle')} — HUMANITY 2046`;
  }, [t]);

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([loadJson<KbEntry[]>('/data/kb.json', ctrl.signal), loadJson<RoomIndex[]>('/data/rooms.json', ctrl.signal)])
      .then(([kb, rooms]) => setData({ kb, rooms }))
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      });
    return () => ctrl.abort();
  }, []);

  // A new set of questions for every game (and for the current language).
  const questions = useMemo(() => (data && game > 0 ? build(data.kb, data.rooms, lang) : []), [data, game, lang]);
  const q = questions[n];
  const finished = game > 0 && n >= COUNT;
  const rank = RANKS.find((r) => score >= r.min)!;

  const start = () => {
    setGame((g) => g + 1);
    setN(0);
    setScore(0);
    setChosen(null);
  };
  const answer = (opt: string) => {
    if (chosen || !q) return;
    setChosen(opt);
    if (opt === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    setChosen(null);
    setN((v) => v + 1);
  };

  return (
    <section className="quiz">
      <h1 tabIndex={-1}>{t('quizTitle')}</h1>
      <Status loading={!data && !error} error={error} />

      {data && game === 0 && (
        <div className="quiz-intro">
          <p className="lead">{t('quizText')}</p>
          <button className="btn primary big" onClick={start}>
            🏅 {t('quizStart')}
          </button>
        </div>
      )}

      {q && !finished && (
        <div className="quiz-card">
          <div className="quiz-bar" aria-hidden="true">
            <span style={{ width: `${(n / COUNT) * 100}%` }} />
          </div>
          <p className="kicker">
            {t('quizQuestion')} {n + 1}/{COUNT} · {score} ✓
          </p>
          <h2>{prompt(q, lang)}</h2>
          <div className="options">
            {q.options.map((o) => {
              const state = !chosen ? '' : o === q.answer ? 'right' : o === chosen ? 'wrong' : 'dim';
              return (
                <button key={o} className={`option ${state}`} onClick={() => answer(o)} disabled={!!chosen}>
                  {o}
                </button>
              );
            })}
          </div>
          {chosen && (
            <div className="feedback" role="status">
              <p>
                <strong>{chosen === q.answer ? `✅ ${t('quizRight')}` : `❌ ${t('quizWrong')} ${q.answer}`}</strong>
              </p>
              <p className="muted">{firstSentence(q.entry.text[lang])}</p>
              <div className="actions">
                <button className="btn primary" onClick={next} autoFocus>
                  {n + 1 < COUNT ? t('quizNext') : t('quizFinish')}
                </button>
                <Link className="btn ghost" href={`/salles/${q.entry.room}#${q.entry.id}`}>
                  {t('quizSee')}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {finished && (
        <div className="quiz-result">
          <p className="kicker">{t('quizScore')}</p>
          <p className="big-score">
            {score}/{COUNT}
          </p>
          <h2>{rank.title[lang]}</h2>
          <p className="lead">{rank.text[lang]}</p>
          <label className="name-field">
            {t('quizName')}
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
          </label>
          <div className="actions">
            <button
              className="btn primary"
              onClick={() =>
                void downloadSvgAsPng(certificate(name, score, rank, lang), 1600, 1000, `certificat-2046-${slug(name || 'visiteur')}.png`).catch((e) =>
                  console.warn('[quiz] certificate export failed', e),
                )
              }
            >
              ⬇ {t('quizCert')}
            </button>
            <button className="btn" onClick={start}>
              ↺ {t('quizAgain')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
