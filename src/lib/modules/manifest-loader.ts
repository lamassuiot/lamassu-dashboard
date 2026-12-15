import { parseManifest, type ModuleDescriptor } from '@lamassuiot/mfe-sdk';
import { emitModuleEvent } from './events';

const MANIFEST_URL = '/modules.json';
const DEFAULT_TIMEOUT_MS = 5000;

/** Loads validated modules; failures leave native pages available. */
export async function loadModulesManifest(
  reservedFirstSegments: string[],
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<ModuleDescriptor[]> {
  let response: Response;
  let text: string;
  try {
    response = await fetchImpl(MANIFEST_URL, { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) {
      emitModuleEvent({ type: 'manifest.failed', severity: 'warning', reason: 'http_error', httpStatus: response.status });
      return [];
    }
    text = await response.text();
  } catch (error) {
    emitModuleEvent({ type: 'manifest.failed', severity: 'warning', reason: error instanceof DOMException && error.name === 'TimeoutError' ? 'timeout' : 'network_error' });
    return [];
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    emitModuleEvent({ type: 'manifest.failed', severity: 'warning', reason: 'invalid_json' });
    return [];
  }
  if (!raw || typeof raw !== 'object' || !('version' in raw) || raw.version !== 1 || !('modules' in raw) || !Array.isArray(raw.modules)) {
    emitModuleEvent({ type: 'manifest.failed', severity: 'warning', reason: 'invalid_manifest' });
    return [];
  }

  return parseManifest(raw, (message) => {
    const index = /^modules\[(\d+)\]/.exec(message);
    emitModuleEvent({ type: 'manifest.entry_ignored', severity: 'warning', reason: 'invalid_entry', ...(index ? { entryIndex: Number(index[1]) } : {}) });
  }).filter((descriptor) => {
    // React Router matches paths regardless of letter case: `/Certificates` would shadow `/certificates`.
    const firstSegment = descriptor.basePath.split('/')[1].toLowerCase();
    if (reservedFirstSegments.some((reserved) => reserved.toLowerCase() === firstSegment)) {
      emitModuleEvent({ type: 'manifest.entry_ignored', severity: 'warning', reason: 'reserved_route' }, descriptor);
      return false;
    }
    return true;
  });
}
