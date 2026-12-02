/**
 * The Inventor: combine a field, a challenge and a constraint to imagine a 2046
 * invention. Generation is local and deterministic (seeded by the choices), so it
 * costs no network and no AI. Kept ideas live in localStorage, at most MAX_SAVED.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useJson, type L10n, type RoomIndex } from '../lib/data';
import { pick, useLang, useT, type Lang } from '../lib/i18n';
import { Status } from '../components/Status';
import { trackedTimeout } from '../performance/resourceTracker';

const KEY = 'h2046.inventions';
const MAX_SAVED = 6;

const CHALLENGES: L10n[] = [
  { fr: 'réduire les déchets', en: 'cut waste' },
  { fr: 'rendre le progrès accessible à tous', en: 'make progress available to everyone' },
  { fr: "économiser l'eau", en: 'save water' },
  { fr: 'protéger la biodiversité', en: 'protect biodiversity' },
  { fr: "alléger l'empreinte numérique", en: 'shrink the digital footprint' },
  { fr: 'renforcer le lien social', en: 'strengthen social ties' },
];
const CONSTRAINTS: L10n[] = [
  { fr: 'sans électricité', en: 'without electricity' },
  { fr: 'pour moins de 10 €', en: 'for less than €10' },
  { fr: 'déployable en 24 heures', en: 'deployable within 24 hours' },
  { fr: "à l'échelle de 10 milliards d'humains", en: 'at the scale of 10 billion people' },
  { fr: 'sans métaux rares', en: 'with no rare metals' },
  { fr: 'en open source', en: 'as open source' },
];
const MECHANISMS: L10n[] = [
  { fr: 'un réseau de capteurs open source', en: 'an open-source sensor network' },
  { fr: 'des matériaux auto-réparants', en: 'self-healing materials' },
  { fr: 'une IA frugale qui tourne sur un vieux téléphone', en: 'a frugal AI that runs on an old phone' },
  { fr: 'des micro-organismes programmés', en: 'programmed microorganisms' },
  { fr: 'une coopérative de quartier', en: 'a neighbourhood cooperative' },
  { fr: "un protocole d'échange pair-à-pair", en: 'a peer-to-peer exchange protocol' },
  { fr: 'des fibres végétales imprimées en 3D', en: '3D-printed plant fibres' },
];
const PREFIX = ['Hélio', 'Aqua', 'Bio', 'Cyclo', 'Lumi', 'Néo', 'Socio', 'Terra', 'Nano', 'Orbi'];
const SUFFIX = ['graine', 'nexus', 'pulse', 'sphère', 'loom', 'flux', 'cœur', 'ruche', 'lien', 'onde'];

type Idea = { key: string; name: string; year: number; field: string; text: L10n; impact: number };

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let x = h;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function invent(room: RoomIndex, ch: number, co: number, n: number): Idea {
  const r = rng(`${room.id}|${ch}|${co}|${n}`);
  const pickOf = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const name = pickOf(PREFIX) + pickOf(SUFFIX);
  const mech = pickOf(MECHANISMS);
  const year = 2027 + Math.floor(r() * 20);
  const c = CHALLENGES[ch];
  const k = CONSTRAINTS[co];
  return {
    key: `${room.id}-${ch}-${co}-${n}`,
    name,
    year,
    field: room.id,
    impact: 2 + Math.floor(r() * 4),
    text: {
      fr: `En ${year}, ${name} utilise ${mech.fr} pour ${c.fr} dans le domaine « ${room.title.fr} », ${k.fr}. Une idée née d'une contrainte, devenue un bien commun.`,
      en: `In ${year}, ${name} uses ${mech.en} to ${c.en} in the field of “${room.title.en}”, ${k.en}. An idea born from a constraint that became a common good.`,
    },
  };
}

function loadSaved(): Idea[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Idea[];
    return Array.isArray(v) ? v.slice(0, MAX_SAVED) : [];
  } catch {
    return [];
  }
}

function persist(list: Idea[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage may be blocked or full */
  }
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function Inventor() {
  const t = useT();
  const lang = useLang();
  const { data: rooms, error, loading } = useJson<RoomIndex[]>('/data/rooms.json');
  const [field, setField] = useState(0);
  const [ch, setCh] = useState(0);
  const [co, setCo] = useState(0);
  const [n, setN] = useState(-1); // -1: nothing invented yet
  const [saved, setSaved] = useState<Idea[]>(loadSaved);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = `${t('invTitle')} — HUMANITY 2046`;
  }, [t]);

  useEffect(() => {
    if (!copied) return;
    return trackedTimeout(() => setCopied(false), 1500, 'inventor.copied');
  }, [copied]);

  const idea = useMemo(() => (rooms && n >= 0 ? invent(rooms[field], ch, co, n) : null), [rooms, field, ch, co, n]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setN((v) => v + 1);
  };

  const keep = (i: Idea) => {
    const next = [i, ...saved.filter((s) => s.key !== i.key)].slice(0, MAX_SAVED);
    setSaved(next);
    persist(next);
  };
  const remove = (key: string) => {
    const next = saved.filter((s) => s.key !== key);
    setSaved(next);
    persist(next);
  };
  const copy = (i: Idea, l: Lang) => {
    void navigator.clipboard?.writeText(`${i.name} (${i.year}) — ${i.text[l]} #HUMANITY2046`).then(() => setCopied(true), () => undefined);
  };

  return (
    <section className="inventor">
      <h1 tabIndex={-1}>{t('invTitle')}</h1>
      <p className="muted">{t('invText')}</p>
      <Status loading={loading} error={error} />
      {rooms && (
        <form className="inv-form" onSubmit={submit}>
          <label>
            {t('invField')}
            <select value={field} onChange={(e) => setField(Number(e.target.value))}>
              {rooms.map((r, i) => (
                <option key={r.id} value={i}>
                  {pick(r.title, lang)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('invChallenge')}
            <select value={ch} onChange={(e) => setCh(Number(e.target.value))}>
              {CHALLENGES.map((c, i) => (
                <option key={i} value={i}>
                  {pick(c, lang)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('invConstraint')}
            <select value={co} onChange={(e) => setCo(Number(e.target.value))}>
              {CONSTRAINTS.map((c, i) => (
                <option key={i} value={i}>
                  {pick(c, lang)}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary">{n < 0 ? t('invGo') : t('invAgain')}</button>
        </form>
      )}

      {idea && rooms && (
        <article className="idea" style={{ ['--h' as string]: rooms[field].hue }} aria-live="polite">
          <span className="year">{idea.year}</span>
          <h2>{idea.name}</h2>
          <p>{idea.text[lang]}</p>
          <p className="muted">
            {t('invImpact')} : <span aria-label={`${idea.impact}/5`}>{stars(idea.impact)}</span>
          </p>
          <div className="actions">
            <button className="btn small" onClick={() => keep(idea)}>
              {t('invSave')}
            </button>
            <button className="btn small" onClick={() => copy(idea, lang)}>
              {copied ? t('invCopied') : t('invCopy')}
            </button>
          </div>
        </article>
      )}

      {saved.length > 0 && (
        <>
          <h2>{t('invSaved')}</h2>
          <ul className="saved">
            {saved.map((s) => (
              <li key={s.key}>
                <strong>{s.name}</strong> <span className="muted">({s.year})</span> — {s.text[lang]}
                <button className="btn small ghost" onClick={() => remove(s.key)} aria-label={`✕ ${s.name}`}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
