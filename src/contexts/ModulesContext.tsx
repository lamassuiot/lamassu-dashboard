'use client';

import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ModuleDescriptor } from '@lamassuiot/mfe-sdk';
import { loadModulesManifest } from '@/lib/modules/manifest-loader';
import { registerModuleRemotes } from '@/lib/modules/federation';
import { emitModuleEvent } from '@/lib/modules/events';

interface ModulesState {
  status: 'loading' | 'ready';
  modules: ModuleDescriptor[];
}

const ModulesContext = createContext<ModulesState | undefined>(undefined);

/** Loads `/modules.json` once and registers its remotes. `reservedFirstSegments` must be a stable array. */
export function ModulesProvider({
  reservedFirstSegments,
  children,
}: Readonly<{ reservedFirstSegments: string[]; children: ReactNode }>) {
  const [state, setState] = useState<ModulesState>({ status: 'loading', modules: [] });

  useEffect(() => {
    let cancelled = false;
    // Loading failures are already handled: the chain always ends in the ready state.
    void loadModulesManifest(reservedFirstSegments)
      .catch((): ModuleDescriptor[] => [])
      .then((modules) => {
        if (cancelled) return;
        // Whatever happens while registering, the app must leave the loading state.
        try {
          registerModuleRemotes(modules);
        } catch {
          emitModuleEvent({ type: 'module.registration_failed', severity: 'error', reason: 'registration_failed' });
          modules = [];
        }
        setState({ status: 'ready', modules });
      });
    return () => {
      cancelled = true;
    };
  }, [reservedFirstSegments]);

  return <ModulesContext.Provider value={state}>{children}</ModulesContext.Provider>;
}

export function useModules(): ModulesState {
  const context = useContext(ModulesContext);
  if (context === undefined) {
    throw new Error('useModules must be used within a ModulesProvider');
  }
  return context;
}
