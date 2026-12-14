'use client';

import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Loader2 } from 'lucide-react';
import { SDK_CONTRACT_VERSION, type ModuleDefinition, type ModuleDescriptor } from '@lamassuiot/mfe-sdk';
import { loadModuleDefinition } from '@/lib/modules/federation';
import { useShellApi } from '@/hooks/useShellApi';
import { ModuleErrorBoundary, ModuleErrorPanel } from './ModuleErrorBoundary';
import { emitModuleEvent } from '@/lib/modules/events';

type State =
  | { status: 'loading' }
  | { status: 'ready'; definition: ModuleDefinition }
  | { status: 'error'; message: string; retryable: boolean };

/** Loads a remote module on first render and mounts its `Root` with the shell api. */
export function RemoteModuleHost({ module }: Readonly<{ module: ModuleDescriptor }>) {
  const shell = useShellApi(module.basePath);
  const { pathname } = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    loadModuleDefinition(module.name)
      .then((definition) => {
        if (cancelled) return;
        if (definition.contractVersion !== SDK_CONTRACT_VERSION) {
          const actualVersion = Number.isSafeInteger(definition.contractVersion) ? definition.contractVersion : undefined;
          emitModuleEvent({ type: 'module.incompatible', severity: 'error', reason: 'incompatible_contract', expectedContractVersion: SDK_CONTRACT_VERSION, ...(actualVersion === undefined ? {} : { actualContractVersion: actualVersion }) }, module);
          setState({
            status: 'error',
            message: 'This module is incompatible with the dashboard. Contact your administrator.',
            retryable: false,
          });
          return;
        }
        setState({ status: 'ready', definition });
      })
      .catch(() => {
        if (!cancelled) {
          emitModuleEvent({ type: 'module.load_failed', severity: 'error', reason: 'load_failed' }, module);
          setState({ status: 'error', message: 'The module could not be loaded. Try again or return to the dashboard.', retryable: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [module, attempt]);

  const retry = () => setAttempt((n) => n + 1);

  if (state.status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center flex-1 p-8">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-3" />
        <p className="text-muted-foreground">Loading {module.nav.label}…</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return <ModuleErrorPanel moduleName={module.nav.label} message={state.message} onRetry={state.retryable ? retry : undefined} />;
  }

  const { Root } = state.definition;
  return (
    <ModuleErrorBoundary module={module} resetKey={pathname} onRetry={retry}>
      <Root shell={shell} />
    </ModuleErrorBoundary>
  );
}
