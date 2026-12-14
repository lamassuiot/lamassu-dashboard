import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { WORKER_URL } from './js-filter';

const repoRoot = resolve(import.meta.dirname, '../..');
const nginx = readFileSync(resolve(repoRoot, 'nginx.conf'), 'utf8');

/** The Content-Security-Policy values nginx.conf sends, in order. */
const policies = [...nginx.matchAll(/add_header Content-Security-Policy "([^"]+)"/g)].map((match) => match[1]);
const directive = (policy: string, name: string) =>
  policy.split(';').map((part) => part.trim().split(/\s+/)).find(([key]) => key === name)?.slice(1) ?? [];

describe('nginx Content-Security-Policy', () => {
  const page = policies[0];

  it('lets the dashboard run only its own scripts, WebAssembly and the pinned Monaco editor', () => {
    expect(directive(page, 'script-src')).toEqual([
      "'self'",
      "'wasm-unsafe-eval'",
      expect.stringMatching(/^https:\/\/cdn\.jsdelivr\.net\/npm\/monaco-editor@[\d.]+\/$/),
    ]);
    expect(page).not.toContain("'unsafe-eval'");
    expect(page).not.toContain("'unsafe-inline'");
    expect(directive(page, 'object-src')).toEqual(["'none'"]);
    expect(directive(page, 'base-uri')).toEqual(["'self'"]);
  });

  it('allows the Monaco version @monaco-editor/react actually loads', () => {
    // The editor loads from jsDelivr at runtime; a package update that moves to another version
    // would be blocked by the policy without any build error.
    const require = createRequire(import.meta.url);
    const reactDir = dirname(require.resolve('@monaco-editor/react'));
    const loaderEntry = require.resolve('@monaco-editor/loader', { paths: [reactDir] });
    const config = readFileSync(resolve(dirname(loaderEntry), '../es/config/index.js'), 'utf8');
    const vs = /vs:\s*'([^']+)'/.exec(config)?.[1];
    expect(vs).toBeDefined();
    const allowed = directive(page, 'script-src').find((source) => source.startsWith('https://'));
    expect(`${vs}/`.startsWith(allowed ?? '<none>')).toBe(true);
  });

  it('serves the alert filter worker with its own policy: eval allowed, network and scripts not', () => {
    const block = new RegExp(`location = ${WORKER_URL.replaceAll('.', '\\.')} \\{([^}]*)\\}`).exec(nginx)?.[1];
    expect(block).toBeDefined();
    const worker = /add_header Content-Security-Policy "([^"]+)"/.exec(block ?? '')?.[1] ?? '';
    expect(directive(worker, 'default-src')).toEqual(["'none'"]);
    expect(directive(worker, 'script-src')).toEqual(["'unsafe-eval'"]);
  });
});
