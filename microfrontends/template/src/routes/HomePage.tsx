import { useEffect, useEffectEvent, useState } from 'react';
import { AlertTriangle, LayoutTemplate } from 'lucide-react';
import { useShell } from '@lamassuiot/mfe-sdk';
import { Alert, AlertAction, AlertDescription, AlertTitle, BlockSkeleton, BreadcrumbPage, Button, DetailInfoRow, DetailInfoRows, ListPageHero } from '@lamassuiot/ui';
import { apiGet } from '../lib/api';

/**
 * Example page: an authenticated call to the backend through the shell's token, laid out with the
 * dashboard's own components (`@lamassuiot/ui`). Replace with your own.
 */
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
    <BreadcrumbPage items={[{ label: 'Home', href: '/' }, { label: 'Template module' }]} className="mfe:space-y-6">
      <ListPageHero icon={LayoutTemplate} title="Template module" description={`Mounted by the dashboard under ${shell.basePath}.`} />
      {error && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Could not load the statistics</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="xs" onClick={retry}>Retry</Button>
          </AlertAction>
        </Alert>
      )}
      {!error && !stats && <BlockSkeleton label="Loading…" className="mfe:h-24" />}
      {stats && (
        <DetailInfoRows>
          {Object.entries(stats).map(([key, value]) => (
            <DetailInfoRow key={key} label={key} value={typeof value === 'object' ? JSON.stringify(value) : String(value)} />
          ))}
        </DetailInfoRows>
      )}
    </BreadcrumbPage>
  );
}
