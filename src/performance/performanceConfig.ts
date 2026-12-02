/**
 * Memory budgets for HUMANITY 2046.
 *
 * OFFICIAL_LIMIT is the Red Bull challenge ceiling (300 MB).
 * The other numbers are INTERNAL engineering targets with a safety margin. They are
 * not competition requirements, and the app never claims to meet them: only real
 * measurements (see PERFORMANCE.md) do.
 */
export const MB = 1024 * 1024;

export const OFFICIAL_LIMIT_MB = 300;

export const BUDGETS_MB = {
  initial: 100,
  navigation: 150,
  interactive: 220,
  stress: OFFICIAL_LIMIT_MB,
} as const;

/** Above this share of the active budget, the dashboard turns YELLOW. */
export const WARN_RATIO = 0.8;

/** The 300 MB limit minus a 10 % safety margin: over this we show RED. */
export const RED_THRESHOLD_MB = OFFICIAL_LIMIT_MB * 0.9;

export type BudgetKey = keyof typeof BUDGETS_MB;

/** Which budget applies to which route (the 3D hall and the AI features are "interactive"). */
export function budgetForRoute(path: string): BudgetKey {
  if (path === '/') return 'initial';
  if (path.startsWith('/musee-3d') || path.startsWith('/aura') || path.startsWith('/inventeur')) return 'interactive';
  return 'navigation';
}

export type BudgetStatus = 'green' | 'yellow' | 'red' | 'unknown';

export function budgetStatus(valueMB: number | null, budget: BudgetKey): BudgetStatus {
  if (valueMB == null || !Number.isFinite(valueMB)) return 'unknown';
  if (valueMB >= RED_THRESHOLD_MB) return 'red';
  if (valueMB >= BUDGETS_MB[budget] * WARN_RATIO) return 'yellow';
  return 'green';
}

/** Sampling settings for the dev-only monitor. Bounded so the monitor cannot leak itself. */
export const MONITOR = {
  heapIntervalMs: 2000,
  /** measureUserAgentSpecificMemory is expensive (it waits for a GC): sample rarely. */
  uaMemoryIntervalMs: 20000,
  maxSamples: 60,
} as const;

/** When a resource count grows past these limits, resourceTracker warns in development. */
export const LEAK_THRESHOLDS: Record<string, number> = {
  listener: 60,
  observer: 20,
  timer: 20,
  raf: 3,
  fetch: 8,
  webglContext: 1,
};
