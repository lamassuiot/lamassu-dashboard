import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'lamassu-mfe-package-'));
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: 'inherit' });
try {
  run('pnpm', ['--filter', '@lamassuiot/mfe-sdk', 'pack', '--pack-destination', temp]);
  const { version } = JSON.parse(readFileSync(join(root, 'packages/mfe-sdk/package.json'), 'utf8'));
  const archive = join(temp, `lamassuiot-mfe-sdk-${version}.tgz`);
  writeFileSync(join(temp, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', archive, 'react@19.3.1', '@types/react@19.3.3'], temp);
  writeFileSync(join(temp, 'consumer.mjs'), `
    import { SDK_CONTRACT_VERSION, parseManifest, ShellProvider, useShell } from '@lamassuiot/mfe-sdk';
    if (SDK_CONTRACT_VERSION !== ${Number(version.split('.')[0])} || typeof parseManifest !== 'function' || typeof ShellProvider !== 'function' || typeof useShell !== 'function') throw new Error('SDK runtime exports are invalid');
    import.meta.resolve('@lamassuiot/mfe-sdk/theme.css');
    import.meta.resolve('@lamassuiot/mfe-sdk/tokens.css');
  `);
  writeFileSync(join(temp, 'consumer.ts'), `
    import { SDK_CONTRACT_VERSION, type ModuleDefinition, type ShellApi } from '@lamassuiot/mfe-sdk';
    const version: number = SDK_CONTRACT_VERSION;
    const moduleDefinition: ModuleDefinition = { contractVersion: version, Root: (_props: { shell: ShellApi }) => null };
    void moduleDefinition;
  `);
  run('node', ['consumer.mjs'], temp);
  run(join(root, 'node_modules/.bin/tsc'), ['--ignoreConfig', '--noEmit', '--strict', '--skipLibCheck', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--target', 'ES2020', 'consumer.ts'], temp);
  console.log('Packed SDK runtime, CSS exports and TypeScript declarations work outside the workspace.');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
