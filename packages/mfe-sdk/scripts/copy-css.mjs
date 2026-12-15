import { copyFile } from 'node:fs/promises';

await Promise.all(['theme.css', 'tokens.css'].map((file) => copyFile(new URL(`../src/${file}`, import.meta.url), new URL(`../dist/${file}`, import.meta.url))));
