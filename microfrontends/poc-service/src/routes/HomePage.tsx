import { useEffect, useEffectEvent, useState } from 'react';
import { Link } from 'react-router';
import { useShell } from '@lamassuiot/mfe-sdk';
import { Badge } from '@lamassuiot/ui';
import { apiGet } from '../lib/api';

/** Example page: an authenticated call to the backend through the shell's token. Replace with your own. */
export function HomePage() {
  const shell = useShell();
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);

  // `shell` is a new object whenever the theme or capabilities change: read it through an effect event so
  // only a different API base URL (or Retry) refetches. The token is still read at call time.
  const loadStats = useEffectEvent(() => apiGet<Record<string, unknown>>(shell, '/ca/v1/stats'));

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    let cancelled = false;
    loadStats()
      .then((data) => {
        if (cancelled) return;
        setError(null);
        setStats(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [shell.apiBaseUrl, attempt]);

  return (
    <div className="mfe:space-y-4">
      <h1 className="mfe:text-2xl mfe:font-semibold">PoC Service</h1>
      <p className="mfe:text-muted-foreground">Mounted by the dashboard under {shell.basePath}.</p>
      {/* A shared component: the integration test checks it comes from the shell, not from this bundle. */}
      <Badge variant="success" data-testid="shared-ui-badge">Shared UI</Badge>
      <Link to={`${shell.basePath}/detail`} className="mfe:text-primary mfe:underline">
        Go to detail
      </Link>
      <div className="mfe:rounded-lg mfe:border mfe:bg-card mfe:p-4 mfe:text-card-foreground">
        {error && (
          <div className="mfe:flex mfe:items-center mfe:gap-3">
            <p role="alert" className="mfe:text-destructive">{error}</p>
            <button type="button" onClick={retry} className="mfe:text-primary mfe:underline">Retry</button>
          </div>
        )}
        {!error && !stats && <p className="mfe:text-muted-foreground">Loading…</p>}
        {stats && (
          <dl className="mfe:grid mfe:grid-cols-2 mfe:gap-2">
            {Object.entries(stats).map(([key, value]) => (
              <div key={key} className="mfe:contents">
                <dt className="mfe:text-muted-foreground">{key}</dt>
                <dd>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
