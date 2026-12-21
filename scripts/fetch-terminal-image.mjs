#!/usr/bin/env node
// Provides the Debian image of the browser terminal (debian.erofs, ~78 MB), which is not in the repository.
// The release, SHA-256 and size are pinned in src/components/terminal/debian-image.json: update that file with the
// unkernel package. Used by `pnpm run terminal:image`, by `pnpm run dev` (with --optional) and by the Docker build.
//
//   node scripts/fetch-terminal-image.mjs [--out <file>] [--optional]
//
// Does nothing when <file> (default public/terminal/debian.erofs) already is the pinned image; otherwise downloads
// it from the unkernel release, checks its size and SHA-256, and only then puts it in place. With --optional a
// failure is a warning (exit 0), and LAMASSU_SKIP_TERMINAL_IMAGE=1 skips the step. The download goes through the
// proxy in HTTPS_PROXY / HTTP_PROXY when one is set, as wget and curl do.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFEST = resolve(ROOT, 'src/components/terminal/debian-image.json');
export const DEFAULT_OUT = resolve(ROOT, 'public/terminal/debian.erofs');

/** The pinned image: { release, sha256, size }. */
export function readManifest(path = MANIFEST) {
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  if (!/^v[\w.-]+$/.test(manifest.release ?? '')) throw new Error(`${path}: "release" must be an unkernel release tag.`);
  if (!/^[0-9a-f]{64}$/.test(manifest.sha256 ?? '')) throw new Error(`${path}: "sha256" must be 64 lowercase hex digits.`);
  if (!Number.isSafeInteger(manifest.size) || manifest.size <= 0) throw new Error(`${path}: "size" must be the image size in bytes.`);
  return manifest;
}

export const imageUrl = ({ release }) => `https://github.com/pithings/unkernel/releases/download/${release}/debian.erofs`;

async function sha256File(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

/** The file exists and is the pinned image. */
export async function isCurrent(path, manifest) {
  if (!existsSync(path) || statSync(path).size !== manifest.size) return false;
  return (await sha256File(path)) === manifest.sha256;
}

/** Downloads to a private temporary directory, then moves the verified image into place. */
export async function download(manifest, out, fetchImpl = fetch) {
  const url = imageUrl(manifest);
  let response;
  try {
    response = await fetchImpl(url);
  } catch (error) {
    // fetch only says "fetch failed"; the cause names the network or proxy error.
    const cause = error?.cause?.code ?? error?.cause?.message ?? error?.message ?? String(error);
    throw new Error(`Downloading ${url} failed: ${cause}.`);
  }
  if (!response.ok || !response.body) throw new Error(`Downloading ${url} failed: HTTP ${response.status}.`);
  mkdirSync(dirname(out), { recursive: true });
  const tempDir = mkdtempSync(`${out}.part-`);
  const part = join(tempDir, 'image');
  const hash = createHash('sha256');
  let size = 0;
  try {
    await pipeline(
      Readable.fromWeb(response.body),
      async function* (chunks) {
        for await (const chunk of chunks) {
          hash.update(chunk);
          size += chunk.length;
          yield chunk;
        }
      },
      createWriteStream(part),
    );
    const digest = hash.digest('hex');
    if (size !== manifest.size || digest !== manifest.sha256) {
      throw new Error(`${url} is not the pinned image: got ${size} bytes with SHA-256 ${digest}, expected ${manifest.size} bytes with ${manifest.sha256}.`);
    }
    renameSync(part, out);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

/** Makes `out` the pinned image; resolves to 'current' or 'downloaded'. */
export async function ensureImage({ out = DEFAULT_OUT, manifest = readManifest(), fetchImpl = fetch, log = console.log } = {}) {
  const fromCwd = relative(process.cwd(), out);
  const where = fromCwd && !fromCwd.startsWith('..') ? fromCwd : out;
  if (await isCurrent(out, manifest)) {
    log(`Terminal image ${where} is up to date (${manifest.release}).`);
    return 'current';
  }
  log(`Downloading the terminal image of unkernel ${manifest.release} (${Math.round(manifest.size / 1e6)} MB) to ${where}…`);
  await download(manifest, out, fetchImpl);
  log(`Terminal image ${where} ready.`);
  return 'downloaded';
}

const PROXY_VARIABLES = ['https_proxy', 'HTTPS_PROXY', 'http_proxy', 'HTTP_PROXY'];

/**
 * Node's fetch ignores HTTP(S)_PROXY unless NODE_USE_ENV_PROXY=1, which is read at startup: when a proxy is set
 * without it, the script runs itself again with it, so builds behind a mandatory proxy still reach GitHub.
 */
export const needsProxyRestart = env => !env.NODE_USE_ENV_PROXY && PROXY_VARIABLES.some(name => env[name]);

export function parseArgs(args) {
  const options = { optional: false, out: DEFAULT_OUT };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--optional') options.optional = true;
    else if (arg === '--out') {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--out needs a file path.');
      options.out = resolve(value);
      index += 1;
    } else throw new Error(`Unknown argument: ${arg}. Usage: fetch-terminal-image.mjs [--out <file>] [--optional]`);
  }
  return options;
}

async function main(args) {
  let options;
  try {
    options = parseArgs(args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  if (options.optional && process.env.LAMASSU_SKIP_TERMINAL_IMAGE === '1') return;
  if (needsProxyRestart(process.env)) {
    // Node 22 flags its environment proxy support as experimental; the warning is noise here.
    const run = spawnSync(process.execPath, ['--disable-warning=UNDICI-EHPA', fileURLToPath(import.meta.url), ...args], {
      stdio: 'inherit',
      env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
    });
    process.exitCode = run.status ?? 1;
    return;
  }
  try {
    await ensureImage({ out: options.out });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!options.optional) {
      console.error(message);
      process.exitCode = 1;
      return;
    }
    console.warn(`Warning: ${message}\nThe browser terminal cannot boot without it; run \`pnpm run terminal:image\` to retry.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main(process.argv.slice(2));
}
