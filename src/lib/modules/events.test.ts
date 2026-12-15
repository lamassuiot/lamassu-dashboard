import { afterEach, describe, expect, it, vi } from 'vitest';
import { emitModuleEvent, MODULE_EVENT_NAME, type ModuleEvent } from './events';

afterEach(() => vi.restoreAllMocks());

describe('module events', () => {
  it('emits structured diagnostics with a version, without leaking the entry URL', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const listener = vi.fn();
    window.addEventListener(MODULE_EVENT_NAME, listener);
    emitModuleEvent({ type: 'module.load_failed', severity: 'error', reason: 'load_failed' }, {
      name: 'poc_service', entry: '/ui/modules/poc-service/v1/remoteEntry.js', basePath: '/poc-service', nav: { group: 'X', label: 'PoC' },
    });
    const event = (listener.mock.calls[0][0] as CustomEvent<ModuleEvent>).detail;
    expect(event).toEqual(expect.objectContaining({ type: 'module.load_failed', moduleName: 'poc_service', moduleVersion: 'v1', dashboardVersion: expect.any(String) }));
    expect(log).toHaveBeenCalledWith('[microfrontend]', event);
    expect(JSON.stringify(event)).not.toContain('remoteEntry');
    window.removeEventListener(MODULE_EVENT_NAME, listener);
  });

  it('does not expose cross-origin URLs or query strings as module versions', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const listener = vi.fn();
    window.addEventListener(MODULE_EVENT_NAME, listener);
    emitModuleEvent({ type: 'module.load_failed', severity: 'error', reason: 'load_failed' }, {
      name: 'remote', entry: 'https://example.test/remoteEntry.js?token=secret', basePath: '/remote', nav: { group: 'X', label: 'Remote' },
    });
    expect(JSON.stringify((listener.mock.calls[0][0] as CustomEvent<ModuleEvent>).detail)).not.toContain('secret');
    window.removeEventListener(MODULE_EVENT_NAME, listener);
  });
});
