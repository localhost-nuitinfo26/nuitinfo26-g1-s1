/**
 * performanceMetrics: navigation and resource metrics. Values are read from the
 * Performance Timeline when asked for, not kept in long-lived arrays. Only small
 * counters stay in memory.
 */
let navigations = 0;
let lastNavigation: { from: string; to: string; ms: number } | null = null;
let navStart = 0;
let navFrom = '';

export function markNavigationStart(from: string) {
  navFrom = from;
  navStart = performance.now();
}

export function markNavigationEnd(to: string) {
  navigations++;
  if (navStart) lastNavigation = { from: navFrom, to, ms: Math.round(performance.now() - navStart) };
  navStart = 0;
}

export type ResourceSummary = {
  total: number;
  byType: Record<string, number>;
  images: number;
  imageKB: number;
  scriptKB: number;
  /** Same URL requested more than once: duplicate asset loading */
  duplicates: string[];
};

export function resourceSummary(): ResourceSummary {
  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const byType: Record<string, number> = {};
  const seen = new Map<string, number>();
  let imageBytes = 0;
  let scriptBytes = 0;
  let images = 0;
  for (const e of entries) {
    const isImg = /\.(avif|webp|png|jpe?g|svg|gif)(\?|$)/i.test(e.name);
    const type = isImg ? 'img' : e.initiatorType;
    byType[type] = (byType[type] ?? 0) + 1;
    if (isImg) {
      images++;
      imageBytes += e.encodedBodySize || 0;
    } else if (/\.js(\?|$)/.test(e.name)) {
      scriptBytes += e.encodedBodySize || 0;
    }
    seen.set(e.name, (seen.get(e.name) ?? 0) + 1);
  }
  const duplicates = [...seen].filter(([, n]) => n > 1).map(([u]) => u.replace(location.origin, ''));
  return { total: entries.length, byType, images, imageKB: Math.round(imageBytes / 1024), scriptKB: Math.round(scriptBytes / 1024), duplicates };
}

export function navigationStats() {
  return { navigations, lastNavigation };
}

/** The resource timeline buffer is bounded (500 entries). It is raised once so long sessions keep reporting. */
export function initMetrics() {
  try {
    performance.setResourceTimingBufferSize(500);
  } catch {
    /* not supported */
  }
}
