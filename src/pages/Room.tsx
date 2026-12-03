import { useEffect } from 'react';
import { Picture } from '../components/Picture';
import { Status } from '../components/Status';
import { useJson, type Room as RoomData } from '../lib/data';
import { pick, useLang, useT } from '../lib/i18n';
import { Link } from '../lib/router';
import NotFound from './NotFound';

const VALID_ID = /^[a-z0-9-]{1,40}$/;

export default function Room({ id }: { id: string }) {
  const t = useT();
  const lang = useLang();
  const valid = VALID_ID.test(id);
  const { data, error, loading } = useJson<RoomData>(valid ? `/data/rooms/${id}.json` : null);

  useEffect(() => {
    if (data) document.title = `${pick(data.title, lang)} — HUMANITY 2046`;
  }, [data, lang]);

  // /salles/<room>#<exhibit> (links from AURA): scroll to that exhibit, open its text and highlight it.
  useEffect(() => {
    if (!data || !location.hash) return;
    let target: string;
    try {
      target = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    const el = document.getElementById(target);
    if (!el?.classList.contains('exhibit')) return;
    el.querySelector('details')?.setAttribute('open', '');
    el.classList.add('spotlight');
    el.scrollIntoView({ block: 'start' });
  }, [data]);

  // A missing room file comes back as 404 (or as the SPA's index.html, which fails JSON parsing).
  if (!valid || (error && /404|JSON|Unexpected/i.test(error))) return <NotFound />;

  return (
    <article className="room" style={data ? { ['--h' as string]: data.hue } : undefined}>
      <Link href="/" className="back">
        {t('back')}
      </Link>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <header className="room-head">
            <div>
              <h1 tabIndex={-1}>{pick(data.title, lang)}</h1>
              <p className="lead">{pick(data.tagline, lang)}</p>
              <p className="muted">{pick(data.intro, lang)}</p>
            </div>
            <Picture id={`room-${data.id}`} alt="" eager className="room-cover" sizes="(max-width: 800px) 92vw, 420px" />
          </header>
          <ol className="exhibits">
            {data.exhibits.map((ex, i) => (
              <li key={ex.id} id={ex.id} className="exhibit">
                <Picture id={ex.id} alt={pick(ex.title, lang)} eager={i === 0} sizes="(max-width: 700px) 92vw, 420px" />
                <div className="exhibit-body">
                  <span className="year">{ex.year}</span>
                  <h2>{pick(ex.title, lang)}</h2>
                  <p className="summary">{pick(ex.summary, lang)}</p>
                  <details>
                    <summary>{t('readMore')}</summary>
                    <p>{pick(ex.body, lang)}</p>
                  </details>
                  <Link className="btn small" href={`/aura?q=${encodeURIComponent(pick(ex.title, lang))}`}>
                    {t('askAura')}
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </article>
  );
}
