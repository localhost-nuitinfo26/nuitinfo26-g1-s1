/**
 * Lite mode = the low-end experience: no 3D, no blur or backdrop-filter, no
 * continuous animation. It is chosen automatically before first paint (see
 * index.html) from navigator.deviceMemory, hardwareConcurrency and Save-Data,
 * and the visitor can switch it at any time.
 */
import { useSyncExternalStore } from 'react';

const subs = new Set<() => void>();
const KEY = 'h2046.lite';

export const isLite = () => document.documentElement.classList.contains('lite');

export function setLite(on: boolean) {
  document.documentElement.classList.toggle('lite', on);
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* storage may be blocked */
  }
  subs.forEach((s) => s());
}

export function useLite(): boolean {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    isLite,
    isLite,
  );
}

export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Can this device afford a WebGL scene? */
export function canUseWebGL(): boolean {
  if (isLite() || prefersReducedMotion()) return false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    // Release the probe context at once so it never counts against the context limit.
    (gl as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
