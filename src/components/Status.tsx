import { useT } from '../lib/i18n';

/** Loading and error line shared by every page that fetches data. */
export function Status({ loading, error }: { loading: boolean; error: string | null }) {
  const t = useT();
  if (loading)
    return (
      <p className="status" role="status">
        {t('loading')}
      </p>
    );
  if (error)
    return (
      <p className="status error" role="alert">
        {t('loadError')} <small>({error})</small>{' '}
        <button className="btn small" onClick={() => location.reload()}>
          {t('retry')}
        </button>
      </p>
    );
  return null;
}
