/**
 * memoryMonitor: reads REAL memory measurements where the browser exposes them.
 * It never estimates or makes up a value: if an API is missing, the sample says so.
 *
 * - performance.memory (Chromium only, non-standard): JS heap of this page's V8
 *   isolate. Quantised and approximate unless Chrome runs with
 *   --enable-precise-memory-info. It is NOT the tab's memory.
 * - performance.measureUserAgentSpecificMemory() (Chromium 89+, needs
 *   crossOriginIsolated): JS plus DOM memory attributed to this page. Results are
 *   delayed until the next GC (it can take up to about 20 s) and are still not
 *   the renderer process footprint.
 *
 * Total tab memory (renderer process: heap, DOM, layers, decoded images, GPU
 * shared memory and so on) is only visible in Chrome's Task Manager (Shift+Esc) or
 * from outside the page. See PERFORMANCE.md and scripts/measure-memory.mjs.
 *
 * The monitor only runs while the dev dashboard is open (startMonitor / stop), so
 * visitors never pay for it.
 */
import { MB, MONITOR } from './performanceConfig';
import { trackedInterval } from './resourceTracker';

type ChromiumMemory = { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number };
type UASMResult = { bytes: number; breakdown: Array<{ bytes: number; types: string[] }> };

export type MemorySample = {
  t: number;
  route: string;
  /** performance.memory.usedJSHeapSize in MB, or null if the API is unavailable */
  jsHeapUsedMB: number | null;
  jsHeapTotalMB: number | null;
  jsHeapLimitMB: number | null;
};

export type UAMemorySample =
  | { t: number; route: string; totalMB: number; jsMB: number; domMB: number }
  | { t: number; route: string; error: string };

export const support = {
  get performanceMemory(): boolean {
    return typeof (performance as unknown as { memory?: ChromiumMemory }).memory?.usedJSHeapSize === 'number';
  },
  get uaSpecificMemory(): boolean {
    return typeof (performance as unknown as { measureUserAgentSpecificMemory?: unknown }).measureUserAgentSpecificMemory === 'function';
  },
  get crossOriginIsolated(): boolean {
    return globalThis.crossOriginIsolated === true;
  },
};

const samples: MemorySample[] = [];
let lastUA: UAMemorySample | null = null;
let uaInFlight = false;
const listeners = new Set<() => void>();
let stopTimers: (() => void) | null = null;

const round = (b: number) => Math.round((b / MB) * 10) / 10;

export function readHeap(): MemorySample {
  const m = (performance as unknown as { memory?: ChromiumMemory }).memory;
  const ok = !!m && typeof m.usedJSHeapSize === 'number';
  return {
    t: Date.now(),
    route: location.pathname,
    jsHeapUsedMB: ok ? round(m!.usedJSHeapSize) : null,
    jsHeapTotalMB: ok ? round(m!.totalJSHeapSize) : null,
    jsHeapLimitMB: ok ? round(m!.jsHeapSizeLimit) : null,
  };
}

export async function measureUA(): Promise<UAMemorySample> {
  const route = location.pathname;
  const fn = (performance as unknown as { measureUserAgentSpecificMemory?: () => Promise<UASMResult> }).measureUserAgentSpecificMemory;
  if (typeof fn !== 'function') return { t: Date.now(), route, error: 'API not supported by this browser' };
  if (!support.crossOriginIsolated) return { t: Date.now(), route, error: 'Page is not cross-origin isolated (COOP/COEP headers missing)' };
  try {
    const r = await fn.call(performance);
    let js = 0;
    let dom = 0;
    for (const b of r.breakdown) {
      if (b.types.includes('JavaScript')) js += b.bytes;
      if (b.types.includes('DOM')) dom += b.bytes;
    }
    return { t: Date.now(), route, totalMB: round(r.bytes), jsMB: round(js), domMB: round(dom) };
  } catch (e) {
    return { t: Date.now(), route, error: e instanceof Error ? e.message : String(e) };
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function pushSample() {
  samples.push(readHeap());
  if (samples.length > MONITOR.maxSamples) samples.splice(0, samples.length - MONITOR.maxSamples);
  emit();
}

async function pushUA() {
  if (uaInFlight) return;
  uaInFlight = true;
  lastUA = await measureUA();
  uaInFlight = false;
  emit();
}

export function startMonitor(): () => void {
  if (stopTimers) return stopTimers;
  pushSample();
  void pushUA();
  const a = trackedInterval(pushSample, MONITOR.heapIntervalMs, 'memoryMonitor.heap');
  const b = trackedInterval(() => void pushUA(), MONITOR.uaMemoryIntervalMs, 'memoryMonitor.ua');
  stopTimers = () => {
    a();
    b();
    stopTimers = null;
  };
  return stopTimers;
}

export function measureNow() {
  pushSample();
  void pushUA();
}

export function getSamples(): readonly MemorySample[] {
  return samples;
}

export function getLastUA(): UAMemorySample | null {
  return lastUA;
}

export function onMemory(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
