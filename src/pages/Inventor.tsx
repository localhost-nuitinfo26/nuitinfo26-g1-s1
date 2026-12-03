/**
 * The Inventor: combine a field, a challenge and a constraint to imagine a 2046
 * invention. Generation is local and deterministic (seeded by the choices and
 * the attempt number): a name, a full file (problem, how it works, impact, catch)
 * and a generated artwork. The visitor can download it as a PNG card. Kept ideas
 * live in localStorage, at most MAX_SAVED.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useJson, type L10n, type RoomIndex } from '../lib/data';
import { artParts, artSvg, escapeXml, MOTIFS, rng, svgUrl, wrap, type Motif } from '../lib/art';
import { pick, useLang, useT, type Lang } from '../lib/i18n';
import { downloadSvgAsPng, slug } from '../lib/png';
import { Status } from '../components/Status';
import { trackedTimeout } from '../performance/resourceTracker';

const KEY = 'h2046.inventions.v2';
const MAX_SAVED = 6;

type Challenge = { label: L10n; problem: L10n; impact: (n: number, y: number) => L10n };
const CHALLENGES: Challenge[] = [
  {
    label: { fr: 'réduire les déchets', en: 'cut waste' },
    problem: { fr: 'Chaque jour, des montagnes d’objets encore utiles finissent enfouies ou brûlées.', en: 'Every day, mountains of still-useful objects end up buried or burned.' },
    impact: (n, y) => ({ fr: `Dès ${y}, ${n} millions de tonnes de déchets évitées chaque année.`, en: `From ${y}, ${n} million tonnes of waste avoided every year.` }),
  },
  {
    label: { fr: 'rendre le progrès accessible à tous', en: 'make progress available to everyone' },
    problem: { fr: 'Les meilleures technologies restent réservées aux villes et aux pays riches.', en: 'The best technologies stay reserved for cities and rich countries.' },
    impact: (n, y) => ({ fr: `En ${y}, ${n} millions de personnes y ont accès pour la première fois.`, en: `In ${y}, ${n} million people get access for the first time.` }),
  },
  {
    label: { fr: "économiser l'eau", en: 'save water' },
    problem: { fr: 'Les sécheresses se multiplient et chaque goutte compte.', en: 'Droughts multiply and every drop counts.' },
    impact: (n, y) => ({ fr: `En ${y}, ${n} milliards de litres d’eau économisés par an.`, en: `In ${y}, ${n} billion litres of water saved per year.` }),
  },
  {
    label: { fr: 'protéger la biodiversité', en: 'protect biodiversity' },
    problem: { fr: 'Des espèces disparaissent avant même d’avoir été observées.', en: 'Species disappear before they have even been observed.' },
    impact: (n, y) => ({ fr: `En ${y}, ${n} 000 hectares de nature restaurés.`, en: `In ${y}, ${n},000 hectares of nature restored.` }),
  },
  {
    label: { fr: "alléger l'empreinte numérique", en: 'shrink the digital footprint' },
    problem: { fr: 'Nos écrans et nos serveurs consomment toujours plus d’énergie.', en: 'Our screens and servers keep using more energy.' },
    impact: (n, y) => ({ fr: `En ${y}, ${n} % d’énergie numérique en moins.`, en: `In ${y}, ${n}% less digital energy.` }),
  },
  {
    label: { fr: 'renforcer le lien social', en: 'strengthen social ties' },
    problem: { fr: 'On vit côte à côte sans se connaître, et la solitude progresse.', en: 'We live side by side without knowing each other, and loneliness grows.' },
    impact: (n, y) => ({ fr: `En ${y}, ${n} millions de voisins se rencontrent grâce à elle.`, en: `In ${y}, ${n} million neighbours meet thanks to it.` }),
  },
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
const DETAILS: L10n[] = [
  { fr: 'Chaque unité se répare et se met à jour toute seule.', en: 'Every unit repairs and updates itself.' },
  { fr: 'Ses plans sont libres : n’importe quel atelier peut la fabriquer.', en: 'Its plans are open: any workshop can build it.' },
  { fr: 'Un tableau de bord public montre en direct ce qu’elle économise.', en: 'A public dashboard shows live what it saves.' },
  { fr: 'Elle s’installe en une après-midi, sans outil spécial.', en: 'It installs in an afternoon, with no special tools.' },
  { fr: 'Elle apprend des usages locaux et s’adapte à chaque quartier.', en: 'It learns from local habits and adapts to each neighbourhood.' },
];
const RISKS: L10n[] = [
  { fr: 'Effet rebond : moins chère, elle pourrait pousser à consommer davantage.', en: 'Rebound effect: being cheaper, it could push people to consume more.' },
  { fr: 'Si une seule entreprise la contrôle, tout le monde en dépend.', en: 'If a single company controls it, everyone depends on it.' },
  { fr: 'Ses données pourraient être détournées sans règles claires.', en: 'Its data could be misused without clear rules.' },
  { fr: 'Les régions oubliées risquent d’y avoir accès en dernier.', en: 'Forgotten regions may be the last to get it.' },
  { fr: 'Elle demande d’apprendre de nouveaux gestes : il faudra former.', en: 'It requires new habits: people will need training.' },
];
const TAGLINES: L10n[] = [
  { fr: 'Petite idée, grand effet.', en: 'Small idea, big effect.' },
  { fr: 'Le futur, en kit.', en: 'The future, as a kit.' },
  { fr: 'Née d’une contrainte, devenue un bien commun.', en: 'Born from a constraint, now a common good.' },
  { fr: 'Simple à comprendre, difficile à oublier.', en: 'Simple to grasp, hard to forget.' },
];
const PREFIX = ['Hélio', 'Aqua', 'Bio', 'Cyclo', 'Lumi', 'Néo', 'Socio', 'Terra', 'Nano', 'Orbi'];
const SUFFIX = ['graine', 'nexus', 'pulse', 'sphère', 'loom', 'flux', 'cœur', 'ruche', 'lien', 'onde'];

type Idea = {
  key: string;
  name: string;
  year: number;
  room: string;
  roomTitle: L10n;
  hue: number;
  motif: Motif;
  impactScore: number;
  tagline: L10n;
  problem: L10n;
  how: L10n;
  impact: L10n;
  risk: L10n;
};

function invent(room: RoomIndex, ch: number, co: number, n: number): Idea {
  const r = rng(`${room.id}|${ch}|${co}|${n}`);
  const pickOf = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const name = pickOf(PREFIX) + pickOf(SUFFIX);
  const year = 2027 + Math.floor(r() * 18);
  const mech = pickOf(MECHANISMS);
  const detail = pickOf(DETAILS);
  const c = CHALLENGES[ch];
  const k = CONSTRAINTS[co];
  return {
    key: `${room.id}-${ch}-${co}-${n}`,
    name,
    year,
    room: room.id,
    roomTitle: room.title,
    hue: room.hue,
    motif: pickOf(MOTIFS),
    impactScore: 2 + Math.floor(r() * 4),
    tagline: pickOf(TAGLINES),
    problem: c.problem,
    how: {
      fr: `${name} s’appuie sur ${mech.fr} pour ${c.label.fr}, ${k.fr}. ${detail.fr}`,
      en: `${name} relies on ${mech.en} to ${c.label.en}, ${k.en}. ${detail.en}`,
    },
    impact: c.impact(2 + Math.floor(r() * 48), year + 2),
    risk: pickOf(RISKS),
  };
}

/** A 1200×630 card (the usual social-media preview size) as an SVG string. */
function cardSvg(i: Idea, lang: Lang, labels: { how: string; impact: string }) {
  const { defs, body } = artParts(i.hue, i.motif, i.key, 'c');
  const line = (s: string, x: number, y: number, size: number, extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${escapeXml(s)}</text>`;
  const how = wrap(i.how[lang], 58).slice(0, 4);
  const impact = wrap(i.impact[lang], 58).slice(0, 2);
  const font = `font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" fill="#eef0ff"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>${defs}<linearGradient id="shade" x1="0" x2="1"><stop offset="0" stop-color="#05060f" stop-opacity="0.95"/><stop offset="0.65" stop-color="#05060f" stop-opacity="0.75"/><stop offset="1" stop-color="#05060f" stop-opacity="0.2"/></linearGradient></defs>
<g transform="scale(0.9375)">${body}</g>
<rect width="1200" height="630" fill="url(#shade)"/>
<rect x="18" y="18" width="1164" height="594" rx="22" fill="none" stroke="hsl(${i.hue} 90% 62%)" stroke-width="3"/>
<g ${font}>
${line(`HUMANITY 2046 · ${i.roomTitle[lang].toUpperCase()}`, 64, 92, 22, `letter-spacing="4" fill="hsl(${i.hue} 90% 62%)"`)}
${line(i.name, 64, 178, 76, 'font-weight="800"')}
${line(`${i.year} — ${i.tagline[lang]}`, 64, 226, 28, 'fill="#a3a9d6"')}
${line(labels.how.toUpperCase(), 64, 296, 18, `letter-spacing="3" fill="hsl(${i.hue} 90% 62%)"`)}
${how.map((l, n) => line(l, 64, 334 + n * 34, 26)).join('')}
${line(labels.impact.toUpperCase(), 64, 488, 18, `letter-spacing="3" fill="hsl(${i.hue} 90% 62%)"`)}
${impact.map((l, n) => line(l, 64, 524 + n * 32, 24)).join('')}
${line('★'.repeat(i.impactScore) + '☆'.repeat(5 - i.impactScore), 1136, 92, 30, `text-anchor="end" fill="#ffcc00"`)}
</g></svg>`;
}

function loadSaved(): Idea[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Idea[];
    return Array.isArray(v) ? v.filter((i) => i && typeof i.name === 'string' && i.how).slice(0, MAX_SAVED) : [];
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
  const art = useMemo(() => (idea ? svgUrl(artSvg(idea.hue, idea.motif, idea.key)) : ''), [idea]);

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
  const shareText = (i: Idea) => `${i.name} (${i.year}) — ${i.tagline[lang]} ${i.how[lang]} #HUMANITY2046`;
  const copy = (i: Idea) => {
    void navigator.clipboard?.writeText(shareText(i)).then(() => setCopied(true), () => undefined);
  };
  const download = (i: Idea) =>
    void downloadSvgAsPng(cardSvg(i, lang, { how: t('invHow'), impact: t('invImpactTitle') }), 1200, 630, `${slug(i.name)}-2046.png`).catch((e) =>
      console.warn('[inventor] card export failed', e),
    );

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
                  {pick(c.label, lang)}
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
          <button className="btn primary">💡 {n < 0 ? t('invGo') : t('invAgain')}</button>
        </form>
      )}

      {!idea && rooms && <p className="hint">{t('invEmpty')}</p>}

      {idea && (
        <article className="idea" style={{ ['--h' as string]: idea.hue }} aria-live="polite">
          <img className="idea-art" src={art} alt="" width={1280} height={800} />
          <div className="idea-body">
            <p className="kicker">
              {idea.year} · {pick(idea.roomTitle, lang)}
            </p>
            <h2>{idea.name}</h2>
            <p className="lead">{idea.tagline[lang]}</p>
            <dl className="idea-grid">
              <div>
                <dt>{t('invProblem')}</dt>
                <dd>{idea.problem[lang]}</dd>
              </div>
              <div>
                <dt>{t('invHow')}</dt>
                <dd>{idea.how[lang]}</dd>
              </div>
              <div>
                <dt>{t('invImpactTitle')}</dt>
                <dd>
                  {idea.impact[lang]}{' '}
                  <span className="stars" aria-label={`${t('invImpact')} ${idea.impactScore}/5`}>
                    {stars(idea.impactScore)}
                  </span>
                </dd>
              </div>
              <div>
                <dt>{t('invRisk')}</dt>
                <dd>{idea.risk[lang]}</dd>
              </div>
            </dl>
            <div className="actions">
              <button className="btn primary" onClick={() => download(idea)}>
                ⬇ {t('invDownload')}
              </button>
              <button className="btn" onClick={() => keep(idea)}>
                ★ {t('invSave')}
              </button>
              <button className="btn" onClick={() => copy(idea)}>
                {copied ? t('invCopied') : t('invCopy')}
              </button>
            </div>
          </div>
        </article>
      )}

      {saved.length > 0 && (
        <>
          <h2>{t('invSaved')}</h2>
          <ul className="saved-grid">
            {saved.map((s) => (
              <li key={s.key} style={{ ['--h' as string]: s.hue }}>
                <img src={svgUrl(artSvg(s.hue, s.motif, s.key))} alt="" width={1280} height={800} loading="lazy" />
                <div>
                  <strong>{s.name}</strong> <span className="muted">· {s.year}</span>
                  <p className="muted small">{s.tagline[lang]}</p>
                  <div className="row">
                    <button className="btn small" onClick={() => download(s)}>
                      ⬇ PNG
                    </button>
                    <button className="btn small ghost" onClick={() => remove(s.key)} aria-label={`✕ ${s.name}`}>
                      ✕
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
