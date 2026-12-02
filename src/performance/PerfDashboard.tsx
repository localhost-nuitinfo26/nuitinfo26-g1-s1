/**
 * Internal performance dashboard (Alt+Shift+P). Its module is only loaded in
 * development or when VITE_PERF_DASHBOARD=true, and the memory monitor only runs
 * while the panel is open. Every value shown is a real measurement or is marked
 * as unavailable: nothing is estimated.
 */
import { useEffect, useReducer, useState } from 'react';
import { usePath } from '../lib/router';
import { getLastUA, getSamples, measureNow, onMemory, startMonitor, support } from './memoryMonitor';
import { BUDGETS_MB, OFFICIAL_LIMIT_MB, budgetForRoute, budgetStatus } from './performanceConfig';
import { navigationStats, resourceSummary } from './performanceMetrics';
import { snapshot, subscribe, trackedListener } from './resourceTracker';

export default function PerfDashboard() {
  const [open, setOpen] = useState(false);

  useEffect(
    () =>
      trackedListener(
        window,
        'keydown',
        ((e: KeyboardEvent) => {
          if (e.altKey && e.shiftKey && (e.key === 'P' || e.key === 'p' || e.code === 'KeyP')) {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }) as EventListener,
        'perfDashboard',
      ),
    [],
  );

  return open ? <Panel onClose={() => setOpen(false)} /> : null;
}

function Panel({ onClose }: { onClose: () => void }) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const path = usePath();

  useEffect(() => {
    const stop = startMonitor();
    const a = onMemory(refresh);
    const b = subscribe(refresh);
    return () => {
      stop();
      a();
      b();
    };
  }, []);

  const samples = getSamples();
  const last = samples[samples.length - 1];
  const ua = getLastUA();
  const budget = budgetForRoute(path);
  const heap = last?.jsHeapUsedMB ?? null;
  const uaTotal = ua && 'totalMB' in ua ? ua.totalMB : null;
  const status = budgetStatus(uaTotal ?? heap, budget);
  const res = snapshot();
  const sum = resourceSummary();
  const nav = navigationStats();
  const peak = samples.reduce((m, s) => Math.max(m, s.jsHeapUsedMB ?? 0), 0);

  return (
    <aside className="perf" aria-label="Performance">
      <header>
        <strong>⚡ Perf</strong>
        <span className={`dot ${status}`} title={status} />
        <button className="btn small ghost" onClick={measureNow}>
          ↻
        </button>
        <button className="btn small ghost" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      <table>
        <tbody>
          <tr>
            <th>Route</th>
            <td>
              {path} <small>({budget}: {BUDGETS_MB[budget]} MB)</small>
            </td>
          </tr>
          <tr>
            <th>JS heap</th>
            <td>{heap == null ? 'n/a (performance.memory unsupported)' : `${heap} MB · peak ${peak} MB`}</td>
          </tr>
          <tr>
            <th>UA memory</th>
            <td>
              {ua == null ? '…' : 'error' in ua ? <small>{ua.error}</small> : `${ua.totalMB} MB (JS ${ua.jsMB} · DOM ${ua.domMB})`}
            </td>
          </tr>
          <tr>
            <th>Limit</th>
            <td>{OFFICIAL_LIMIT_MB} MB (tab total: Chrome Task Manager / npm run measure)</td>
          </tr>
          <tr>
            <th>Isolated</th>
            <td>
              {String(support.crossOriginIsolated)} · DOM nodes {document.getElementsByTagName('*').length}
            </td>
          </tr>
          <tr>
            <th>Resources</th>
            <td>
              {Object.entries(res.counts)
                .filter(([, v]) => v > 0)
                .map(([k, v]) => `${k} ${v}`)
                .join(' · ') || 'none'}
            </td>
          </tr>
          <tr>
            <th>Network</th>
            <td>
              {sum.total} req · img {sum.images} ({sum.imageKB} KB) · js {sum.scriptKB} KB
              {sum.duplicates.length > 0 && <small> · dup: {sum.duplicates.join(', ')}</small>}
            </td>
          </tr>
          <tr>
            <th>Nav</th>
            <td>
              {nav.navigations}
              {nav.lastNavigation && ` · last ${nav.lastNavigation.from} → ${nav.lastNavigation.to} ${nav.lastNavigation.ms} ms`}
            </td>
          </tr>
        </tbody>
      </table>
      <Spark values={samples.map((s) => s.jsHeapUsedMB ?? 0)} />
    </aside>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const w = 260;
  const h = 40;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * w).toFixed(1)} ${(h - (v / max) * h).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="JS heap trend">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
