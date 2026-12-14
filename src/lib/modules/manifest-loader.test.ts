import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadModulesManifest } from './manifest-loader';

const poc = {
  name: 'poc_service',
  entry: '/ui/modules/poc-service/remoteEntry.js',
  basePath: '/poc-service',
  nav: { group: 'ENTERPRISE', label: 'PoC Service' },
};

const respond = (body: string, init?: ResponseInit) => vi.fn().mockResolvedValue(new Response(body, init));

afterEach(() => vi.restoreAllMocks());

describe('loadModulesManifest', () => {
  it('returns the descriptors of a valid manifest and requests /modules.json without caching', async () => {
    const fetchImpl = respond(JSON.stringify({ version: 1, modules: [poc] }), { status: 200 });
    await expect(loadModulesManifest([], fetchImpl)).resolves.toEqual([poc]);
    expect(fetchImpl).toHaveBeenCalledWith('/modules.json', { cache: 'no-store', signal: expect.any(AbortSignal) });
  });

  it('reports a missing manifest (HTTP 404) without breaking native pages', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(loadModulesManifest([], respond('nf', { status: 404 }))).resolves.toEqual([]);
    expect(warn).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'manifest.failed', reason: 'http_error', httpStatus: 404 }));
  });

  it('returns [] and warns once when the SPA fallback answers with index.html (HTTP 200)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchImpl = respond('<!doctype html><html></html>', { status: 200, headers: { 'content-type': 'text/html' } });
    await expect(loadModulesManifest([], fetchImpl)).resolves.toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('returns [] for invalid JSON', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(loadModulesManifest([], respond('{not json', { status: 200 }))).resolves.toEqual([]);
  });

  it('returns [] when the request fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('network down'));
    await expect(loadModulesManifest([], fetchImpl)).resolves.toEqual([]);
  });

  it('gives up after the timeout when the request hangs and returns [] with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hanging = vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      }),
    );
    await expect(loadModulesManifest([], hanging as unknown as typeof fetch, 20)).resolves.toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('drops a module whose basePath collides with a native route and keeps the others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clash = { ...poc, name: 'clash', basePath: '/devices/x' };
    const fetchImpl = respond(JSON.stringify({ version: 1, modules: [clash, poc] }), { status: 200 });
    await expect(loadModulesManifest(['devices'], fetchImpl)).resolves.toEqual([poc]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('drops a module whose basePath differs from a native route only in letter case', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clash = { ...poc, name: 'clash', basePath: '/Certificates' };
    const fetchImpl = respond(JSON.stringify({ version: 1, modules: [clash, poc] }), { status: 200 });
    await expect(loadModulesManifest(['certificates'], fetchImpl)).resolves.toEqual([poc]);
    expect(warn).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ reason: 'reserved_route' }));
  });

  it('reports an invalid manifest and a malformed entry without exposing their contents', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await loadModulesManifest([], respond(JSON.stringify({ version: 2, modules: [] })));
    await loadModulesManifest([], respond(JSON.stringify({ version: 1, modules: [{ name: 'SECRET_TOKEN', entry: 'javascript:SECRET_TOKEN' }] })));
    expect(warn).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'manifest.failed', reason: 'invalid_manifest' }));
    expect(warn).toHaveBeenCalledWith('[microfrontend]', expect.objectContaining({ type: 'manifest.entry_ignored', reason: 'invalid_entry', entryIndex: 0 }));
    expect(JSON.stringify(warn.mock.calls)).not.toContain('SECRET_TOKEN');
  });

});
