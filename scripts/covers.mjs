/**
 * One themed illustration per room (sun and panels, heart, whale, skyline,
 * satellite, mind, robot, wheat field), in the museum's neon line style and the
 * room's own hue. Drawn on a 640×400 grid, rendered by generate-assets.mjs.
 */
const c = (h, l = 66, s = 95) => `hsl(${((h % 360) + 360) % 360} ${s}% ${l}%)`;

function stars(seed, n, maxY = 400) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296);
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${(r() * 640).toFixed(1)}" cy="${(r() * maxY).toFixed(1)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="#fff" fill-opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`;
  return s;
}

const range = (n) => [...Array(n).keys()];

const scenes = {
  energie: (h) => `
    <circle cx="320" cy="250" r="78" fill="url(#sun)"/>
    ${range(16).map((i) => { const a = (i / 16) * Math.PI * 2; const r1 = 98, r2 = i % 2 ? 128 : 150;
      return `<line x1="${320 + Math.cos(a) * r1}" y1="${250 + Math.sin(a) * r1}" x2="${320 + Math.cos(a) * r2}" y2="${250 + Math.sin(a) * r2}"/>`; }).join('')}
    <rect x="0" y="300" width="640" height="100" fill="#05060f" stroke="none"/>
    <line x1="0" y1="300" x2="640" y2="300"/>
    ${[30, 150, 400].map((x) => `<polygon points="${x},325 ${x + 100},325 ${x + 125},370 ${x + 25},370" fill="${c(h, 30, 70)}" fill-opacity="0.35"/>
      <line x1="${x + 50}" y1="325" x2="${x + 75}" y2="370"/><line x1="${x + 12}" y1="347" x2="${x + 112}" y2="347"/>`).join('')}
    <g stroke="${c(h + 30, 80)}"><line x1="565" y1="300" x2="565" y2="130"/><circle cx="565" cy="125" r="6"/>
      ${[-90, 30, 150].map((d) => { const a = (d * Math.PI) / 180; return `<line x1="565" y1="125" x2="${565 + Math.cos(a) * 75}" y2="${125 + Math.sin(a) * 75}" stroke-width="5"/>`; }).join('')}</g>`,

  sante: (h) => `
    <path d="M320 318 C 190 230, 205 100, 320 158 C 435 100, 450 230, 320 318 Z" fill="${c(h, 40)}" fill-opacity="0.25" stroke-width="5"/>
    <path d="M20 225 H215 l18 -45 l24 95 l26 -140 l24 120 l18 -30 H620" stroke="#fff" stroke-width="4"/>
    <g stroke="${c(h + 40, 72)}">${range(14).map((i) => { const y = 50 + i * 22, dx = Math.sin(i * 0.7) * 28;
      return `<line x1="${560 - dx}" y1="${y}" x2="${560 + dx}" y2="${y}" stroke-opacity="0.6"/><circle cx="${560 - dx}" cy="${y}" r="4" fill="${c(h + 40, 72)}"/><circle cx="${560 + dx}" cy="${y}" r="4" fill="${c(h, 70)}"/>`; }).join('')}</g>
    <g stroke="${c(h, 75)}" stroke-width="7"><line x1="80" y1="70" x2="80" y2="130"/><line x1="50" y1="100" x2="110" y2="100"/></g>`,

  oceans: (h) => `
    ${range(4).map((i) => `<path d="M0 ${70 + i * 18} ${range(9).map((k) => `Q ${k * 80 + 40} ${70 + i * 18 + (k % 2 ? -14 : 14)} ${k * 80 + 80} ${70 + i * 18}`).join(' ')}" stroke-opacity="${0.9 - i * 0.2}"/>`).join('')}
    <path d="M170 255 C 210 190, 360 180, 425 232 C 455 258, 478 246, 505 218 L 512 256 L 538 232 C 505 290, 455 302, 420 292 C 340 325, 215 312, 170 255 Z" fill="${c(h, 35)}" fill-opacity="0.45" stroke-width="4"/>
    <circle cx="225" cy="245" r="5" fill="#fff"/>
    <path d="M262 198 Q 255 170 236 160 M262 198 Q 262 168 262 152 M262 198 Q 270 170 288 160" stroke="#fff" stroke-opacity="0.8"/><path d="M200 270 Q 260 290 330 282" stroke-opacity="0.6"/>
    <g stroke="${c(h - 70, 60)}">${[50, 85, 575, 605].map((x, i) => `<path d="M${x} 400 C ${x - 25} 350, ${x + 25} 310, ${x} 260 C ${x - 22} 215, ${x + 20} 185, ${x + (i % 2 ? 6 : -6)} ${150 + i * 12}"/>`).join('')}</g>
    ${[[300, 160, 6], [318, 135, 4], [292, 112, 3], [470, 190, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" stroke-opacity="0.7"/>`).join('')}`,

  villes: (h) => `
    <path d="M0 95 L640 150" stroke="${c(h + 40, 75)}" stroke-opacity="0.8"/>
    <g transform="translate(410 126)"><line x1="0" y1="0" x2="0" y2="16"/><rect x="-22" y="16" width="44" height="30" rx="8" fill="${c(h, 40)}" fill-opacity="0.4"/></g>
    ${[[40, 210, 70], [120, 150, 80], [210, 230, 60], [280, 120, 90], [380, 190, 70], [460, 160, 80], [550, 220, 70]].map(([x, y, w], i) => `
      <rect x="${x}" y="${y}" width="${w}" height="${330 - y}" fill="${c(h, 25, 60)}" fill-opacity="0.5"/>
      ${range(Math.floor((330 - y - 20) / 34)).map((r) => `<line x1="${x + 14}" y1="${y + 22 + r * 34}" x2="${x + w - 14}" y2="${y + 22 + r * 34}" stroke-opacity="0.45" stroke-dasharray="8 10"/>`).join('')}
      ${i % 2 === 0 ? `<g stroke="${c(120, 60)}"><line x1="${x + w / 2}" y1="${y}" x2="${x + w / 2}" y2="${y - 16}"/><circle cx="${x + w / 2}" cy="${y - 28}" r="14" fill="${c(120, 40)}" fill-opacity="0.5"/></g>` : ''}`).join('')}
    <line x1="0" y1="330" x2="640" y2="330"/>
    <g stroke="${c(120, 60)}">${[20, 100, 190, 270, 360, 450, 530, 620].map((x) => `<line x1="${x}" y1="330" x2="${x}" y2="352"/><circle cx="${x}" cy="364" r="12" fill="${c(120, 40)}" fill-opacity="0.5"/>`).join('')}</g>`,

  espace: (h) => `
    ${stars('espace', 70)}
    <circle cx="320" cy="640" r="330" fill="${c(210, 35, 70)}" fill-opacity="0.35" stroke="${c(200, 65)}" stroke-width="4"/>
    <path d="M60 400 Q 320 260 580 400" stroke="${c(200, 70)}" stroke-opacity="0.4"/>
    <ellipse cx="320" cy="330" rx="330" ry="80" stroke-dasharray="6 10" stroke-opacity="0.5"/>
    <circle cx="110" cy="95" r="34" fill="${c(h, 85, 20)}" fill-opacity="0.25" stroke="${c(h, 85, 30)}"/>
    <circle cx="100" cy="85" r="7" stroke-opacity="0.6"/><circle cx="122" cy="108" r="5" stroke-opacity="0.6"/>
    <g transform="translate(430 150) rotate(-18)">
      <rect x="-20" y="-16" width="40" height="32" rx="6" fill="${c(h, 40)}" fill-opacity="0.5"/>
      <line x1="-20" y1="0" x2="-40" y2="0"/><line x1="20" y1="0" x2="40" y2="0"/>
      ${[-120, 40].map((x) => `<rect x="${x}" y="-18" width="80" height="36" fill="${c(h + 20, 45)}" fill-opacity="0.35"/><line x1="${x + 27}" y1="-18" x2="${x + 27}" y2="18"/><line x1="${x + 53}" y1="-18" x2="${x + 53}" y2="18"/>`).join('')}
      <line x1="0" y1="16" x2="0" y2="34"/><path d="M-14 42 Q 0 30 14 42"/>
    </g>`,

  esprit: (h) => {
    const pts = [[285, 140], [340, 115], [395, 150], [310, 190], [370, 205], [420, 200], [280, 235], [345, 255], [400, 250]];
    const links = [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [2, 5], [3, 4], [4, 5], [3, 6], [3, 7], [4, 7], [4, 8], [5, 8], [6, 7], [7, 8]];
    return `${stars('esprit', 30)}
    <path d="M245 360 L245 312 C 195 296, 182 240, 196 200 C 205 118, 268 70, 340 72 C 425 74, 478 132, 470 205 L 498 252 L 470 262 L 472 296 C 472 312, 456 320, 434 316 L 404 312 L 404 360" fill="${c(h, 30, 60)}" fill-opacity="0.35" stroke-width="5"/>
    <g stroke="${c(h + 40, 75)}" stroke-opacity="0.7">${links.map(([a, b]) => `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}"/>`).join('')}</g>
    ${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 6 : 9}" fill="${i % 2 ? c(h, 75) : '#fff'}" stroke="none"/>`).join('')}
    ${[[110, 140], [90, 230], [540, 120]].map(([x, y]) => `<path d="M${x} ${y} q 12 -18 24 0 q 12 18 24 0" stroke-opacity="0.6"/>`).join('')}`;
  },

  robots: (h) => `
    <line x1="80" y1="355" x2="560" y2="355" stroke-opacity="0.6"/>
    <line x1="320" y1="92" x2="320" y2="58"/><circle cx="320" cy="50" r="9" fill="${c(h + 60, 75)}"/>
    <rect x="255" y="92" width="130" height="96" rx="22" fill="${c(h, 30, 60)}" fill-opacity="0.5" stroke-width="5"/>
    <circle cx="293" cy="135" r="14" fill="#fff" stroke="none"/><circle cx="347" cy="135" r="14" fill="#fff" stroke="none"/>
    <circle cx="296" cy="137" r="6" fill="#05060f" stroke="none"/><circle cx="350" cy="137" r="6" fill="#05060f" stroke="none"/>
    <path d="M298 164 Q 320 178 342 164"/>
    <line x1="243" y1="128" x2="255" y2="128"/><line x1="385" y1="128" x2="397" y2="128"/>
    <rect x="300" y="188" width="40" height="14"/>
    <rect x="240" y="202" width="160" height="118" rx="22" fill="${c(h, 30, 60)}" fill-opacity="0.5" stroke-width="5"/>
    <circle cx="320" cy="255" r="22" fill="${c(h + 60, 60)}" fill-opacity="0.5"/><path d="M310 255 l7 8 l14 -16" stroke="#fff"/>
    <path d="M240 222 Q 200 250 196 300" stroke-width="7"/><circle cx="196" cy="312" r="12"/>
    <path d="M400 222 Q 440 200 452 158" stroke-width="7"/><circle cx="456" cy="146" r="12"/>
    <path d="M478 120 q 14 6 12 22 M492 104 q 24 12 20 42" stroke="${c(h + 60, 75)}" stroke-opacity="0.7"/>
    <rect x="268" y="320" width="34" height="30" rx="6"/><rect x="338" y="320" width="34" height="30" rx="6"/>
    ${[[120, 120], [520, 260], [140, 280]].map(([x, y]) => `<g stroke-opacity="0.55"><circle cx="${x}" cy="${y}" r="14"/>${range(6).map((i) => { const a = (i / 6) * Math.PI * 2; return `<line x1="${x + Math.cos(a) * 14}" y1="${y + Math.sin(a) * 14}" x2="${x + Math.cos(a) * 21}" y2="${y + Math.sin(a) * 21}" stroke-width="5"/>`; }).join('')}</g>`).join('')}`,

  agriculture: (h) => {
    const wheat = (x, y, s) => `<g stroke="${c(45, 70)}"><path d="M${x} 400 Q ${x + 6 * s} ${y + 90} ${x + 4 * s} ${y}"/>${range(6).map((i) => `<ellipse cx="${x + 4 * s + (i % 2 ? 8 : -8)}" cy="${y + 8 + i * 15}" rx="5" ry="10" transform="rotate(${i % 2 ? 30 : -30} ${x + 4 * s + (i % 2 ? 8 : -8)} ${y + 8 + i * 15})" fill="${c(45, 55)}" fill-opacity="0.6"/>`).join('')}</g>`;
    return `
    <circle cx="470" cy="105" r="46" fill="url(#sun)"/>
    <path d="M0 215 Q 120 165 250 205 Q 380 240 470 195 Q 560 160 640 200" stroke="${c(120, 60)}"/>
    <path d="M0 215 Q 120 165 250 205 Q 380 240 470 195 Q 560 160 640 200 L 640 400 L 0 400 Z" fill="${c(h, 22, 60)}" fill-opacity="0.6" stroke="none"/>
    <g stroke="${c(110, 55)}" stroke-opacity="0.75">${range(13).map((i) => `<line x1="${320 + (i - 6) * 10}" y1="225" x2="${320 + (i - 6) * 120}" y2="400"/>`).join('')}</g>
    <g stroke="${c(110, 65)}"><path d="M320 330 L320 290"/><path d="M320 300 Q 300 280 286 290 Q 300 304 320 300"/><path d="M320 292 Q 342 270 356 282 Q 342 298 320 292"/></g>
    ${wheat(50, 230, 1)}${wheat(95, 255, -1)}${wheat(560, 240, 1)}${wheat(600, 265, -1)}`;
  },
};

export const hasCover = (id) => id in scenes;

export function coverSvg(room) {
  const h = room.hue;
  const draw = scenes[room.id];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 640 400">
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="${c(h, 22, 70)}"/><stop offset="0.65" stop-color="${c(h + 40, 7, 60)}"/><stop offset="1" stop-color="#05060f"/></radialGradient>
    <radialGradient id="sun"><stop offset="0" stop-color="#fff"/><stop offset="0.45" stop-color="${c(h, 70, 100)}"/><stop offset="1" stop-color="${c(h, 50, 100)}" stop-opacity="0.15"/></radialGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="640" height="400" fill="url(#bg)"/>
  <g filter="url(#glow)" fill="none" stroke="${c(h)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${draw ? draw(h) : ''}</g>
</svg>`;
}
