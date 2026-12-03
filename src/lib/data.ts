/**
 * On-demand JSON loading.
 * - Each request has its own AbortController and is cancelled when the component
 *   that asked for it unmounts (for example when the visitor navigates away).
 * - Responses go into a tiny LRU cache (at most MAX_ENTRIES parsed objects). Going
 *   back to a room you just saw costs no new request, but wandering through all
 *   rooms does not make memory grow without limit.
 */
import { useEffect, useState } from 'react';
import { trackedFetch } from '../performance/resourceTracker';

const MAX_ENTRIES = 10; // index + kb + the 6 rooms of the guided tour, with room to spare
const cache = new Map<string, unknown>();

function remember(url: string, value: unknown) {
  cache.delete(url);
  cache.set(url, value);
  while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
}

export type Loadable<T> = { data: T | null; error: string | null; loading: boolean };

type Tagged<T> = Loadable<T> & { url: string | null };

function initial<T>(url: string | null): Tagged<T> {
  const cached = url ? (cache.get(url) as T | undefined) : undefined;
  return { url, data: cached ?? null, error: null, loading: !cached && !!url };
}

export function useJson<T>(url: string | null): Loadable<T> {
  const [state, setState] = useState<Tagged<T>>(() => initial<T>(url));

  useEffect(() => {
    if (!url) {
      setState(initial<T>(null));
      return;
    }
    const hit = cache.get(url) as T | undefined;
    if (hit) {
      remember(url, hit); // refresh its LRU position
      setState({ url, data: hit, error: null, loading: false });
      return;
    }
    setState({ url, data: null, error: null, loading: true });
    const { promise, abort } = trackedFetch(url, { headers: { Accept: 'application/json' } }, `useJson:${url}`);
    promise
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<T>;
      })
      .then((json) => {
        remember(url, json);
        setState({ url, data: json, error: null, loading: false });
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setState({ url, data: null, error: e instanceof Error ? e.message : String(e), loading: false });
      });
    return abort;
  }, [url]);

  // State left over from the previous URL is never shown for the new one.
  return state.url === url ? state : initial<T>(url);
}

/** Imperative loader for non-React code (AURA's knowledge base). It uses the same bounded cache and is tracked. */
export async function loadJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const hit = cache.get(url) as T | undefined;
  if (hit) return hit;
  const { promise, abort } = trackedFetch(url, { headers: { Accept: 'application/json' } }, `loadJson:${url}`);
  signal?.addEventListener('abort', abort, { once: true });
  try {
    const r = await promise;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = (await r.json()) as T;
    remember(url, json);
    return json;
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}

/* ------------- Content types (mirror scripts/content.mjs) ------------- */
export type L10n = { fr: string; en: string };
export type RoomIndex = { id: string; hue: number; title: L10n; tagline: L10n; cover: string; count: number };
export type Exhibit = { id: string; year: number; motif: string; title: L10n; summary: L10n; body: L10n };
export type Room = { id: string; hue: number; title: L10n; tagline: L10n; intro: L10n; exhibits: Exhibit[] };
export type KbEntry = { room: string; roomTitle: L10n; id: string; year: number; title: L10n; text: L10n };
