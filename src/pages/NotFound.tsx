import { useEffect } from 'react';
import { useT } from '../lib/i18n';
import { Link } from '../lib/router';

export default function NotFound() {
  const t = useT();
  useEffect(() => {
    document.title = '404 — HUMANITY 2046';
  }, []);
  return (
    <section className="center">
      <p className="kicker">404</p>
      <h1 tabIndex={-1}>{t('notFoundTitle')}</h1>
      <p className="muted">{t('notFoundText')}</p>
      <Link className="btn primary" href="/">
        {t('home')}
      </Link>
    </section>
  );
}
