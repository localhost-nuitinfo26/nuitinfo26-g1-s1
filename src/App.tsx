import { lazy, Suspense, useEffect, useRef } from 'react';
import { setLang, useLang, useT } from './lib/i18n';
import { Link, match, usePath } from './lib/router';
import Home from './pages/Home';
import NotFound from './pages/NotFound';

// Each heavy route is its own chunk, downloaded only when visited.
const Room = lazy(() => import('./pages/Room'));
const Museum3D = lazy(() => import('./pages/Museum3D'));
const Aura = lazy(() => import('./pages/Aura'));
const Inventor = lazy(() => import('./pages/Inventor'));
const Tour = lazy(() => import('./pages/Tour'));
const Quiz = lazy(() => import('./pages/Quiz'));
const TimeMachine = lazy(() => import('./pages/TimeMachine'));

const PERF = import.meta.env.DEV || import.meta.env.VITE_PERF_DASHBOARD === 'true';
const PerfDashboard = PERF ? lazy(() => import('./performance/PerfDashboard')) : null;

function route(path: string) {
  if (path === '/' || path === '') return <Home />;
  const room = match('/salles/:id', path);
  if (room) return <Room key={room.id} id={room.id} />;
  if (match('/musee', path) || match('/musee-3d', path)) return <Museum3D />; // old address kept
  if (match('/aura', path)) return <Aura />;
  if (match('/inventeur', path)) return <Inventor />;
  if (match('/visite', path)) return <Tour />;
  if (match('/quiz', path)) return <Quiz />;
  if (match('/temps', path)) return <TimeMachine />;
  return <NotFound />;
}

export default function App() {
  const path = usePath();
  const t = useT();
  const lang = useLang();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  // After a client-side navigation, move focus to the new page heading for screen readers.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h1 = main.current?.querySelector<HTMLElement>('h1');
    (h1 ?? main.current)?.focus({ preventScroll: true });
  }, [path]);

  return (
    <>
      <a className="skip" href="#main">
        {t('skip')}
      </a>
      <header className="top">
        <Link href="/" className="brand" aria-label="HUMANITY 2046">
          <svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M36 6 14 36h14l-4 22 26-32H35z" fill="currentColor" />
          </svg>
          <span>
            HUMANITY <b>2046</b>
          </span>
        </Link>
        <nav aria-label="Navigation">
          <Link href="/">{t('navHome')}</Link>
          <Link href="/visite">{t('navTour')}</Link>
          <Link href="/temps">{t('navTime')}</Link>
          <Link href="/musee">{t('nav3d')}</Link>
          <Link href="/aura">{t('navAura')}</Link>
          <Link href="/inventeur">{t('navInventor')}</Link>
          <Link href="/quiz">{t('navQuiz')}</Link>
        </nav>
        <div className="toggles">
          <button className="btn small ghost" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} lang={lang === 'fr' ? 'en' : 'fr'}>
            {t('language')}
          </button>
        </div>
      </header>

      <main id="main" ref={main} tabIndex={-1}>
        <Suspense
          fallback={
            <p className="status" role="status">
              {t('loading')}
            </p>
          }
        >
          {route(path)}
        </Suspense>
      </main>

      <footer className="foot">
        <p>{t('footer')}</p>
        <p className="powered">
          Powered by <strong>localhost</strong>
        </p>
      </footer>

      {PerfDashboard && (
        <Suspense fallback={null}>
          <PerfDashboard />
        </Suspense>
      )}
    </>
  );
}
