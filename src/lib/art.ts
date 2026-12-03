/**
 * Procedural artwork, generated in the browser (same style as the build-time
 * images of scripts/generate-assets.mjs). Used by the Inventor cards and the
 * quiz certificate. Deterministic: the same seed always draws the same picture.
 */
export type Motif = 'rings' | 'grid' | 'nodes' | 'waves';
export const MOTIFS: Motif[] = ['rings', 'grid', 'nodes', 'waves'];

export function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The <defs> and shapes of one 1280×800 artwork, to embed in a larger SVG. */
export function artParts(hue: number, motif: Motif, seed: string, id = 'a') {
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
    shapes += `<circle cx="${cx}" cy="${cy}" r="70" fill="url(#${id}core)"/>`;
  } else if (motif === 'grid') {
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 10; y++) {
        if (r() < 0.45) continue;
        const s = 30 + r() * 30;
        shapes += `<rect x="${x * 80 + 40 - s / 2}" y="${y * 80 + 40 - s / 2}" width="${s}" height="${s}" rx="8" fill="hsl(${r() < 0.5 ? hue : h2} 90% ${45 + r() * 30}%)" fill-opacity="${(0.25 + r() * 0.7).toFixed(2)}"/>`;
      }
  } else if (motif === 'nodes') {
    const pts = Array.from({ length: 26 }, () => [r() * W, r() * H]);
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (d < 260)
          shapes += `<line x1="${pts[i][0].toFixed(0)}" y1="${pts[i][1].toFixed(0)}" x2="${pts[j][0].toFixed(0)}" y2="${pts[j][1].toFixed(0)}" stroke="hsl(${hue} 90% 70%)" stroke-opacity="${((1 - d / 260) * 0.8).toFixed(2)}" stroke-width="2"/>`;
      }
    for (const [x, y] of pts) shapes += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(5 + r() * 12).toFixed(1)}" fill="hsl(${h2} 95% 70%)"/>`;
  } else {
    for (let i = 0; i < 12; i++) {
      const y0 = 120 + i * 50;
      const a = 30 + r() * 70;
      const f = 1 + r() * 2;
      let d = `M0 ${y0}`;
      for (let x = 0; x <= W; x += 40) d += ` L${x} ${(y0 + Math.sin((x / W) * Math.PI * 2 * f + i) * a).toFixed(1)}`;
      shapes += `<path d="${d}" fill="none" stroke="hsl(${(hue + i * 6) % 360} 95% ${55 + i * 2}%)" stroke-opacity="${(0.35 + i * 0.05).toFixed(2)}" stroke-width="${2 + (i % 4)}"/>`;
    }
  }
  const defs = `<radialGradient id="${id}bg" cx="30%" cy="20%" r="100%"><stop offset="0" stop-color="hsl(${hue} 70% 22%)"/><stop offset="0.6" stop-color="hsl(${h2} 60% 8%)"/><stop offset="1" stop-color="#05060f"/></radialGradient><radialGradient id="${id}core"><stop offset="0" stop-color="#fff"/><stop offset="0.4" stop-color="hsl(${hue} 100% 70%)"/><stop offset="1" stop-color="hsl(${hue} 100% 50%)" stop-opacity="0"/></radialGradient>`;
  return { defs, body: `<rect width="${W}" height="${H}" fill="url(#${id}bg)"/>${shapes}` };
}

/** A standalone artwork as an SVG string. */
export function artSvg(hue: number, motif: Motif, seed: string) {
  const { defs, body } = artParts(hue, motif, seed);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800"><defs>${defs}</defs>${body}</svg>`;
}

export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const escapeXml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);

/** Greedy word wrap for SVG <text> (SVG has no automatic line breaks). */
export function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > maxChars) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}
