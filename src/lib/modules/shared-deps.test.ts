import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = resolve(import.meta.dirname, '../../..');
const read = (path: string) => readFileSync(resolve(repoRoot, path), 'utf8');

/** The `shared` entry declared for `@lamassuiot/ui` in a federation config, or undefined. */
const uiSharedEntry = (config: string) => /'@lamassuiot\/ui':\s*(\{[^}]*\})/.exec(config)?.[1];

describe('@lamassuiot/ui federation sharing', () => {
  it('is provided by the shell as a singleton', () => {
    const entry = uiSharedEntry(read('vite.config.mjs'));
    expect(entry).toMatch(/singleton:\s*true/);
    expect(entry).not.toMatch(/import:\s*false/);
  });

  // The module configs are not executed by the unit tests, so read them as text. If a module bundled its own
  // copy it would still render, but with duplicate component instances and without the shell's stylesheet.
  it.each(['microfrontends/template/vite.config.ts', 'microfrontends/poc-service/vite.config.ts'])(
    '%s consumes the shell instance and never bundles its own',
    (path) => {
      const entry = uiSharedEntry(read(path));
      expect(entry).toMatch(/singleton:\s*true/);
      expect(entry).toMatch(/import:\s*false/);
    },
  );
});
