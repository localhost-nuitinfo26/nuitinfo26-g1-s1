/**
 * The time machine's illustrated world (1200×560 SVG). Layers, back to front:
 * sky and aurora, stars, sun and moon, clouds, orbit, mountains, hills and
 * fields, power plant, back skyline, towers, street, sea, smog, vignette.
 * `on(id)` is 1 once a museum invention exists; air, sea and land (0 → 1) blend
 * the colours from the grey world of 2026 to the bright one of 2046.
 */
import { rng } from '../lib/art';

type HSL = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: HSL, b: HSL, t: number) => `hsl(${lerp(a[0], b[0], t).toFixed(0)} ${lerp(a[1], b[1], t).toFixed(0)}% ${lerp(a[2], b[2], t).toFixed(0)}%)`;

/* ---- fixed decorations, computed once ---- */
const R = rng('time-machine-v2');
const STARS = Array.from({ length: 90 }, () => [R() * 1200, R() * 260, 0.5 + R() * 1.5, R()] as const);
const DEBRIS = Array.from({ length: 22 }, () => [R() * 1200, 26 + R() * 110, R() * 180] as const);
const PLASTIC = Array.from({ length: 16 }, () => [915 + R() * 270, 440 + R() * 105, R() * 360] as const);
const FISH = Array.from({ length: 9 }, (_, i) => [1035 + (i % 3) * 16 + R() * 6, 520 + Math.floor(i / 3) * 9 + R() * 4] as const);

// [x, width, height] of the front towers (ground at y = 436)
const TOWERS: [number, number, number][] = [
  [590, 50, 150],
  [646, 58, 220],
  [710, 44, 124],
  [760, 62, 256],
  [828, 48, 176],
];
const WINDOWS = TOWERS.map(([, w, h]) => {
  const cols = Math.max(2, Math.floor((w - 10) / 11));
  const rows = Math.floor((h - 18) / 14);
  return Array.from({ length: rows * cols }, (_, k) => ({ c: k % cols, r: Math.floor(k / cols), cols, lit: R() }));
});
const BACK = [560, 600, 632, 676, 700, 742, 790, 812, 852, 880].map((x, i) => [x, 70 + ((i * 53) % 110)] as const);

const GROUND = 436;

function Tree({ x, y, s = 1, tone = 0 }: { x: number; y: number; s?: number; tone?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2" y="-16" width="4" height="16" rx="1.5" fill="#5b3b24" />
      <circle cx="0" cy="-24" r="12" fill={tone ? '#1f9d55' : '#23a35c'} />
      <circle cx="-8" cy="-18" r="9" fill="#1b8a4a" />
      <circle cx="8" cy="-19" r="9" fill="#2bb867" />
      <circle cx="-3" cy="-29" r="6" fill="#5be08f" opacity="0.8" />
    </g>
  );
}

function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-1.5" y="-6" width="3" height="6" fill="#4a3220" />
      <path d="M0 -30 L10 -6 L-10 -6 Z" fill="#1f8f50" />
      <path d="M0 -36 L7 -18 L-7 -18 Z" fill="#33b469" />
    </g>
  );
}

function Car({ x, color }: { x: number; color: string }) {
  return (
    <g transform={`translate(${x} ${GROUND + 14})`}>
      <path d="M0 10 L4 3 L12 0 L26 0 L33 4 L38 10 Z" fill={color} />
      <rect x="0" y="9" width="38" height="5" rx="2" fill={color} />
      <path d="M13 1.5 L25 1.5 L30 5 L10 5 Z" fill="#9cc6ff" opacity="0.55" />
      <circle cx="9" cy="14" r="3" fill="#111" />
      <circle cx="30" cy="14" r="3" fill="#111" />
      <circle cx="37" cy="10" r="1.6" fill="#ffe08a" />
      <g filter="url(#tm-blur)" fill="#7a736c" opacity="0.75">
        <circle cx="-8" cy="10" r="6" />
        <circle cx="-18" cy="6" r="8" />
      </g>
    </g>
  );
}

function Walker({ x, c }: { x: number; c: string }) {
  return (
    <g transform={`translate(${x} ${GROUND + 26})`}>
      <circle cx="0" cy="-15" r="2.6" fill="#ffd9b0" />
      <path d="M0 -12 L0 -5 M0 -5 L-3 0 M0 -5 L3 0 M0 -10 L-3 -6 M0 -10 L3 -6" stroke={c} strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

/**
 * Where each visible change sits in the scene: [anchor x, anchor y, label x, label y].
 * Inventions with nothing to draw (a vaccine, a translator…) only appear in the list.
 */
export const LABELS: Record<string, [number, number, number, number]> = {
  'veille-climat': [420, 58, 446, 40],
  'peau-solaire': [100, 430, 16, 470],
  'sols-vivants': [140, 392, 16, 404],
  'rue-jardin': [632, 452, 470, 446],
  'exosquelette-doux': [425, 478, 240, 470],
  'forets-kelp': [936, 500, 890, 548],
  'desherbeur-solaire': [340, 428, 262, 414],
  'reseau-partage': [214, 240, 226, 222],
  'plastique-zero': [1000, 470, 944, 446],
  'ferme-verticale': [732, 330, 682, 296],
  'recifs-3d': [1100, 548, 1010, 530],
  'nettoyage-orbital': [600, 60, 600, 16],
  'essaim-sauveteur': [694, 168, 706, 150],
  'fusion-compacte': [352, 350, 312, 306],
  'habitat-modulaire': [918, 372, 880, 346],
  'ecole-ouverte': [790, 482, 760, 456],
  'tram-volant': [650, 252, 520, 226],
  'grande-muraille-verte': [96, 330, 16, 300],
  'batterie-sel': [515, 404, 470, 352],
  'robot-recycleur': [657, 474, 600, 456],
  'station-commune': [640, 100, 580, 74],
  'chant-baleines': [1060, 490, 1080, 470],
  'base-lunaire': [312, 62, 250, 114],
};

function Tag({ id, title, year, fresh }: { id: string; title: string; year: number; fresh: boolean }) {
  const [ax, ay, lx0, ly] = LABELS[id];
  const text = `${year} · ${title}`;
  const w = text.length * 5.4 + 14;
  const lx = Math.min(lx0, 1194 - w);
  const ex = Math.max(lx, Math.min(ax, lx + w)); // end of the leader on the pill's edge
  return (
    <g className={fresh ? 'tm-tag fresh' : 'tm-tag'}>
      <line x1={ax} y1={ay} x2={ex} y2={ly} />
      <circle cx={ax} cy={ay} r="2.5" />
      <rect x={lx} y={ly - 8} width={w} height="16" rx="8" />
      <text x={lx + 7} y={ly + 3.5}>
        {text}
      </text>
    </g>
  );
}

/** A small person standing on (x, y); `bent` gives the tired posture of heavy work. */
function Person({ x, y, s = 1, shirt, bent = false, hat }: { x: number; y: number; s?: number; shirt: string; bent?: boolean; hat?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinecap="round" fill="none">
      {bent ? (
        <>
          <path d="M-2 -10 L-5 0 M-2 -10 L1 0" stroke="#2b2b3a" strokeWidth="3" />
          <path d="M-2 -10 L6 -18" stroke={shirt} strokeWidth="4" />
          <circle cx="10" cy="-19" r="3.6" fill="#ffd9b0" stroke="none" />
          <path d="M5 -17 L9 -10" stroke={shirt} strokeWidth="2.5" />
        </>
      ) : (
        <>
          <path d="M0 -10 L-3 0 M0 -10 L3 0" stroke="#2b2b3a" strokeWidth="3" />
          <path d="M0 -10 L0 -21" stroke={shirt} strokeWidth="4" />
          <circle cx="0" cy="-25.5" r="3.6" fill="#ffd9b0" stroke="none" />
          {hat && <path d="M-6 -27.5 L6 -27.5 M-3.5 -27.5 L-2.5 -31 L2.5 -31 L3.5 -27.5" stroke={hat} strokeWidth="2" />}
        </>
      )}
    </g>
  );
}

type Props = {
  year: number;
  air: number;
  sea: number;
  land: number;
  on: (id: string) => number;
  label: string;
  /** Invention id → [title in the current language, year]; shown as tags when `tags` is on. */
  titles: Map<string, [string, number]>;
  tags: boolean;
};

export function TimeScene({ year, air, sea, land, on, label, titles, tags }: Props) {
  const clear = Math.max(0, (air - 0.6) / 0.4); // the very last years: aurora, birds, full night sky
  const cloud = mix([30, 14, 38], [300, 40, 82], air);
  return (
    <svg viewBox="0 0 1200 560" role="img" aria-label={label}>
      <defs>
        <linearGradient id="tm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: mix([30, 12, 16], [-128, 62, 9], air) }} />
          <stop offset="0.55" style={{ stopColor: mix([32, 18, 32], [-95, 55, 26], air) }} />
          <stop offset="1" style={{ stopColor: mix([36, 26, 46], [-40, 70, 52], air) }} />
        </linearGradient>
        <radialGradient id="tm-halo">
          <stop offset="0" stopColor="#fff2b8" stopOpacity="0.9" />
          <stop offset="0.35" stopColor="#ffcc4d" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff8a3d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tm-sun" cx="0.4" cy="0.4">
          <stop offset="0" stopColor="#fffdf0" />
          <stop offset="1" style={{ stopColor: mix([38, 18, 60], [44, 100, 62], air) }} />
        </radialGradient>
        <radialGradient id="tm-moon" cx="0.35" cy="0.35">
          <stop offset="0" stopColor="#f6f7ff" />
          <stop offset="1" stopColor="#8f95b8" />
        </radialGradient>
        <linearGradient id="tm-aurora" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3ddc84" stopOpacity="0" />
          <stop offset="0.3" stopColor="#3ddc84" />
          <stop offset="0.65" stopColor="#7c5cff" />
          <stop offset="1" stopColor="#ff4fd8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="tm-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="tm-face" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="tm-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e5a44" stopOpacity="0.15" />
          <stop offset="0.6" stopColor="#8a6f52" stopOpacity="0.75" />
          <stop offset="1" stopColor="#5e4a35" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="tm-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#020a24" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="tm-ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dff6ff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#dff6ff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="tm-whale" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fb4ff" />
          <stop offset="1" stopColor="#2a5fb8" />
        </linearGradient>
        <radialGradient id="tm-vignette" cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </radialGradient>
        <radialGradient id="tm-fusion">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset="0.5" stopColor="#ffd84d" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ff9d3d" stopOpacity="0" />
        </radialGradient>
        <filter id="tm-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <filter id="tm-soft" x="-30%" y="-80%" width="160%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      {/* ---------- sky ---------- */}
      <rect width="1200" height="560" fill="url(#tm-sky)" />
      <g style={{ opacity: clear * 0.55 }} className="tm-aurora" filter="url(#tm-soft)">
        <path d="M-50 120 C 200 40, 420 160, 640 80 S 1000 40, 1250 110 L 1250 150 C 1000 90, 820 140, 640 125 S 220 90, -50 170 Z" fill="url(#tm-aurora)" />
      </g>
      <g style={{ opacity: 0.15 + air * 0.85 }}>
        {STARS.map(([x, y, r, tw], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity={0.35 + tw * 0.5} className={i % 7 === 0 ? 'tm-twinkle' : undefined} />
        ))}
      </g>

      <circle cx="980" cy="150" r="190" fill="url(#tm-halo)" style={{ opacity: 0.15 + air * 0.85 }} />
      <circle cx="980" cy="150" r="54" fill="url(#tm-sun)" />
      <circle cx="300" cy="72" r="26" fill="url(#tm-moon)" opacity="0.9" />
      <circle cx="292" cy="66" r="5" fill="#aab0cf" opacity="0.6" />
      <circle cx="309" cy="82" r="3.5" fill="#aab0cf" opacity="0.6" />
      <g style={{ opacity: on('base-lunaire') }}>
        <circle cx="312" cy="62" r="7" fill="#ffcc00" opacity="0.35" filter="url(#tm-blur)" />
        <circle cx="312" cy="62" r="2.6" fill="#fff3b0" className="tm-blink" />
      </g>

      {/* clouds: brown smog clouds that turn pink and light */}
      <g style={{ fill: cloud, opacity: 0.55 + (1 - air) * 0.3 }} filter="url(#tm-soft)" className="tm-drift">
        <ellipse cx="180" cy="190" rx="110" ry="22" />
        <ellipse cx="240" cy="176" rx="70" ry="20" />
        <ellipse cx="560" cy="150" rx="120" ry="18" />
        <ellipse cx="760" cy="215" rx="90" ry="16" />
        <ellipse cx="1110" cy="250" rx="100" ry="20" />
      </g>

      {/* ---------- orbit ---------- */}
      <g style={{ opacity: 1 - on('nettoyage-orbital') }} fill="#9a948c">
        {DEBRIS.map(([x, y, r], i) => (
          <rect key={i} x={x} y={y} width="5" height="2.5" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </g>
      <g style={{ opacity: on('veille-climat') }}>
        {[
          [420, 58],
          [880, 40],
        ].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <rect x="-5" y="-4" width="10" height="8" rx="1.5" fill="#cfd8ff" />
            <rect x="-22" y="-3" width="15" height="6" fill="#4b6cff" stroke="#9fb3ff" strokeWidth="0.8" />
            <rect x="7" y="-3" width="15" height="6" fill="#4b6cff" stroke="#9fb3ff" strokeWidth="0.8" />
          </g>
        ))}
      </g>
      <g style={{ opacity: on('station-commune') }} transform="translate(640 100)">
        <ellipse rx="40" ry="12" fill="none" stroke="#c9b8ff" strokeWidth="3" />
        <rect x="-8" y="-6" width="16" height="12" rx="3" fill="#e8e2ff" />
        <rect x="-62" y="-8" width="20" height="16" fill="#6b4cff" stroke="#b9a6ff" />
        <rect x="42" y="-8" width="20" height="16" fill="#6b4cff" stroke="#b9a6ff" />
        <circle r="2" cx="0" cy="0" fill="#ff4fd8" className="tm-blink" />
      </g>

      {/* ---------- mountains and hills ---------- */}
      <path d="M0 330 L90 270 L160 300 L250 240 L340 300 L430 262 L520 310 L610 280 L700 316 L800 270 L900 312 L1000 286 L1100 318 L1200 290 L1200 440 L0 440 Z" style={{ fill: mix([30, 12, 34], [255, 35, 30], air) }} opacity="0.75" />
      <path d="M90 270 L104 280 L94 278 L84 283 L78 278 Z M250 240 L266 252 L256 250 L246 255 L238 249 Z M800 270 L814 280 L804 278 L795 282 L789 278 Z" fill="#fff" style={{ opacity: air * 0.7 }} />
      <path d="M0 380 Q 140 300 300 340 Q 440 375 570 330 L570 460 L0 460 Z" style={{ fill: mix([32, 32, 26], [128, 48, 26], land) }} />
      <path d="M0 380 Q 140 300 300 340 Q 440 375 570 330 L570 460 L0 460 Z" fill="url(#tm-shade)" />
      {/* field rows following the hill */}
      <g fill="none" strokeWidth="2.2" style={{ stroke: mix([34, 30, 34], [95, 60, 48], land) }} opacity="0.75">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M0 ${392 + i * 9} Q 140 ${318 + i * 12} 300 ${356 + i * 10} Q 440 ${388 + i * 9} 570 ${348 + i * 13}`} />
        ))}
      </g>
      <g style={{ opacity: on('grande-muraille-verte') }}>
        {[30, 62, 96, 132, 170, 210, 250, 292, 334, 376, 418, 460, 500, 540].map((x, i) => (
          <Pine key={x} x={x} y={[364, 344, 328, 318, 314, 318, 326, 336, 346, 352, 352, 348, 342, 336][i]} s={0.8 + (i % 3) * 0.12} />
        ))}
      </g>
      <g style={{ opacity: on('reseau-partage') }}>
        {[
          [150, 320],
          [214, 316],
          [470, 344],
        ].map(([x, y]) => (
          <g key={x}>
            <path d={`M${x - 2.5} ${y} L${x - 1} ${y - 78} L${x + 1} ${y - 78} L${x + 2.5} ${y} Z`} fill="#eef2ff" />
            <g className="tm-spin" style={{ transformOrigin: `${x}px ${y - 78}px` }}>
              {[0, 120, 240].map((d) => (
                <path key={d} d={`M${x} ${y - 78} l2 -3 l30 3 l-30 3 Z`} fill="#ffffff" transform={`rotate(${d} ${x} ${y - 78})`} />
              ))}
            </g>
            <circle cx={x} cy={y - 78} r="2.5" fill="#cfd8ff" />
          </g>
        ))}
      </g>
      <g style={{ opacity: on('fusion-compacte') }}>
        <circle cx="352" cy="350" r="48" fill="url(#tm-fusion)" className="tm-pulse" />
        <path d="M326 362 A 26 26 0 0 1 378 362 Z" fill="#fff1b0" />
        <path d="M326 362 A 26 26 0 0 1 378 362" fill="none" stroke="#ffb84d" strokeWidth="2" />
      </g>
      <g style={{ opacity: on('peau-solaire') }}>
        {[40, 112, 184].map((x) => (
          <g key={x}>
            <polygon points={`${x},420 ${x + 58},420 ${x + 68},440 ${x + 10},440`} fill="#2f4dd8" stroke="#a9bbff" strokeWidth="1.2" />
            <path d={`M${x + 29} 420 L${x + 39} 440 M${x + 5} 430 L${x + 63} 430`} stroke="#a9bbff" strokeWidth="0.8" />
          </g>
        ))}
      </g>
      <g style={{ opacity: on('desherbeur-solaire') }}>
        {[262, 332, 402].map((x) => (
          <g key={x} className="tm-hover">
            <rect x={x} y="424" width="18" height="8" rx="2" fill="#2f4dd8" stroke="#a6ff5c" strokeWidth="1" />
            <rect x={x + 3} y="432" width="12" height="5" rx="1" fill="#a6ff5c" />
            <circle cx={x + 3} cy="439" r="2.6" fill="#222" />
            <circle cx={x + 15} cy="439" r="2.6" fill="#222" />
          </g>
        ))}
      </g>

      {/* ---------- power plant ---------- */}
      <g>
        <rect x="474" y="372" width="96" height="64" fill="#3d3b45" />
        <rect x="474" y="372" width="96" height="64" fill="url(#tm-face)" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={486 + i * 28} y="392" width="14" height="10" fill="#ffcf73" opacity="0.5" />
        ))}
        {[490, 532].map((x, i) => (
          <g key={x}>
            <path d={`M${x} 372 L${x + 3} ${318 + i * 10} L${x + 15} ${318 + i * 10} L${x + 18} 372 Z`} fill="#56545f" />
            <rect x={x + 3} y={326 + i * 10} width="12" height="5" fill="#d8504a" />
            <rect x={x + 3} y={338 + i * 10} width="12" height="5" fill="#e8e6ee" />
          </g>
        ))}
        <g style={{ opacity: 1 - on('batterie-sel') }} className="tm-smoke" filter="url(#tm-blur)" fill="#7b746c">
          <circle cx="499" cy="300" r="16" />
          <circle cx="512" cy="276" r="24" />
          <circle cx="530" cy="248" r="30" />
          <circle cx="541" cy="306" r="14" />
          <circle cx="556" cy="282" r="22" />
        </g>
        <g style={{ opacity: on('batterie-sel') }}>
          {[486, 528].map((x) => (
            <g key={x}>
              <rect x={x} y="404" width="30" height="32" rx="8" fill="#ff9d3d" />
              <ellipse cx={x + 15} cy="405" rx="15" ry="5" fill="#ffd08a" />
              <rect x={x} y="404" width="30" height="32" rx="8" fill="url(#tm-face)" />
            </g>
          ))}
        </g>
      </g>

      {/* ---------- city ---------- */}
      <g style={{ fill: mix([230, 8, 28], [255, 40, 26], air) }} opacity="0.65">
        {BACK.map(([x, h]) => (
          <rect key={x} x={x} y={GROUND - h} width="34" height={h} />
        ))}
      </g>
      <g style={{ opacity: on('tram-volant') }}>
        <path d="M560 236 Q 730 262 900 286" fill="none" stroke="#f0a0ff" strokeWidth="1.6" />
        {[
          [650, 250],
          [800, 270],
        ].map(([x, y]) => (
          <g key={x} className="tm-hover">
            <line x1={x} y1={y} x2={x} y2={y + 10} stroke="#f0a0ff" strokeWidth="1.5" />
            <rect x={x - 13} y={y + 10} width="26" height="17" rx="5" fill="#c35cff" />
            <rect x={x - 9} y={y + 13} width="18" height="6" rx="2" fill="#ffe0ff" opacity="0.8" />
          </g>
        ))}
      </g>
      {TOWERS.map(([x, w, h], i) => {
        const top = GROUND - h;
        const face = mix([225, 8, 30], [252, 42, 24], air);
        const side = mix([225, 8, 20], [252, 45, 15], air);
        return (
          <g key={x}>
            <path d={`M${x + w} ${top} l10 -7 l0 ${h + 7} l-10 0 Z`} style={{ fill: side }} />
            <path d={`M${x} ${top} l10 -7 l${w} 0 l-10 7 Z`} style={{ fill: mix([225, 8, 40], [252, 45, 36], air) }} />
            <rect x={x} y={top} width={w} height={h} style={{ fill: face }} />
            <rect x={x} y={top} width={w} height={h} fill="#6a7dff" style={{ opacity: on('peau-solaire') * 0.28 }} />
            <rect x={x} y={top} width={w} height={h} fill="url(#tm-face)" />
            {WINDOWS[i].map(({ c, r, cols, lit }) => {
              const cw = (w - 10) / cols;
              return (
                <rect
                  key={`${c}-${r}`}
                  x={x + 5 + c * cw + 1.5}
                  y={top + 10 + r * 14}
                  width={cw - 3}
                  height="7"
                  fill={lit > 0.55 ? '#ffd27a' : lit > 0.35 ? '#7fd4ff' : '#1b1e34'}
                  opacity={lit > 0.35 ? 0.35 + air * 0.55 : 0.8}
                />
              );
            })}
            {i === 3 && <line x1={x + w / 2} y1={top} x2={x + w / 2} y2={top - 26} stroke="#c8ccdd" strokeWidth="2" />}
            {i === 3 && <circle cx={x + w / 2} cy={top - 27} r="2.5" fill="#ff4f6d" className="tm-blink" />}
            {(i === 0 || i === 4) && (
              <g style={{ opacity: on('rue-jardin') }}>
                <Tree x={x + 14} y={top} s={0.55} />
                <Tree x={x + w - 12} y={top} s={0.48} tone={1} />
              </g>
            )}
          </g>
        );
      })}
      <g style={{ opacity: on('ferme-verticale') }}>
        {[0, 1, 2, 3, 4, 5, 6].map((r) => (
          <rect key={r} x="712" y={322 + r * 15} width="40" height="6" rx="3" fill="#3ddc84" opacity="0.9" />
        ))}
      </g>
      <g style={{ opacity: on('habitat-modulaire') }}>
        {[
          [884, 402],
          [918, 402],
          [898, 368],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <rect x={x} y={y} width="34" height="34" fill="#c98b4f" stroke="#ffd0a0" strokeWidth="1.5" />
            <rect x={x + 8} y={y + 10} width="18" height="12" fill="#ffe1a8" opacity="0.85" />
          </g>
        ))}
      </g>
      <g style={{ opacity: on('essaim-sauveteur') }} className="tm-hover">
        {[
          [620, 196],
          [694, 168],
          [804, 206],
          [540, 226],
        ].map(([x, y]) => (
          <g key={x}>
            <rect x={x - 6} y={y} width="12" height="5" rx="2" fill="#a6ff5c" />
            <line x1={x - 13} y1={y - 2} x2={x + 13} y2={y - 2} stroke="#a6ff5c" strokeWidth="2" />
            <circle cx={x} cy={y + 7} r="1.5" fill="#ff4f6d" className="tm-blink" />
          </g>
        ))}
      </g>

      {/* ---------- ground and street ---------- */}
      <rect x="0" y={GROUND} width="900" height={560 - GROUND} style={{ fill: mix([28, 22, 16], [138, 40, 13], land * 0.5 + air * 0.5) }} />
      <rect x="0" y={GROUND} width="900" height={560 - GROUND} fill="url(#tm-shade)" />
      <rect x="470" y={GROUND} width="430" height="8" fill="#5a5866" opacity="0.8" />
      <g style={{ opacity: 1 - on('rue-jardin') }}>
        <rect x="470" y={GROUND + 8} width="430" height="26" fill="#25242c" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={480 + i * 62} y={GROUND + 20} width="26" height="2.5" fill="#d8d27a" opacity="0.7" />
        ))}
        <Car x={500} color="#b23b3b" />
        <Car x={610} color="#8a8f9a" />
        <Car x={720} color="#3b6cb2" />
        <Car x={830} color="#b28a3b" />
      </g>
      <g style={{ opacity: on('rue-jardin') }}>
        <rect x="470" y={GROUND + 8} width="430" height="26" fill="#2b6b3e" />
        <path d={`M470 ${GROUND + 22} Q 690 ${GROUND + 14} 900 ${GROUND + 24}`} stroke="#d9c79a" strokeWidth="5" fill="none" opacity="0.8" />
        {[486, 552, 632, 708, 786, 862].map((x, i) => (
          <Tree key={x} x={x} y={GROUND + 18} s={0.9 + (i % 2) * 0.15} tone={i % 2} />
        ))}
        <Walker x={520} c="#ff7aa8" />
        <Walker x={590} c="#7fd4ff" />
        <Walker x={672} c="#ffd27a" />
        <Walker x={748} c="#a6ff5c" />
        <Walker x={826} c="#c58bff" />
      </g>
      <g style={{ opacity: land * 0.9 }} stroke="#4fd27f" strokeWidth="1.6" strokeLinecap="round">
        {[30, 90, 150, 210, 280, 350, 420].map((x) => (
          <path key={x} d={`M${x} 540 l-3 -9 M${x} 540 l0 -11 M${x} 540 l3 -9`} />
        ))}
      </g>

      {/* ---------- sea ---------- */}
      <path d="M880 436 Q 900 424 930 424 L930 560 L850 560 Q 862 490 880 436 Z" style={{ fill: mix([35, 20, 40], [40, 55, 70], air) }} />
      <path d="M915 424 Q 1040 410 1200 420 L1200 560 L878 560 Q 892 486 915 424 Z" style={{ fill: mix([200, 8, 30], [205, 72, 34], sea) }} />
      <path d="M915 424 Q 1040 410 1200 420 L1200 560 L878 560 Q 892 486 915 424 Z" fill="url(#tm-deep)" />
      <path d="M915 424 Q 892 486 878 560" fill="none" stroke="#e6f6ff" strokeWidth="2" style={{ opacity: 0.2 + sea * 0.4 }} />
      <g style={{ opacity: air * 0.8 }} fill="#ffe9a8">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={950 + i * 3 - (i % 2) * 12} y={428 + i * 9} width={70 - i * 10} height="2" rx="1" opacity={0.7 - i * 0.12} className="tm-shimmer" />
        ))}
      </g>
      <g style={{ opacity: sea * 0.8 }}>
        {[960, 1040, 1120].map((x) => (
          <polygon key={x} points={`${x},428 ${x + 30},428 ${x + 60},560 ${x - 10},560`} fill="url(#tm-ray)" />
        ))}
      </g>
      <path d="M900 424 Q 960 414 1020 422 T 1140 420 T 1200 420" fill="none" stroke="#e6f6ff" strokeWidth="2" style={{ opacity: 0.25 + sea * 0.5 }} className="tm-wave" />
      <g style={{ opacity: 1 - on('plastique-zero') }}>
        {PLASTIC.map(([x, y, r], i) => (
          <rect key={i} x={x} y={y} width="9" height="5" rx="1" fill={['#e8e8e8', '#ff6b6b', '#6bb8ff', '#f2d16b'][i % 4]} transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </g>
      <g style={{ opacity: on('forets-kelp') }} fill="none" strokeLinecap="round">
        {[912, 936, 958, 1166, 1186].map((x, i) => (
          <g key={x} className="tm-sway" style={{ transformOrigin: `${x}px 560px` }}>
            <path d={`M${x} 560 Q ${x - 14} 524 ${x} 494 Q ${x + 14} 466 ${x} ${438 + (i % 3) * 8}`} stroke="#2fbf6a" strokeWidth="4" />
            <path d={`M${x} 520 q 10 -4 12 -12 M${x} 486 q -10 -4 -12 -12`} stroke="#5be08f" strokeWidth="2.5" />
          </g>
        ))}
      </g>
      <g style={{ opacity: on('recifs-3d') }}>
        {[
          [990, '#ff7aa8'],
          [1010, '#ffb86b'],
          [1030, '#c58bff'],
          [1098, '#ff7aa8'],
          [1120, '#ffd27a'],
          [1142, '#7fd4ff'],
        ].map(([x, c], i) => (
          <g key={`${x}`} fill={c as string}>
            <circle cx={x as number} cy={552} r={9 - (i % 2) * 2} />
            <path d={`M${x} 548 l-6 -14 M${x} 548 l0 -18 M${x} 548 l6 -13`} stroke={c as string} strokeWidth="3" strokeLinecap="round" />
          </g>
        ))}
      </g>
      <g style={{ opacity: sea > 0.7 ? 1 : 0 }} className="tm-school" fill="#ffd27a">
        {FISH.map(([x, y], i) => (
          <path key={i} d={`M${x} ${y} q 5 -3 9 0 q -4 3 -9 0 Z M${x + 9} ${y} l3 -2.5 l0 5 Z`} />
        ))}
      </g>
      <g style={{ opacity: on('chant-baleines') }} className="tm-swim">
        <path d="M975 500 C 995 468, 1075 462, 1110 488 C 1125 500, 1136 494, 1150 478 L 1154 500 L 1170 488 C 1154 518, 1126 526, 1106 518 C 1064 536, 996 530, 975 500 Z" fill="url(#tm-whale)" />
        <path d="M995 508 C 1030 522, 1075 522, 1100 512" fill="none" stroke="#cfe6ff" strokeWidth="1.5" opacity="0.6" />
        <path d="M1040 515 q 8 14 22 12" fill="none" stroke="#2a5fb8" strokeWidth="3" strokeLinecap="round" />
        <circle cx="996" cy="494" r="3" fill="#fff" />
        <path d="M1010 470 q -6 -16 -14 -22 M1010 470 q 0 -18 2 -26 M1010 470 q 8 -14 18 -18" stroke="#e6f6ff" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
      <g style={{ opacity: 1 - on('chant-baleines') }}>
        <path d="M1030 420 L1124 420 L1110 436 L1044 436 Z" fill="#4b4a52" />
        <rect x="1050" y="408" width="40" height="12" fill="#6a3b3b" />
        <rect x="1094" y="398" width="12" height="22" fill="#4b4a52" />
        <g filter="url(#tm-blur)" fill="#6f6a66" className="tm-smoke">
          <circle cx="1100" cy="386" r="9" />
          <circle cx="1088" cy="368" r="13" />
        </g>
      </g>
      <g style={{ opacity: on('chant-baleines') }} className="tm-bob">
        <path d="M1030 420 L1124 420 L1110 436 L1044 436 Z" fill="#f2f4ff" />
        <path d="M1077 416 L1077 340 L1118 412 Z" fill="#ffffff" />
        <path d="M1073 416 L1073 356 L1044 412 Z" fill="#ffd27a" />
      </g>

      {/* ---------- foreground: bare trees in 2026, a blooming meadow in 2046 ---------- */}
      <path d="M0 560 L0 522 Q 150 500 300 516 Q 450 532 600 512 Q 750 496 860 516 L870 560 Z" style={{ fill: mix([25, 22, 9], [140, 45, 9], land * 0.5 + air * 0.5) }} />
      <g style={{ opacity: 1 - land }} stroke="#3a2c22" strokeWidth="3" strokeLinecap="round" fill="none">
        {[60, 340, 505].map((x) => (
          <path key={x} d={`M${x} 530 L${x} 470 M${x} 492 L${x - 18} 474 M${x} 482 L${x + 16} 462 M${x - 10} 482 L${x - 20} 470 M${x + 8} 470 L${x + 18} 466`} />
        ))}
      </g>
      <g style={{ opacity: land }}>
        <Tree x={60} y={532} s={1.9} />
        <Tree x={340} y={530} s={1.6} tone={1} />
        <Tree x={505} y={528} s={1.7} />
        {[110, 150, 200, 240, 410, 460, 520, 560, 620, 770, 820].map((x, i) => (
          <circle key={x} cx={x} cy={528 + (i % 3) * 7} r="3.2" fill={['#ff7aa8', '#ffd27a', '#c58bff', '#7fd4ff'][i % 4]} />
        ))}
      </g>

      {/* ---------- robots working with people ---------- */}
      {/* farmer greeting the solar weeders */}
      <g style={{ opacity: on('desherbeur-solaire') }}>
        <Person x={236} y={440} shirt="#ffb84d" hat="#f2d16b" />
        <path d="M236 418 l8 -8" stroke="#ffb84d" strokeWidth="2.5" strokeLinecap="round" className="tm-wave-hand" style={{ transformOrigin: '236px 418px' }} />
      </g>

      {/* builder: bent under the load, then upright in the soft exosuit */}
      <g transform="translate(420 512) scale(1.5)">
        <g style={{ opacity: 1 - on('exosquelette-doux') }}>
          <Person x={0} y={0} shirt="#8a8f9a" bent />
          <rect x="-9" y="-29" width="15" height="11" rx="1.5" fill="#b07a45" stroke="#7a5230" transform="rotate(-25 -2 -24)" />
          <circle cx="15" cy="-22" r="1.3" fill="#7fd4ff" className="tm-blink" />
        </g>
        <g style={{ opacity: on('exosquelette-doux') }}>
          <Person x={0} y={0} shirt="#3b6cb2" hat="#ffcc00" />
          <path d="M-2.5 -21 L-2.5 -10 L-4 0 M2.5 -10 L4 0" stroke="#a6ff5c" strokeWidth="1.4" fill="none" filter="url(#tm-blur)" />
          <path d="M-2.5 -21 L-2.5 -10 L-4 0 M2.5 -10 L4 0" stroke="#d9ffb8" strokeWidth="1" fill="none" />
          <rect x="4" y="-24" width="11" height="8" rx="1.2" fill="#c98b4f" stroke="#7a5230" />
          <rect x="5" y="-32" width="10" height="8" rx="1.2" fill="#d9a066" stroke="#7a5230" />
          <path d="M0 -18 L5 -19" stroke="#3b6cb2" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>

      {/* e-waste heap, then the recycling robot sorting phones on a belt */}
      <g style={{ opacity: 1 - on('robot-recycleur') }}>
        <path d="M560 516 Q 590 476 622 486 Q 650 470 680 516 Z" fill="#4a4650" />
        {[
          [580, 500, 20],
          [600, 488, -30],
          [626, 494, 60],
          [650, 502, -10],
          [612, 506, 15],
        ].map(([x, y, r]) => (
          <rect key={x} x={x} y={y} width="10" height="6" rx="1" fill={x % 3 ? '#2b2b33' : '#6a6f7a'} stroke="#9a9aa6" strokeWidth="0.6" transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <circle cx="632" cy="466" r="10" fill="#6f6a66" filter="url(#tm-blur)" />
      </g>
      <g style={{ opacity: on('robot-recycleur') }}>
        <rect x="548" y="500" width="90" height="7" rx="3.5" fill="#3a3a48" />
        {[556, 574, 592, 610, 628].map((x) => (
          <circle key={x} cx={x} cy="511" r="3" fill="#6a6f7a" />
        ))}
        <g className="tm-belt">
          {[552, 576, 600].map((x) => (
            <rect key={x} x={x} y="493" width="10" height="7" rx="1.2" fill="#2b2b33" stroke="#7fd4ff" strokeWidth="0.8" />
          ))}
        </g>
        {/* robot body */}
        <rect x="646" y="486" width="22" height="26" rx="5" fill="#a6ff5c" />
        <rect x="650" y="474" width="14" height="12" rx="3" fill="#c9ff9a" />
        <circle cx="654" cy="480" r="1.8" fill="#05060f" />
        <circle cx="660" cy="480" r="1.8" fill="#05060f" />
        <path d="M657 474 L657 468" stroke="#c9ff9a" strokeWidth="1.5" />
        <circle cx="657" cy="467" r="1.8" fill="#ff4f6d" className="tm-blink" />
        {/* arm reaching the belt */}
        <g className="tm-arm" style={{ transformOrigin: '648px 492px' }}>
          <path d="M648 492 L630 482 L620 492" stroke="#c9ff9a" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M617 489 l-3 5 M623 489 l3 5" stroke="#c9ff9a" strokeWidth="2" strokeLinecap="round" />
        </g>
        <rect x="674" y="492" width="22" height="20" rx="3" fill="#2fbf6a" />
        <text x="685" y="507" textAnchor="middle" fontSize="12" fill="#eafff0">♻</text>
        <Person x={712} y={514} s={1.4} shirt="#c58bff" />
      </g>

      {/* robot tutor walking with a child */}
      <g style={{ opacity: on('ecole-ouverte') }} className="tm-walk">
        <g transform="translate(790 512)">
          <rect x="-9" y="-22" width="18" height="17" rx="5" fill="#7fd4ff" />
          <rect x="-7" y="-34" width="14" height="11" rx="4" fill="#bfeaff" />
          <circle cx="-3" cy="-28.5" r="1.8" fill="#05060f" />
          <circle cx="3" cy="-28.5" r="1.8" fill="#05060f" />
          <rect x="-5" y="-19" width="10" height="7" rx="1" fill="#05060f" />
          <path d="M-3 -16 L3 -16 M-3 -14 L1 -14" stroke="#ffd27a" strokeWidth="1" />
          <circle cx="-5" cy="-3" r="3" fill="#3a3a48" />
          <circle cx="5" cy="-3" r="3" fill="#3a3a48" />
          <path d="M9 -16 L16 -12" stroke="#7fd4ff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <Person x={810} y={512} s={0.95} shirt="#ff7aa8" />
      </g>

      {/* ---------- birds when the air is clean ---------- */}
      <g style={{ opacity: clear }} fill="none" stroke="#1d1530" strokeWidth="2" strokeLinecap="round" className="tm-birds">
        {[
          [430, 200],
          [452, 190],
          [470, 206],
          [492, 196],
        ].map(([x, y]) => (
          <path key={x} d={`M${x} ${y} q 6 -6 12 0 q 6 -6 12 0`} />
        ))}
      </g>

      {/* ---------- smog and lens ---------- */}
      <rect width="1200" height="560" fill="url(#tm-haze)" style={{ opacity: 1 - air }} pointerEvents="none" />
      <rect width="1200" height="560" fill="url(#tm-vignette)" pointerEvents="none" />

      {/* ---------- labels: one per visible change ---------- */}
      {tags && (
        <g aria-hidden="true">
          {Object.keys(LABELS)
            .filter((id) => on(id) && titles.has(id))
            .map((id) => {
              const [title, y] = titles.get(id)!;
              return <Tag key={id} id={id} title={title} year={y} fresh={y === year} />;
            })}
        </g>
      )}

      <text x="36" y="84" className="tm-year">
        {year}
      </text>
    </svg>
  );
}
