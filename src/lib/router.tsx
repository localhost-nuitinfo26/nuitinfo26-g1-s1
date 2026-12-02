/**
 * A ~60-line History API router. It replaces react-router: it has no dependency,
 * uses one popstate listener for the whole app and keeps no route tree in memory.
 */
import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';
import { markNavigationEnd, markNavigationStart } from '../performance/performanceMetrics';
import { trackedListener } from '../performance/resourceTracker';

const subs = new Set<() => void>();
let releasePop: (() => void) | null = null;

function subscribe(fn: () => void) {
  subs.add(fn);
  if (!releasePop) releasePop = trackedListener(window, 'popstate', () => subs.forEach((s) => s()), 'router');
  return () => {
    subs.delete(fn);
    if (subs.size === 0 && releasePop) {
      releasePop();
      releasePop = null;
    }
  };
}

const getPath = () => location.pathname;

export function usePath(): string {
  return useSyncExternalStore(subscribe, getPath, getPath);
}

export function navigate(to: string, { replace = false } = {}) {
  if (to === location.pathname + location.search) return;
  markNavigationStart(location.pathname);
  if (replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  window.scrollTo(0, 0);
  subs.forEach((s) => s());
  requestAnimationFrame(() => markNavigationEnd(location.pathname));
}

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // Let the browser handle new tabs, downloads and anything that is not an internal path.
    if ((rest.target && rest.target !== '_self') || rest.download != null || !href.startsWith('/') || href.startsWith('//')) return;
    e.preventDefault();
    navigate(href);
  };
  const current = usePath() === href;
  return <a href={href} onClick={handle} aria-current={current ? 'page' : undefined} {...rest} />;
}

/** Tiny matcher: "/salles/:id" against "/salles/energie" gives { id: 'energie' }. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/');
  const s = path.replace(/\/+$/, '').split('/');
  if (path === '/' && pattern === '/') return {};
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) {
      try {
        params[p[i].slice(1)] = decodeURIComponent(s[i]);
      } catch {
        return null; // malformed escape such as "%E0": treat as no match instead of crashing the render
      }
    } else if (p[i] !== s[i]) return null;
  }
  return params;
}
