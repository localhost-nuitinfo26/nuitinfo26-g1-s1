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
import { rng } from '../lib/art';
import { Status } from '../components/Status';
import { trackedTimeout } from '../performance/resourceTracker';

const START = 2026;
const END = 2046;
const STEP_MS = 900;

type HSL = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: HSL, b: HSL, t: number) => `hsl(${lerp(a[0], b[0], t).toFixed(0)} ${lerp(a[1], b[1], t).toFixed(0)}% ${lerp(a[2], b[2], t).toFixed(0)}%)`;

type Metric = { room: string; label: L10n; from: number; to: number; unit: string };
const METRICS: Metric[] = [
  { room: 'energie', label: { fr: 'Énergie propre', en: 'Clean energy' }, from: 30, to: 100, unit: ' %' },
  { room: 'villes', label: { fr: 'Air pur en ville', en: 'Clean city air' }, from: 20, to: 98, unit: ' %' },
  { room: 'oceans', label: { fr: 'Océans en bonne santé', en: 'Healthy oceans' }, from: 40, to: 95, unit: ' %' },
  { room: 'agriculture', label: { fr: 'Personnes qui ont faim', en: 'People going hungry' }, from: 730, to: 0, unit: ' M' },
];

// Fixed decorations, computed once.
const R = rng('time-machine');
const STARS = Array.from({ length: 60 }, () => [R() * 1200, R() * 250, 0.6 + R() * 1.4] as const);
const DEBRIS = Array.from({ length: 18 }, () => [R() * 1200, 30 + R() * 110] as const);
const PLASTIC = Array.from({ length: 14 }, () => [900 + R() * 290, 430 + R() * 110, R() * 360] as const);
const BUILDINGS: [number, number, number][] = [
  [585, 52, 150], [642, 60, 215], [707, 46, 120], [758, 64, 250], [827, 50, 170],
];

export default function TimeMachine() {
  const t = useT();
  const lang = useLang();
  const { data: kb, error, loading } = useJson<KbEntry[]>('/data/kb.json');
  const { data: rooms } = useJson<RoomIndex[]>('/data/rooms.json');
  const [year, setYear] = useState(START);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (year >= END) {
      setPlaying(false);
      return;
    }
    return trackedTimeout(() => setYear((y) => Math.min(END, y + 1)), STEP_MS, 'time.play');
  }, [playing, year]);

  const yearOf = useMemo(() => new Map((kb ?? []).map((e) => [e.id, e.year])), [kb]);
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
            <svg viewBox="0 0 1200 560" role="img" aria-label={`${t('tmTitle')} : ${year}`}>
              <defs>
                <linearGradient id="tm-sky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: mix([30, 12, 20], [-125, 60, 12], air) }} />
                  <stop offset="1" style={{ stopColor: mix([35, 22, 42], [-85, 55, 34], air) }} />
                </linearGradient>
                <radialGradient id="tm-glow">
                  <stop offset="0" stopColor="#fff6c8" />
                  <stop offset="1" stopColor="#ffcc00" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* sky, stars, sun, moon */}
              <rect width="1200" height="560" fill="url(#tm-sky)" />
              <g style={{ opacity: air * 0.9 }}>
                {STARS.map(([x, y, r], i) => (
                  <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.5} />
                ))}
              </g>
              <circle cx="980" cy="150" r="120" fill="url(#tm-glow)" style={{ opacity: air * 0.7 }} />
              <circle cx="980" cy="150" r="52" style={{ fill: mix([40, 15, 62], [48, 100, 68], air) }} />
              <circle cx="300" cy="72" r="26" fill="#d6daf0" opacity="0.85" />
              <circle cx="308" cy="65" r="4" fill="#ffcc00" style={{ opacity: on('base-lunaire') }} className="tm-blink" />

              {/* orbit: debris until the clean-up, then satellites and the station */}
              <g style={{ opacity: 1 - on('nettoyage-orbital') }}>
                {DEBRIS.map(([x, y], i) => (
                  <rect key={i} x={x} y={y} width="5" height="3" fill="#8a8a8a" transform={`rotate(${i * 37} ${x} ${y})`} />
                ))}
              </g>
              <g style={{ opacity: on('veille-climat') }} fill="#7aa7ff">
                <rect x="400" y="62" width="12" height="9" />
                <rect x="380" y="64" width="18" height="5" opacity="0.7" />
                <rect x="414" y="64" width="18" height="5" opacity="0.7" />
              </g>
              <g style={{ opacity: on('station-commune') }} stroke="#b9a6ff" fill="none" strokeWidth="2.5">
                <ellipse cx="640" cy="105" rx="34" ry="10" />
                <line x1="596" y1="105" x2="684" y2="105" />
                <rect x="580" y="98" width="14" height="14" fill="#7c5cff" />
                <rect x="686" y="98" width="14" height="14" fill="#7c5cff" />
              </g>

              {/* hills and fields: brown and bare, then green; the Green Wall on the ridge */}
              <path d="M0 380 Q 140 300 300 340 Q 440 375 560 330 L560 460 L0 460 Z" style={{ fill: mix([30, 30, 26], [130, 45, 22], land) }} />
              <g style={{ opacity: on('grande-muraille-verte') }} fill="#3ddc84">
                {[40, 80, 120, 160, 205, 250, 300, 350, 400, 450, 500].map((x, i) => (
                  <circle key={x} cx={x} cy={[364, 340, 322, 314, 314, 322, 334, 346, 352, 346, 336][i] - 8} r="9" />
                ))}
              </g>
              <g stroke={on('sols-vivants') ? '#7bd88f' : '#6b5536'} strokeWidth="2" opacity="0.7">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <line key={i} x1={20 + i * 70} y1="455" x2={60 + i * 80} y2="390" />
                ))}
              </g>
              <g style={{ opacity: on('peau-solaire') }}>
                <polygon points="60,420 120,420 132,440 72,440" fill="#4b6cff" stroke="#9fb3ff" />
                <polygon points="140,420 200,420 212,440 152,440" fill="#4b6cff" stroke="#9fb3ff" />
              </g>
              <g style={{ opacity: on('desherbeur-solaire') }} fill="#a6ff5c">
                {[250, 330, 410].map((x) => (
                  <g key={x}>
                    <rect x={x} y="428" width="16" height="9" rx="2" />
                    <circle cx={x + 3} cy="440" r="3" />
                    <circle cx={x + 13} cy="440" r="3" />
                  </g>
                ))}
              </g>
              <g style={{ opacity: on('reseau-partage') }} stroke="#e8f0ff" strokeWidth="3" strokeLinecap="round">
                {[
                  [140, 318],
                  [205, 312],
                ].map(([x, y]) => (
                  <g key={x}>
                    <line x1={x} y1={y} x2={x} y2={y - 70} />
                    <g className="tm-spin" style={{ transformOrigin: `${x}px ${y - 70}px` }}>
                      {[0, 120, 240].map((d) => (
                        <line key={d} x1={x} y1={y - 70} x2={x + Math.cos((d * Math.PI) / 180) * 30} y2={y - 70 + Math.sin((d * Math.PI) / 180) * 30} />
                      ))}
                    </g>
                  </g>
                ))}
              </g>
              <g style={{ opacity: on('fusion-compacte') }}>
                <circle cx="330" cy="352" r="34" fill="url(#tm-glow)" />
                <path d="M306 360 A 24 24 0 0 1 354 360 Z" fill="#ffd84d" />
              </g>

              {/* power plant: smoke until salt batteries replace gas, then glowing tanks */}
              <rect x="470" y="370" width="90" height="62" fill="#3a3a44" />
              <rect x="482" y="320" width="14" height="52" fill="#4a4a55" />
              <rect x="526" y="330" width="14" height="42" fill="#4a4a55" />
              <g style={{ opacity: 1 - on('batterie-sel') }} fill="#6f6a66" className="tm-smoke">
                <circle cx="489" cy="305" r="16" />
                <circle cx="503" cy="282" r="22" />
                <circle cx="533" cy="314" r="13" />
                <circle cx="548" cy="294" r="19" />
              </g>
              <g style={{ opacity: on('batterie-sel') }} fill="#ff9d3d">
                <rect x="478" y="384" width="30" height="40" rx="10" opacity="0.9" />
                <rect x="520" y="384" width="30" height="40" rx="10" opacity="0.9" />
              </g>

              {/* city: grey towers, then solar facades, a vertical farm, modular homes, the cable car */}
              {BUILDINGS.map(([x, w, h], i) => (
                <g key={x}>
                  <rect x={x} y={432 - h} width={w} height={h} style={{ fill: mix([220, 6, 30], [250, 45, 20], air) }} />
                  <rect x={x + 4} y={436 - h} width={w - 8} height={h - 8} fill="#6a7dff" style={{ opacity: on('peau-solaire') * 0.35 }} />
                  {Array.from({ length: Math.floor(h / 26) }, (_, r) => (
                    <rect key={r} x={x + 8} y={444 - h + r * 26} width={w - 16} height="6" fill="#ffd27a" opacity={(r + i) % 3 ? 0.55 : 0.2} />
                  ))}
                </g>
              ))}
              <g style={{ opacity: on('ferme-verticale') }} fill="#3ddc84">
                {[0, 1, 2, 3, 4, 5, 6].map((r) => (
                  <rect key={r} x="711" y={320 + r * 16} width="38" height="7" rx="3" />
                ))}
              </g>
              <g style={{ opacity: on('habitat-modulaire') }} fill="#c98b4f" stroke="#ffd0a0">
                <rect x="882" y="398" width="34" height="34" />
                <rect x="916" y="398" width="34" height="34" />
                <rect x="896" y="364" width="34" height="34" />
              </g>
              <g style={{ opacity: on('tram-volant') }}>
                <line x1="560" y1="250" x2="900" y2="300" stroke="#f0a0ff" strokeWidth="2" />
                <line x1="730" y1="275" x2="730" y2="288" stroke="#f0a0ff" strokeWidth="2" />
                <rect x="714" y="288" width="32" height="20" rx="6" fill="#d36cff" />
              </g>
              <g style={{ opacity: on('essaim-sauveteur') }} fill="#a6ff5c" className="tm-hover">
                {[
                  [620, 200],
                  [690, 175],
                  [800, 215],
                ].map(([x, y]) => (
                  <g key={x}>
                    <rect x={x - 6} y={y} width="12" height="5" rx="2" />
                    <line x1={x - 12} y1={y - 2} x2={x + 12} y2={y - 2} stroke="#a6ff5c" strokeWidth="2" />
                  </g>
                ))}
              </g>

              {/* street: cars and exhaust, then the garden street */}
              <rect x="0" y="432" width="880" height="128" style={{ fill: mix([25, 20, 14], [140, 35, 10], land * 0.5 + air * 0.5) }} />
              <rect x="470" y="440" width="410" height="22" fill="#24242c" style={{ opacity: 1 - on('rue-jardin') }} />
              <g style={{ opacity: 1 - on('rue-jardin') }}>
                {[500, 600, 720, 820].map((x) => (
                  <g key={x}>
                    <rect x={x} y="443" width="34" height="14" rx="4" fill="#9a3b3b" />
                    <circle cx={x - 8} cy="452" r="7" fill="#77706a" opacity="0.7" />
                  </g>
                ))}
              </g>
              <g style={{ opacity: on('rue-jardin') }}>
                {[490, 560, 640, 710, 790, 860].map((x) => (
                  <g key={x}>
                    <line x1={x} y1="462" x2={x} y2="445" stroke="#7bd88f" strokeWidth="3" />
                    <circle cx={x} cy="438" r="12" fill="#2fbf6a" />
                  </g>
                ))}
              </g>

              {/* sea: grey with plastic, then blue with kelp, reefs and the whale */}
              <path d="M880 420 Q 1040 405 1200 418 L1200 560 L880 560 Z" style={{ fill: mix([200, 8, 30], [205, 70, 32], sea) }} />
              <path d="M880 420 Q 960 410 1040 418 T 1200 418" fill="none" stroke="#bfe6ff" strokeOpacity={0.3 + sea * 0.4} strokeWidth="2" />
              <g style={{ opacity: 1 - on('plastique-zero') }}>
                {PLASTIC.map(([x, y, r], i) => (
                  <rect key={i} x={x} y={y} width="9" height="5" fill={['#e8e8e8', '#ff6b6b', '#6bb8ff'][i % 3]} transform={`rotate(${r} ${x} ${y})`} />
                ))}
              </g>
              <g style={{ opacity: on('forets-kelp') }} stroke="#3ddc84" strokeWidth="3" fill="none">
                {[905, 935, 1160, 1185].map((x) => (
                  <path key={x} d={`M${x} 560 Q ${x - 14} 525 ${x} 495 Q ${x + 14} 468 ${x} 440`} />
                ))}
              </g>
              <g style={{ opacity: on('recifs-3d') }}>
                {[
                  [990, 548, '#ff7aa8'],
                  [1012, 545, '#ffb86b'],
                  [1100, 549, '#ff7aa8'],
                  [1125, 546, '#c58bff'],
                ].map(([x, y, c]) => (
                  <circle key={`${x}`} cx={x} cy={y} r="9" fill={c as string} />
                ))}
              </g>
              <g style={{ opacity: on('chant-baleines') }}>
                <path d="M990 500 C 1010 470, 1080 466, 1110 490 C 1124 502, 1134 496, 1146 482 L 1150 502 L 1164 490 C 1150 518, 1124 524, 1106 518 C 1066 534, 1010 528, 990 500 Z" fill="#4fa8ff" />
                <circle cx="1012" cy="494" r="3" fill="#fff" />
              </g>
              {/* ship: smoky cargo, then a quiet sailing ship */}
              <g style={{ opacity: 1 - on('chant-baleines') }}>
                <path d="M1030 418 L1120 418 L1108 432 L1042 432 Z" fill="#555" />
                <rect x="1080" y="400" width="12" height="18" fill="#555" />
                <circle cx="1090" cy="388" r="9" fill="#6f6a66" />
              </g>
              <g style={{ opacity: on('chant-baleines') }}>
                <path d="M1030 418 L1120 418 L1108 432 L1042 432 Z" fill="#e8eaff" />
                <path d="M1075 414 L1075 350 L1112 410 Z" fill="#ffffff" />
              </g>

              {/* smog over everything, fading as the air clears */}
              <rect width="1200" height="560" fill="#8a6f52" style={{ opacity: 0.42 * (1 - air) }} pointerEvents="none" />

              <text x="36" y="80" className="tm-year">
                {year}
              </text>
            </svg>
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
        </>
      )}
    </section>
  );
}
