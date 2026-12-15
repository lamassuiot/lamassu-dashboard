import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'lamassu-ui-package-'));
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: 'inherit' });
// The consumer gets the peer versions the dashboard itself runs with.
const installed = name => `${name}@${JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version}`;
try {
  run('pnpm', ['--filter', '@lamassuiot/ui', 'pack', '--pack-destination', temp]);
  const { version } = JSON.parse(readFileSync(join(root, 'packages/ui/package.json'), 'utf8'));
  const archive = join(temp, `lamassuiot-ui-${version}.tgz`);
  writeFileSync(join(temp, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  const peers = ['react', 'react-dom', 'react-router', '@types/react', '@types/react-dom'].map(installed);
  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', archive, ...peers], temp);
  // Every export modules may import (packages/ui/exports.contract.json) must survive packing.
  const contract = JSON.parse(readFileSync(join(root, 'packages/ui/exports.contract.json'), 'utf8'));
  writeFileSync(join(temp, 'consumer.mjs'), `
    import * as ui from '@lamassuiot/ui';
    const missing = ${JSON.stringify(contract)}.filter((name) => !(name in ui));
    if (missing.length > 0) throw new Error(\`@lamassuiot/ui does not export: \${missing.join(', ')}\`);
    if (ui.cn('a', false, 'b') !== 'a b') throw new Error('cn is invalid');
    import.meta.resolve('@lamassuiot/ui/styles.css');
    import.meta.resolve('@lamassuiot/ui/theme.css');
  `);
  writeFileSync(join(temp, 'consumer.tsx'), `
    import type { ComponentProps } from 'react';
    import { Badge, Button, DetailInfoRow, DetailInfoRows } from '@lamassuiot/ui';
    const props: ComponentProps<typeof Button> = { variant: 'outline', size: 'sm' };
    export const Example = () => (
      <DetailInfoRows>
        <DetailInfoRow label="Status" value={<Badge variant="success">OK</Badge>} />
        <Button {...props}>Retry</Button>
      </DetailInfoRows>
    );
  `);
  run('node', ['consumer.mjs'], temp);
  // Modules are built with Vite, so the declarations are checked with bundler resolution.
  run(join(root, 'node_modules/.bin/tsc'), ['--ignoreConfig', '--noEmit', '--strict', '--skipLibCheck', '--jsx', 'react-jsx', '--module', 'ESNext', '--moduleResolution', 'Bundler', '--target', 'ES2020', 'consumer.tsx'], temp);
  console.log('Packed UI components, CSS export and TypeScript declarations work outside the workspace.');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
