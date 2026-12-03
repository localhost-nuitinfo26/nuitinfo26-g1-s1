import { useEffect, useMemo, useRef } from 'react';
import { useAutoScroll } from '../lib/useAutoScroll';
import { Picture } from '../components/Picture';
import { Status } from '../components/Status';
import { useJson, type KbEntry, type RoomIndex } from '../lib/data';
import { pick, useLang, useT } from '../lib/i18n';
import { Link } from '../lib/router';

export default function Home() {
  const t = useT();
  const lang = useLang();
  const { data: rooms, error, loading } = useJson<RoomIndex[]>('/data/rooms.json');
  const { data: kb } = useJson<KbEntry[]>('/data/kb.json');

  useEffect(() => {
    document.title = 'HUMANITY 2046';
  }, []);

  const hue = useMemo(() => new Map(rooms?.map((r) => [r.id, r.hue]) ?? []), [rooms]);
  const timeline = useMemo(() => (kb ? [...kb].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id)) : []), [kb]);
  const tlRef = useRef<HTMLOListElement>(null);
  const auto = useAutoScroll(tlRef, timeline.length > 0);

  return (
    <>
      <section className="hero">
        <div className="aurora" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="kicker">{t('heroKicker')}</p>
        <h1 tabIndex={-1}>
          HUMANITY <span className="accent">2046</span>
        </h1>
        <p className="lead">{t('heroTitle')}</p>
        <p className="muted">{t('heroText')}</p>
        <div className="actions">
          <Link className="btn primary big" href="/visite">
            {t('heroCtaTour')}
          </Link>
          <Link className="btn big" href="/musee">
            {t('heroCta3d')}
          </Link>
        </div>
      </section>

      <section aria-labelledby="ways-title" className="block">
        <h2 id="ways-title">{t('waysTitle')}</h2>
        <ul className="ways">
          <li>
            <Link href="/visite" className="way" style={{ ['--h' as string]: 45 }}>
              <span className="way-icon" aria-hidden="true">
                🎧
              </span>
              <strong>{t('tourTitle')}</strong>
              <span>{t('wayTour')}</span>
            </Link>
          </li>
          <li>
            <Link href="/temps" className="way" style={{ ['--h' as string]: 200 }}>
              <span className="way-icon" aria-hidden="true">
                ⏳
              </span>
              <strong>{t('tmTitle')}</strong>
              <span>{t('wayTime')}</span>
            </Link>
          </li>
          <li>
            <Link href="/inventeur" className="way" style={{ ['--h' as string]: 290 }}>
              <span className="way-icon" aria-hidden="true">
                💡
              </span>
              <strong>{t('invTitle')}</strong>
              <span>{t('wayInventor')}</span>
            </Link>
          </li>
          <li>
            <Link href="/quiz" className="way" style={{ ['--h' as string]: 160 }}>
              <span className="way-icon" aria-hidden="true">
                🏅
              </span>
              <strong>{t('quizTitle')}</strong>
              <span>{t('wayQuiz')}</span>
            </Link>
          </li>
        </ul>
      </section>

      <section aria-labelledby="rooms-title" className="block">
        <h2 id="rooms-title">{t('rooms')}</h2>
        <Status loading={loading} error={error} />
        {rooms && (
          <ul className="grid">
            {rooms.map((r, i) => (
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

      {timeline.length > 0 && (
        <section aria-labelledby="timeline-title" className="block">
          <div className="tl-head">
            <div>
              <h2 id="timeline-title">{t('timelineTitle')}</h2>
              <p className="muted">{t('timelineText')}</p>
            </div>
            {auto.available && (
              <button type="button" className="btn ghost tl-toggle" aria-pressed={auto.playing} onClick={auto.toggle}>
                {auto.playing ? t('tlPause') : t('tlPlay')}
              </button>
            )}
          </div>
          <ol className="timeline" ref={tlRef}>
            {timeline.map((e) => (
              <li key={e.id} style={{ ['--h' as string]: hue.get(e.room) ?? 45 }}>
                <Link href={`/salles/${e.room}#${e.id}`} className="tl-item">
                  <span className="tl-year">{e.year}</span>
                  <span className="tl-dot" aria-hidden="true" />
                  <strong>{pick(e.title, lang)}</strong>
                  <small>{pick(e.roomTitle, lang)}</small>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
