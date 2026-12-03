# HUMANITY 2046: Lightning Experience

Nuit de l'Info 2026, G1, side challenge S1 (Red Bull: **Big Ideas. Small Footprint. Maximum Performance.**)

HUMANITY 2046 is an immersive, bilingual (FR/EN) digital museum about 60 imaginary inventions from 2030 to 2046, in 8 rooms. It is designed to stay well under the **300 MB** memory limit. The peak measured on the production build is **152.7 MB** for renderer + GPU; see [PERFORMANCE.md](PERFORMANCE.md).

## Features

| Route | Content |
|---|---|
| `/` | Home: aurora hero, four ways to visit, the 8 rooms (6 to 9 exhibits each), a 2030 → 2046 timeline of all 60 inventions |
| `/visite` | **Guided tour**: AURA narrates every room out loud (browser speech synthesis), with auto-advance, progress bar and keyboard control |
| `/salles/:id` | One room: its exhibits, artwork, full text, "Ask AURA" button. `#exhibit` links scroll to and highlight one exhibit |
| `/musee` | Museum, a 3D hall (three.js): pillars you can hover, drag and click to enter a room |
| `/aura` | **AURA**, the guide: understands inventions, rooms, years, "surprise me" and follow-ups; suggestions, typing effect, microphone and read-aloud. Uses Gemini (free) or Claude when a key is configured |
| `/inventeur` | **Inventor**: field + challenge + constraint → a full invention file (problem, how, impact, catch) with generated art, downloadable as a PNG card |
| `/temps` | **Time machine**: a slider from 2026 to 2046 transforms one scene (smog, cars, plastic → clean sky, garden streets, the whale back), each change tied to a museum invention, with live indicators |
| `/quiz` | **Ready for 2046?**: 6 generated questions, rank, downloadable PNG certificate |

Everything works **without any API key**: voice uses the browser's Web Speech API, images are drawn in the browser. Also included: FR/EN switch, keyboard and screen-reader accessibility, and an internal performance dashboard (**Alt+Shift+P**).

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

Without any setup, AURA answers locally from the knowledge base, at no cost. To answer with a real AI, either **Gemini (free tier)** or **Claude**:

```bash
cp .env.example .env
# in .env:  GEMINI_API_KEY=...  (free key: https://aistudio.google.com/apikey)
#      or:  ANTHROPIC_API_KEY=...
# and:      VITE_AURA_REMOTE=true
npm run build
npm run api          # serves the site AND /api/aura on http://127.0.0.1:8787
```

Gemini is used when `GEMINI_API_KEY` is set (model from `GEMINI_MODEL`, default `gemini-3.1-flash-lite`), otherwise Claude (model from `AURA_MODEL`, default `claude-haiku-5-5`). `AURA_PROVIDER=gemini|anthropic` forces one. `GET /api/health` shows which is active. The key stays on the server and is never bundled. The whole museum is sent as the system prompt, so AURA answers only from the exhibits. The server limits request size and rate per IP. If the AI fails (no key, quota reached, timeout), AURA falls back to its local answer and says so: the demo never breaks.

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
server/aura-core.mjs        AURA logic: Gemini (REST) or Claude (Anthropic SDK), validation, rate limit
server/server.mjs           local AURA API + static server
api/aura.js                 the same AURA API as a Vercel function
scripts/                    content.mjs (content), generate-assets.mjs, measure-memory.mjs
public/                     generated data and images, _headers / _redirects (Netlify, Cloudflare Pages)
```

## Deployment

- **Vercel** (recommended): import the GitHub repo; `vercel.json` sets the build, the SPA fallback and the COOP/COEP headers, and `api/aura.js` serves AURA. Add `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) and `VITE_AURA_REMOTE=true` in Project Settings → Environment Variables, then redeploy, to turn on the AI.
- **Static** (Netlify, Cloudflare Pages): publish `dist/`. `public/_headers` and `public/_redirects` set the COOP/COEP headers and the SPA fallback. AURA then runs in local mode.
- **Node** (with AI): `npm run build && npm run api`, behind a reverse proxy. Set `HOST=0.0.0.0` and `PORT` if needed.
