/**
 * Time machine: a slider from 2026 to 2046 transforms one scene, a grey city
 * with smog, cars, plastic and a dead field, into the world of 2046. Every
 * change is tied to the year of a real museum invention (solar facades appear in
 * 2031, the whale comes back in 2045…), so the scene is the museum's timeline
 * made visible. Pure SVG + CSS transitions: no canvas, no library.
 */
import { useEffect, useMemo, useState } from 'react';
import { useJson, type KbEntry, type L10n, type RoomIndex } from '../lib/data';
import { pick, useLang, useT } from '../lib/i18n';
import { Link } from '../lib/router';
import { Status } from '../components/Status';
import { LABELS, TimeScene } from '../components/TimeScene';
import { trackedTimeout } from '../performance/resourceTracker';

const START = 2026;
const END = 2046;
const STEP_MS = 900;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Metric = { room: string; label: L10n; from: number; to: number; unit: string };
const METRICS: Metric[] = [
  { room: 'energie', label: { fr: 'Énergie propre', en: 'Clean energy' }, from: 30, to: 100, unit: ' %' },
  { room: 'villes', label: { fr: 'Air pur en ville', en: 'Clean city air' }, from: 20, to: 98, unit: ' %' },
  { room: 'oceans', label: { fr: 'Océans en bonne santé', en: 'Healthy oceans' }, from: 40, to: 95, unit: ' %' },
  { room: 'agriculture', label: { fr: 'Personnes qui ont faim', en: 'People going hungry' }, from: 730, to: 0, unit: ' M' },
];

export default function TimeMachine() {
  const t = useT();
  const lang = useLang();
  const { data: kb, error, loading } = useJson<KbEntry[]>('/data/kb.json');
  const { data: rooms } = useJson<RoomIndex[]>('/data/rooms.json');
  const [year, setYear] = useState(START);
  const [playing, setPlaying] = useState(false);
  const [tags, setTags] = useState(true);

  useEffect(() => {
    if (!playing) return;
    if (year >= END) {
      setPlaying(false);
      return;
    }
    return trackedTimeout(() => setYear((y) => Math.min(END, y + 1)), STEP_MS, 'time.play');
  }, [playing, year]);

  const yearOf = useMemo(() => new Map((kb ?? []).map((e) => [e.id, e.year])), [kb]);
  const titles = useMemo(() => new Map((kb ?? []).map((e) => [e.id, [pick(e.title, lang), e.year] as [string, number]])), [kb, lang]);
  const hue = useMemo(() => new Map((rooms ?? []).map((r) => [r.id, r.hue])), [rooms]);
  /** 1 once the invention exists, else 0: drives the opacity of its part of the scene. */
  const on = (id: string) => ((yearOf.get(id) ?? Infinity) <= year ? 1 : 0);
  const frac = (room: string) => {
    const all = (kb ?? []).filter((e) => e.room === room);
    return all.length ? all.filter((e) => e.year <= year).length / all.length : 0;
  };

  const air = (frac('energie') + frac('villes')) / 2;
  const sea = frac('oceans');
  const land = frac('agriculture');
  const time = (year - START) / (END - START);
  const unlocked = (kb ?? []).filter((e) => e.year <= year).length;
  const news = (kb ?? []).filter((e) => e.year === year);
  const history = (kb ?? []).filter((e) => e.year <= year).sort((a, b) => a.year - b.year || (LABELS[a.id] ? 0 : 1) - (LABELS[b.id] ? 0 : 1));

  const toggle = () => {
    if (!playing && year >= END) setYear(START);
    setPlaying((p) => !p);
  };

  return (
    <section className="tm">
      <h1 tabIndex={-1}>{t('tmTitle')}</h1>
      <p className="muted">{t('tmText')}</p>
      <Status loading={loading} error={error} />

      {kb && (
        <>
          <div className="tm-scene">
            <TimeScene year={year} air={air} sea={sea} land={land} on={on} label={`${t('tmTitle')} : ${year}`} titles={titles} tags={tags} />
          </div>

          <div className="tm-controls">
            <button type="button" className="btn primary" onClick={toggle}>
              {playing ? t('tmPause') : t('tmPlay')}
            </button>
            <label className="tm-range">
              <span className="sr-only">{t('tmSlider')}</span>
              <input
                type="range"
                min={START}
                max={END}
                step={1}
                value={year}
                onChange={(e) => {
                  setPlaying(false);
                  setYear(Number(e.target.value));
                }}
                style={{ ['--p' as string]: `${time * 100}%` }}
              />
              <span className="tm-ends" aria-hidden="true">
                <span>{START}</span>
                <span>{END}</span>
              </span>
            </label>
            <button type="button" className="btn ghost" aria-pressed={tags} onClick={() => setTags((v) => !v)}>
              {t('tmLabels')}
            </button>
          </div>

          <div className="tm-panel">
            <div className="tm-news" aria-live="polite">
              <p className="kicker">
                {year} · {unlocked}/{kb.length} {t('tmUnlocked')}
              </p>
              {year === START ? (
                <p>{t('tmStart')}</p>
              ) : news.length ? (
                <>
                  <p>{t('tmNew')}</p>
                  <ul className="tm-chips">
                    {news.map((e) => (
                      <li key={e.id} style={{ ['--h' as string]: hue.get(e.room) ?? 45 }}>
                        <Link href={`/salles/${e.room}#${e.id}`}>{pick(e.title, lang)}</Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>{t('tmNone')}</p>
              )}
            </div>
            <div className="tm-metrics">
              {METRICS.map((m) => {
                const f = frac(m.room);
                const v = Math.round(lerp(m.from, m.to, f));
                return (
                  <div key={m.room} className="tm-metric" style={{ ['--h' as string]: hue.get(m.room) ?? 45 }}>
                    <span>{pick(m.label, lang)}</span>
                    <strong>
                      {v}
                      {m.unit}
                    </strong>
                    <span className="tm-bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(4, f * 100)}%` }} />
                    </span>
                  </div>
                );
              })}
              <p className="hint">{t('tmMetrics')}</p>
            </div>
          </div>

          {history.length > 0 && (
            <section className="tm-history" aria-labelledby="tm-history-title">
              <h2 id="tm-history-title">{t('tmAll')}</h2>
              <ol>
                {history.map((e) => (
                  <li key={e.id} className={e.year === year ? 'fresh' : undefined} style={{ ['--h' as string]: hue.get(e.room) ?? 45 }}>
                    <span className="tm-h-year">{e.year}</span>
                    <Link href={`/salles/${e.room}#${e.id}`}>{pick(e.title, lang)}</Link>
                    <span className="tm-h-room">{pick(e.roomTitle, lang)}</span>
                    {LABELS[e.id] && <span className="tm-h-seen" title={t('tmSeen')} aria-label={t('tmSeen')}>👁</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </section>
  );
}
