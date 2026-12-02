/**
 * resourceTracker: every long-lived browser resource (listeners, observers, timers,
 * animation frames, fetches, WebGL contexts) is registered here when it is created
 * and unregistered when it is released. It holds only counters, never the objects
 * themselves, so tracking cannot keep anything alive.
 *
 * If a count keeps growing while you navigate, something is not being cleaned up.
 */
import { LEAK_THRESHOLDS } from './performanceConfig';

export type ResourceKind =
  | 'listener'
  | 'observer'
  | 'timer'
  | 'raf'
  | 'fetch'
  | 'webglContext'
  | 'webglGeometry'
  | 'webglTexture'
  | 'webglProgram';

const counts = new Map<ResourceKind, number>();
const owners = new Map<string, number>();
const subscribers = new Set<() => void>();
let notifyScheduled = false;

function notify() {
  if (notifyScheduled || subscribers.size === 0) return;
  notifyScheduled = true;
  queueMicrotask(() => {
    notifyScheduled = false;
    subscribers.forEach((fn) => fn());
  });
}

function bump(kind: ResourceKind, owner: string, delta: number) {
  const next = Math.max(0, (counts.get(kind) ?? 0) + delta);
  counts.set(kind, next);
  const key = `${kind}:${owner}`;
  const o = Math.max(0, (owners.get(key) ?? 0) + delta);
  if (o === 0) owners.delete(key);
  else owners.set(key, o);
  if (import.meta.env.DEV && delta > 0 && next > (LEAK_THRESHOLDS[kind] ?? Infinity)) {
    console.warn(`[resourceTracker] ${kind} count is ${next} (> ${LEAK_THRESHOLDS[kind]}). Possible leak, last owner: ${owner}`);
  }
  notify();
}

/** Record that a resource was acquired. Returns a release function that is safe to call more than once. */
export function track(kind: ResourceKind, owner: string): () => void {
  bump(kind, owner, 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    bump(kind, owner, -1);
  };
}

/** For gauges that are read rather than counted (for example three.js renderer.info.memory). */
export function setGauge(kind: ResourceKind, owner: string, value: number) {
  const prev = owners.get(`${kind}:${owner}`) ?? 0;
  if (prev !== value) bump(kind, owner, value - prev);
}

export function snapshot(): { counts: Record<string, number>; owners: Record<string, number> } {
  return { counts: Object.fromEntries(counts), owners: Object.fromEntries(owners) };
}

export function subscribe(fn: () => void): () => void {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

/* ---------- Helpers that create a resource and track it in one call ---------- */

export function trackedListener(
  target: EventTarget,
  type: string,
  handler: EventListener,
  owner: string,
  options?: AddEventListenerOptions,
): () => void {
  target.addEventListener(type, handler, options);
  const release = track('listener', owner);
  return () => {
    target.removeEventListener(type, handler, options);
    release();
  };
}

export function trackedInterval(fn: () => void, ms: number, owner: string): () => void {
  const id = window.setInterval(fn, ms);
  const release = track('timer', owner);
  return () => {
    window.clearInterval(id);
    release();
  };
}

export function trackedTimeout(fn: () => void, ms: number, owner: string): () => void {
  const release = track('timer', owner);
  const id = window.setTimeout(() => {
    release();
    fn();
  }, ms);
  return () => {
    window.clearTimeout(id);
    release();
  };
}

export function trackedObserver<T extends { disconnect(): void }>(observer: T, owner: string): [T, () => void] {
  const release = track('observer', owner);
  return [
    observer,
    () => {
      observer.disconnect();
      release();
    },
  ];
}

/**
 * A fetch with its own AbortController. The caller gets the promise and an abort()
 * to call on unmount or when the user navigates away.
 */
export function trackedFetch(input: string, init: RequestInit, owner: string): { promise: Promise<Response>; abort: () => void } {
  const controller = new AbortController();
  const release = track('fetch', owner);
  const promise = fetch(input, { ...init, signal: controller.signal });
  promise.then(release, release);
  return { promise, abort: () => controller.abort() };
}
