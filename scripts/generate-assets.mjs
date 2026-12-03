/**
 * Asset pipeline (runs at build time, never in the browser):
 *  1. Splits content.mjs into public/data/rooms.json (small index) plus
 *     public/data/rooms/<id>.json (loaded on demand) and public/data/kb.json (AURA knowledge).
 *  2. Renders one themed cover per room (scripts/covers.mjs) and one procedural
 *     artwork per exhibit to AVIF and WebP at 2 widths
 *     (320w and 640w, 16:10). The browser picks the smallest format and size it supports.
 *
 * Usage: node scripts/generate-assets.mjs
 */
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { rooms } from './content.mjs';
import { coverSvg, hasCover } from './covers.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const WIDTHS = [320, 640];
const RATIO = 10 / 16;

/* ---------------- data ---------------- */
await rm(join(pub, 'data'), { recursive: true, force: true });
await mkdir(join(pub, 'data', 'rooms'), { recursive: true });

const index = rooms.map((r) => ({
  id: r.id,
  hue: r.hue,
  title: r.title,
  tagline: r.tagline,
  cover: hasCover(r.id) ? `room-${r.id}` : r.exhibits[0].id,
  count: r.exhibits.length,
}));
await writeFile(join(pub, 'data', 'rooms.json'), JSON.stringify(index));

for (const r of rooms) {
  await writeFile(join(pub, 'data', 'rooms', `${r.id}.json`), JSON.stringify(r));
}

// AURA knowledge: summaries only (bodies stay in room files) so the knowledge base stays small.
const kb = rooms.flatMap((r) =>
  r.exhibits.map((e) => ({
    room: r.id,
    roomTitle: r.title,
    id: e.id,
    year: e.year,
    title: e.title,
    text: { fr: `${e.summary.fr} ${e.body.fr}`, en: `${e.summary.en} ${e.body.en}` },
  })),
);
await writeFile(join(pub, 'data', 'kb.json'), JSON.stringify(kb));

/* ---------------- images ---------------- */
await rm(join(pub, 'img'), { recursive: true, force: true });
await mkdir(join(pub, 'img'), { recursive: true });

function rng(seedStr) {
  let h = 2166136261;
  for (const c of seedStr) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function artwork(hue, motif, seed) {
  const W = 1280;
  const H = 800;
  const r = rng(seed);
  const h2 = (hue + 40 + Math.floor(r() * 60)) % 360;
  let shapes = '';
  if (motif === 'rings') {
    const cx = W * (0.35 + r() * 0.3);
    const cy = H * (0.4 + r() * 0.2);
    for (let i = 0; i < 9; i++) {
      const rad = 60 + i * 55;
      shapes += `<ellipse cx="${cx}" cy="${cy}" rx="${rad * 1.6}" ry="${rad * 0.55}" transform="rotate(${-18 + i * 4} ${cx} ${cy})" fill="none" stroke="hsl(${(hue + i * 8) % 360} 95% ${70 - i * 4}%)" stroke-opacity="${0.9 - i * 0.08}" stroke-width="${3 + (i % 3)}"/>`;
    }
    shapes += `<circle cx="${cx}" cy="${cy}" r="70" fill="url(#core)"/>`;
  } else if (motif === 'grid') {
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 10; y++) {
        if (r() < 0.45) continue;
        const s = 30 + r() * 30;
        shapes += `<rect x="${x * 80 + 40 - s / 2}" y="${y * 80 + 40 - s / 2}" width="${s}" height="${s}" rx="8" fill="hsl(${(r() < 0.5 ? hue : h2)} 90% ${45 + r() * 30}%)" fill-opacity="${0.25 + r() * 0.7}"/>`;
      }
  } else if (motif === 'nodes') {
    const pts = Array.from({ length: 26 }, () => [r() * W, r() * H]);
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d < 260) shapes += `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${pts[j][0]}" y2="${pts[j][1]}" stroke="hsl(${hue} 90% 70%)" stroke-opacity="${(1 - d / 260) * 0.8}" stroke-width="2"/>`;
      }
    for (const [x, y] of pts) shapes += `<circle cx="${x}" cy="${y}" r="${5 + r() * 12}" fill="hsl(${h2} 95% 70%)"/>`;
  } else {
    for (let i = 0; i < 12; i++) {
      const y0 = 120 + i * 50;
      const a = 30 + r() * 70;
      const f = 1 + r() * 2;
      let d = `M0 ${y0}`;
      for (let x = 0; x <= W; x += 40) d += ` L${x} ${(y0 + Math.sin((x / W) * Math.PI * 2 * f + i) * a).toFixed(1)}`;
      shapes += `<path d="${d}" fill="none" stroke="hsl(${(hue + i * 6) % 360} 95% ${55 + i * 2}%)" stroke-opacity="${0.35 + i * 0.05}" stroke-width="${2 + (i % 4)}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="bg" cx="30%" cy="20%" r="100%"><stop offset="0" stop-color="hsl(${hue} 70% 22%)"/><stop offset="0.6" stop-color="hsl(${h2} 60% 8%)"/><stop offset="1" stop-color="#05060f"/></radialGradient>
    <radialGradient id="core"><stop offset="0" stop-color="#fff"/><stop offset="0.4" stop-color="hsl(${hue} 100% 70%)"/><stop offset="1" stop-color="hsl(${hue} 100% 50%)" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${shapes}
</svg>`;
}

let bytes = 0;
let files = 0;
// One themed cover per room (room-<id>), then one abstract artwork per exhibit.
const jobs = [
  ...rooms.filter((r) => hasCover(r.id)).map((r) => ({ id: `room-${r.id}`, svg: coverSvg(r) })),
  ...rooms.flatMap((room) => room.exhibits.map((ex) => ({ id: ex.id, svg: artwork(room.hue, ex.motif, ex.id) }))),
];
for (const { id, svg: markup } of jobs) {
  const svg = Buffer.from(markup);
  for (const w of WIDTHS) {
    const h = Math.round(w * RATIO);
    const base = sharp(svg, { density: 72 }).resize(w, h);
    const avif = await base.clone().avif({ quality: 50, effort: 6 }).toBuffer();
    const webp = await base.clone().webp({ quality: 72, effort: 6 }).toBuffer();
    await writeFile(join(pub, 'img', `${id}-${w}.avif`), avif);
    await writeFile(join(pub, 'img', `${id}-${w}.webp`), webp);
    bytes += avif.length + webp.length;
    files += 2;
  }
}
console.log(`data: ${rooms.length} rooms, kb ${kb.length} entries`);
console.log(`images: ${files} files, ${(bytes / 1024).toFixed(0)} KB total`);
