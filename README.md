# HUMANITY 2046: Lightning Experience

Nuit de l'Info 2026, G1, side challenge S1 (Red Bull: **Big Ideas. Small Footprint. Maximum Performance.**)

HUMANITY 2046 is an immersive, bilingual (FR/EN) digital museum about 24 imaginary inventions from 2030 to 2046, in 6 rooms. It is designed to stay well under the **300 MB** memory limit. The peak measured on the production build is **152.7 MB** for renderer + GPU; see [PERFORMANCE.md](PERFORMANCE.md).

## Features

| Route | Content |
|---|---|
| `/` | Home and the 6 rooms |
| `/salles/:id` | One room: its exhibits, AVIF/WebP artwork, "read more" text, "Ask AURA" button |
| `/musee` | Museum, a 3D hall (three.js): pillars you can hover, drag and click to enter a room. A plain list of rooms is shown when WebGL is unavailable or reduced motion is on |
| `/aura` | AURA, the guide: local demo mode (keyword search), or Claude through the server |
| `/inventeur` | The Inventor: field + challenge + constraint → an invention for 2046 (local, deterministic, saved in the browser) |

Also included: FR/EN switch, keyboard and screen-reader accessibility (skip link, focus moved on navigation, `aria-live`), and an internal performance dashboard (**Alt+Shift+P**).

## Getting started

Requires Node.js 22 or later.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Script | Purpose |
|---|---|
| `npm run dev` | Development server (with the perf dashboard) |
| `npm run build` | Typecheck, then production build in `dist/` |
| `npm run preview` | Serve `dist/` on http://localhost:4173 (COOP/COEP headers set) |
| `npm run api` | AURA server + production `dist/` server on http://127.0.0.1:8787 |
| `npm run assets` | Regenerate `public/data` and `public/img` from `scripts/content.mjs` |
| `npm run measure` | Measure real memory in Chrome/Edge (see PERFORMANCE.md) |
| `npm run typecheck` | TypeScript only |

### Turning on AI for AURA (optional)

Without any setup, AURA answers locally from the knowledge base, at no cost. To answer with Claude:

```bash
cp .env.example .env
# in .env: ANTHROPIC_API_KEY=...   and   VITE_AURA_REMOTE=true
npm run build
npm run api          # serves the site AND /api/aura on http://127.0.0.1:8787
```

The key stays on the server and is never bundled. The model comes from `AURA_MODEL` (default `claude-haiku-5-5`). The whole museum is sent as a cached system prompt, so each question costs only a few tokens. The server limits request size and rate per IP. If the API fails, AURA falls back to its local answer and says so.

In development, `npm run dev` sends `/api` to `npm run api`.

## Structure

```
index.html                  HTML shell
src/
  main.tsx, App.tsx         entry point, layout, lazy routes
  pages/                    Home, Room, Museum3D, Aura, Inventor, NotFound
  components/               Picture (AVIF/WebP), Status
  lib/                      router (History API), data (LRU + abort), i18n, settings (WebGL check), search
  performance/              resource tracker, memory monitor, metrics, budgets, dashboard
  styles.css
server/server.mjs           AURA API (Anthropic SDK) + static server
scripts/                    content.mjs (content), generate-assets.mjs, measure-memory.mjs
public/                     generated data and images, _headers / _redirects (Netlify, Cloudflare Pages)
```

## Deployment

- **Vercel** (recommended): import the GitHub repo; `vercel.json` sets the build, the SPA fallback and the COOP/COEP headers, and `api/aura.js` serves AURA. Add `ANTHROPIC_API_KEY` and `VITE_AURA_REMOTE=true` in Project Settings → Environment Variables to turn on Claude.
- **Static** (Netlify, Cloudflare Pages): publish `dist/`. `public/_headers` and `public/_redirects` set the COOP/COEP headers and the SPA fallback. AURA then runs in local mode.
- **Node** (with AI): `npm run build && npm run api`, behind a reverse proxy. Set `HOST=0.0.0.0` and `PORT` if needed.
