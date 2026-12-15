import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { AlertTriangle, Loader2, Play, RotateCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { BackgroundCommand } from '@/components/terminal/background';
import type { Asn1Decoded } from './asn1-decode';
import { openSslInspection, runOpenSslInspection, type OpenSslInspection } from './asn1-openssl';

/** A run is tied to the data and command it was started for; a change of either makes it stale. */
export type OpenSslRun =
  | { status: 'running'; decoded: Asn1Decoded; command: string }
  | { status: 'done'; decoded: Asn1Decoded; command: string; output: string }
  | { status: 'error'; decoded: Asn1Decoded; command: string; error: string };

export interface OpenSslInspectionState {
  inspection: OpenSslInspection | null;
  /** The run for the current data and command, or a run still going for older ones; null before the first. */
  run: OpenSslRun | null;
  start: () => void;
}

/**
 * OpenSSL output for `decoded`, produced in the background terminal. While `active` (its tab is shown) it runs once
 * per data and command, and again after they change. Only one run is in flight: the background terminal takes one
 * task at a time, so a change made during a run is picked up when that run ends.
 */
export function useOpenSslInspection(decoded: Asn1Decoded | null, runBackground: BackgroundCommand | null, active: boolean): OpenSslInspectionState {
  const inspection = useMemo(() => (decoded ? openSslInspection(decoded) : null), [decoded]);
  const [run, setRun] = useState<OpenSslRun | null>(null);
  const inFlight = useRef(false);

  const start = useCallback(() => {
    if (!runBackground || !decoded || !inspection?.available || inFlight.current) return;
    inFlight.current = true;
    const { command } = inspection;
    setRun({ status: 'running', decoded, command });
    runOpenSslInspection(runBackground, command, decoded.bytes).then(
      ({ output }) => {
        inFlight.current = false;
        setRun({ status: 'done', decoded, command, output });
      },
      (error: unknown) => {
        inFlight.current = false;
        setRun({ status: 'error', decoded, command, error: error instanceof Error ? error.message : 'OpenSSL failed.' });
      },
    );
  }, [runBackground, decoded, inspection]);

  const isCurrent = run !== null && run.decoded === decoded && inspection?.available === true && run.command === inspection.command;
  useEffect(() => {
    if (active && !isCurrent && run?.status !== 'running') start();
  }, [active, isCurrent, run, start]);

  return { inspection, run: isCurrent || run?.status === 'running' ? run : null, start };
}

interface Asn1OpenSslViewProps extends OpenSslInspectionState {
  height: string | number;
}

/** Body of the viewer's OpenSSL tab. */
export function Asn1OpenSslView({ inspection, run, start, height }: Readonly<Asn1OpenSslViewProps>): JSX.Element {
  if (!inspection?.available) {
    return <p className="p-4 text-sm text-muted-foreground">{inspection?.reason ?? 'Nothing to inspect.'}</p>;
  }

  if (run?.status === 'running') {
    return (
      <output className="flex items-start gap-2 p-4 text-sm text-muted-foreground">
        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
        <span>
          <span className="block">Running <code className="font-mono text-foreground">{run.command}</code> in the background terminal…</span>
          <span className="mt-1 block text-xs">Each run starts the terminal, which can take a while.</span>
        </span>
      </output>
    );
  }

  if (run?.status === 'error') {
    return (
      <div className="space-y-3 p-4">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>OpenSSL failed</AlertTitle>
          <AlertDescription className="whitespace-pre-wrap break-words font-mono text-xs">{run.error}</AlertDescription>
        </Alert>
        <Button variant="outline" size="sm" onClick={start}>
          <RotateCw className="h-4 w-4" />
          Retry
        </Button>
      </div>
    );
  }

  if (run?.status === 'done') {
    return (
      <div>
        <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5">
          <code className="min-w-0 truncate font-mono text-xs text-muted-foreground" title={run.command}>$ {run.command}</code>
          <Button variant="ghost" size="sm" onClick={start}>
            <RotateCw className="h-3.5 w-3.5" />
            Run again
          </Button>
        </div>
        <pre className="overflow-auto whitespace-pre p-3 font-mono text-xs leading-tight text-foreground" style={{ maxHeight: height }}>
          {run.output || '(no output)'}
        </pre>
      </div>
    );
  }

  return (
    <div className="p-4">
      <Button variant="outline" size="sm" onClick={start}>
        <Play className="h-4 w-4" />
        Run {inspection.tool}
      </Button>
    </div>
  );
}
