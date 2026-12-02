# Performance and memory: HUMANITY 2046

**Challenge:** the experience must stay under **300 MB** of memory.
Every number below was **measured**. None is estimated. To reproduce them, see [Measuring](#measuring).

## Measured results

Measured on 2026-12-02 with Microsoft Edge (Chromium), headless, on Windows 11, using the production build (`npm run build && npm run preview`, then `npm run measure`, 3D enabled with `?lite=0`, 3 stress loops):

| Step | Route | JS heap | DOM nodes | Renderer process | GPU process |
|---|---|---:|---:|---:|---:|
| initial | `/` | 1.5 MB | 178 | 17.3 MB | 48.6 MB |
| first visit | `/salles/energie` | 1.7 MB | 188 | 17.5 MB | 67.8 MB |
| first visit | `/musee-3d` (now `/musee`) | 3.9 MB | 101 | 26.4 MB | 126.3 MB |
| first visit | `/aura` | 3.2 MB | 90 | 22.1 MB | 70.0 MB |
| first visit | `/inventeur` | 3.3 MB | 222 | 21.4 MB | 82.9 MB |
| after stress loop 3 | all 10 routes × 3 | 3.6 MB | 222 | 26.5 MB | 108.3 MB |
| back home | `/` | 3.6 MB | 183 | 26.0 MB | 105.7 MB |

- **Peak renderer + GPU: 152.7 MB** for a 300 MB limit (about 49 % headroom).
- **JS heap growth after 30 navigations: +2.1 MB.** The heap levels off, so no leak was found. Listener and DOM counts return to their starting values on the home page.
- Process memory is the Windows **private working set** of the renderer and GPU processes. It is the same measure as the "Memory footprint" column in the browser's Task Manager (Shift+Esc). The GPU process is shared with the browser UI, so the sum is an upper bound for the tab.
- These numbers come from one machine. Run `npm run measure` again on the target device. The full result is written to `perf-results/summary.json`.

## Budgets

Defined in [src/performance/performanceConfig.ts](src/performance/performanceConfig.ts). Apart from the official limit, they are internal targets.

| Budget | Value | Applies to |
|---|---:|---|
| initial | 100 MB | `/` |
| navigation | 150 MB | rooms, 404 |
| interactive | 220 MB | `/musee`, `/aura`, `/inventeur` |
| **official limit** | **300 MB** | everything (red at 270 MB) |

## What keeps memory low

**Download less**
- Each route is its own chunk. three.js (476 KB, 120 KB gzip) is only downloaded on `/musee` and is never preloaded on the home page. The first load is React (69 KB gzip), the app (6 KB gzip) and the CSS (2.5 KB gzip).
- Content is split at build time: a 1.3 KB index plus one ~2.5 KB file per room, loaded on demand. AURA's knowledge base (13 KB) is only fetched when the visitor asks a question.
- Images are procedural, generated at build time as AVIF with a WebP fallback at 320w and 640w (800 KB for all 96 files). They are lazy-loaded, use `decoding="async"` and have fixed dimensions, so the layout never shifts.
- There are no web fonts, no CDN and no UI or router library. The router is about 60 lines.

**Hold less**
- JSON is kept in an LRU cache of at most 4 entries. Requests are aborted when their page unmounts.
- AURA keeps at most 20 messages. The perf monitor keeps at most 60 samples and only runs while its panel is open.
- [resourceTracker](src/performance/resourceTracker.ts) counts every listener, observer, timer, rAF, fetch and WebGL resource. It stores counters, never the objects themselves. In development it warns when a count passes its threshold.

**Release everything**
- When the visitor leaves the 3D hall, the page disposes of every geometry and material, calls `renderer.dispose()` and `forceContextLoss()`, removes the canvas, cancels the render loop and removes every listener. The GPU process drops from 126 MB on `/musee-3d` to about 70 MB on `/aura` (table above).
- The render loop stops when the tab is hidden. The pixel ratio is capped at 1.5, a single geometry is shared by the 6 pillars, and the renderer asks for a `low-power` GPU.

**Adapt to the device**
- **Lite mode** turns off 3D, blur and animations. It is chosen before the first paint (see [index.html](index.html)) when `deviceMemory ≤ 2`, `hardwareConcurrency ≤ 2` or Save-Data is on. The visitor can switch it on or off in the header, or with `?lite=1` / `?lite=0`.
- `prefers-reduced-motion` turns off the 3D and all transitions.

## Measuring

1. **Automated, outside the page (reference numbers):**
   ```bash
   npm run build
   npm run preview            # terminal 1, http://localhost:4173
   npm run measure            # terminal 2
   # options: BROWSER_PATH=..., BASE_URL=..., LOOPS=5, LITE=1
   ```
   [scripts/measure-memory.mjs](scripts/measure-memory.mjs) drives Chrome or Edge, navigates through every route like a visitor, forces a GC before each sample, and reads process memory from the operating system.

2. **Inside the page:** press **Alt+Shift+P** to open the internal dashboard. It shows the JS heap (`performance.memory`), `measureUserAgentSpecificMemory()` (which needs the COOP/COEP headers that are already set), resource counts, network and navigation times. It is included in `npm run dev`, and in a production build only with `VITE_PERF_DASHBOARD=true`.

3. **By hand:** open the browser's Task Manager (Shift+Esc) and read the tab's "Memory footprint".
