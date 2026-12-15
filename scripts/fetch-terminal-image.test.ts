// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { distros } from '../src/components/terminal/unkernel/sdk';
import { DEFAULT_OUT, ensureImage, imageUrl, needsProxyRestart, parseArgs, readManifest } from './fetch-terminal-image.mjs';

const IMAGE = new TextEncoder().encode('erofs image bytes');
const MANIFEST = {
  release: 'v0.2.0-000000-test',
  sha256: createHash('sha256').update(IMAGE).digest('hex'),
  size: IMAGE.length,
};

// Each body is a freshly built array, so its buffer holds exactly its bytes.
const serving = (body: Uint8Array, status = 200) => vi.fn(async () => new Response(body.buffer as ArrayBuffer, { status }));

describe('fetch-terminal-image', () => {
  let dir: string;
  let out: string;
  const log = vi.fn();

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'terminal-image-'));
    out = join(dir, 'terminal', 'debian.erofs');
    log.mockClear();
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('pins a valid release that sdk.ts serves at the default location', () => {
    const manifest = readManifest();
    expect(distros[0]).toMatchObject({ url: '/terminal/debian.erofs', size: manifest.size });
    expect(DEFAULT_OUT.endsWith(join('public', 'terminal', 'debian.erofs'))).toBe(true);
    expect(imageUrl(manifest)).toBe(`https://github.com/pithings/unkernel/releases/download/${manifest.release}/debian.erofs`);
  });

  it('downloads the pinned image when it is missing', async () => {
    const fetchImpl = serving(IMAGE);
    await expect(ensureImage({ out, manifest: MANIFEST, fetchImpl, log })).resolves.toBe('downloaded');
    expect(fetchImpl).toHaveBeenCalledWith(imageUrl(MANIFEST));
    expect(readFileSync(out)).toEqual(Buffer.from(IMAGE));
    expect(readdirSync(join(dir, 'terminal'))).toEqual(['debian.erofs']);
  });

  it('keeps simultaneous downloads isolated and removes their temporary files', async () => {
    const fetchImpl = serving(IMAGE);
    await expect(Promise.all([
      ensureImage({ out, manifest: MANIFEST, fetchImpl, log }),
      ensureImage({ out, manifest: MANIFEST, fetchImpl, log }),
    ])).resolves.toEqual(['downloaded', 'downloaded']);
    expect(readFileSync(out)).toEqual(Buffer.from(IMAGE));
    expect(readdirSync(join(dir, 'terminal'))).toEqual(['debian.erofs']);
  });

  it('leaves an up-to-date image alone', async () => {
    await ensureImage({ out, manifest: MANIFEST, fetchImpl: serving(IMAGE), log });
    const fetchImpl = serving(IMAGE);
    await expect(ensureImage({ out, manifest: MANIFEST, fetchImpl, log })).resolves.toBe('current');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('replaces an image of another release', async () => {
    await ensureImage({ out, manifest: MANIFEST, fetchImpl: serving(IMAGE), log });
    writeFileSync(out, 'image of an older release');
    await expect(ensureImage({ out, manifest: MANIFEST, fetchImpl: serving(IMAGE), log })).resolves.toBe('downloaded');
    expect(readFileSync(out)).toEqual(Buffer.from(IMAGE));
  });

  it('rejects a download that is not the pinned image and keeps nothing of it', async () => {
    await expect(ensureImage({ out, manifest: MANIFEST, fetchImpl: serving(new TextEncoder().encode('tampered'), 200), log }))
      .rejects.toThrow(/is not the pinned image/);
    expect(existsSync(out)).toBe(false);
    expect(readdirSync(join(dir, 'terminal'))).toEqual([]);
  });

  it('reports an HTTP failure', async () => {
    await expect(ensureImage({ out, manifest: MANIFEST, fetchImpl: serving(new Uint8Array(), 404), log }))
      .rejects.toThrow(/HTTP 404/);
    expect(existsSync(out)).toBe(false);
  });
});

describe('fetch-terminal-image CLI', () => {
  const SCRIPT = fileURLToPath(new URL('./fetch-terminal-image.mjs', import.meta.url));
  // A proxy that refuses every connection: downloads fail at once, offline, and only if the proxy is honoured.
  const REFUSING_PROXY = 'http://127.0.0.1:1';
  let dir: string;
  let out: string;

  /** Runs the script as `pnpm run dev` and Docker do, with no proxy settings inherited from this machine. */
  const run = (args: string[], env: Record<string, string> = {}) => {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
      !/^(https?_proxy|no_proxy|NODE_USE_ENV_PROXY|LAMASSU_SKIP_TERMINAL_IMAGE)$/i.test(name)));
    return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...clean, ...env }, timeout: 30000 });
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'terminal-image-cli-'));
    out = join(dir, 'debian.erofs');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('parses --out and --optional, and rejects anything else', () => {
    expect(parseArgs([])).toEqual({ optional: false, out: DEFAULT_OUT });
    expect(parseArgs(['--optional', '--out', out])).toEqual({ optional: true, out });
    expect(() => parseArgs(['--out'])).toThrow('--out needs a file path.');
    expect(() => parseArgs(['--out', '--optional'])).toThrow('--out needs a file path.');
    expect(() => parseArgs(['--force'])).toThrow(/Unknown argument: --force/);
  });

  it('restarts with NODE_USE_ENV_PROXY only when a proxy is set without it', () => {
    expect(needsProxyRestart({})).toBe(false);
    expect(needsProxyRestart({ https_proxy: REFUSING_PROXY })).toBe(true);
    expect(needsProxyRestart({ HTTP_PROXY: REFUSING_PROXY })).toBe(true);
    expect(needsProxyRestart({ HTTPS_PROXY: REFUSING_PROXY, NODE_USE_ENV_PROXY: '1' })).toBe(false);
  });

  it('exits 1 on a bad argument without downloading', () => {
    const result = run(['--out']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('--out needs a file path.');
  });

  it('skips the step with LAMASSU_SKIP_TERMINAL_IMAGE=1 and --optional', () => {
    const result = run(['--optional', '--out', out], { LAMASSU_SKIP_TERMINAL_IMAGE: '1', HTTPS_PROXY: REFUSING_PROXY });
    expect(result.status).toBe(0);
    expect(result.stdout + result.stderr).toBe('');
    expect(existsSync(out)).toBe(false);
  });

  it('downloads through the HTTPS_PROXY, and with --optional only warns when that fails', () => {
    const result = run(['--optional', '--out', out], { HTTPS_PROXY: REFUSING_PROXY });
    expect(result.status).toBe(0);
    expect(result.stderr).toMatch(/Warning: Downloading https:\/\/github\.com\/.+ failed: ECONNREFUSED/);
    expect(result.stderr).toContain('pnpm run terminal:image');
    expect(existsSync(out)).toBe(false);
  });

  it('exits 1 when the download fails without --optional', () => {
    const result = run(['--out', out], { https_proxy: REFUSING_PROXY });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/failed: ECONNREFUSED/);
    expect(existsSync(out)).toBe(false);
  });
});
