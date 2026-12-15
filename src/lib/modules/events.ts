import type { ModuleDescriptor } from '@lamassuiot/mfe-sdk';
import { APP_VERSION } from '@/lib/version';

export const MODULE_EVENT_NAME = 'lamassu:module-event';

type Reason =
  | 'http_error'
  | 'network_error'
  | 'timeout'
  | 'invalid_json'
  | 'invalid_manifest'
  | 'invalid_entry'
  | 'reserved_route'
  | 'registration_failed'
  | 'load_failed'
  | 'incompatible_contract'
  | 'render_failed';

export interface ModuleEvent {
  type: 'manifest.failed' | 'manifest.entry_ignored' | 'module.registration_failed' | 'module.load_failed' | 'module.incompatible' | 'module.render_failed';
  severity: 'warning' | 'error';
  reason: Reason;
  dashboardVersion: string;
  moduleName?: string;
  moduleVersion?: string;
  entryIndex?: number;
  httpStatus?: number;
  expectedContractVersion?: number;
  actualContractVersion?: number;
}

type EventDetails = Omit<ModuleEvent, 'dashboardVersion' | 'moduleName' | 'moduleVersion'>;

/**
 * Emits only allowlisted diagnostic fields. A host may subscribe to the CustomEvent and forward
 * it to its telemetry system; console output alone is local to the browser. No exception, URL,
 * token, manifest contents or user identity is included.
 */
export function emitModuleEvent(details: EventDetails, module?: ModuleDescriptor): void {
  const match = module?.entry.match(/^\/ui\/modules\/[a-z0-9-]+\/([a-z0-9-]+)\/remoteEntry\.js$/);
  const event: ModuleEvent = {
    ...details,
    dashboardVersion: APP_VERSION,
    ...(module && /^[A-Za-z_][A-Za-z0-9_]*$/.test(module.name) ? { moduleName: module.name } : {}),
    ...(match ? { moduleVersion: match[1] } : {}),
  };
  if (event.severity === 'error') console.error('[microfrontend]', event);
  else console.warn('[microfrontend]', event);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<ModuleEvent>(MODULE_EVENT_NAME, { detail: event }));
}
