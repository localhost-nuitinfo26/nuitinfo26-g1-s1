import { useEffect } from 'react';
import { Picture } from '../components/Picture';
import { useJson, type RoomIndex } from '../lib/data';
import { pick, useLang, useT } from '../lib/i18n';
import { Link } from '../lib/router';
import { Status } from '../components/Status';

export default function Home() {
  const t = useT();
  const lang = useLang();
  const { data, error, loading } = useJson<RoomIndex[]>('/data/rooms.json');

  useEffect(() => {
    document.title = 'HUMANITY 2046 — Lightning Experience';
  }, []);

  return (
    <>
      <section className="hero">
        <p className="kicker">{t('heroKicker')}</p>
        <h1 tabIndex={-1}>
          HUMANITY <span className="accent">2046</span>
        </h1>
        <p className="lead">{t('heroTitle')}</p>
        <p className="muted">{t('heroText')}</p>
        <div className="actions">
          <Link className="btn primary" href="/musee-3d">
            {t('heroCta3d')}
          </Link>
          <Link className="btn" href="/aura">
            {t('heroCtaAura')}
          </Link>
        </div>
      </section>

      <section aria-labelledby="rooms-title">
        <h2 id="rooms-title">{t('rooms')}</h2>
        <Status loading={loading} error={error} />
        {data && (
          <ul className="grid">
            {data.map((r, i) => (
              <li key={r.id} className="card" style={{ ['--h' as string]: r.hue }}>
                <Link href={`/salles/${r.id}`} className="card-link">
                  <Picture id={r.cover} alt="" eager={i < 3} />
                  <div className="card-body">
                    <h3>{pick(r.title, lang)}</h3>
                    <p>{pick(r.tagline, lang)}</p>
                    <span className="pill">
                      {r.count} {t('exhibits')}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
