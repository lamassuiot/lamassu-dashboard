import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postcss, { type AtRule, type Container, type Root, type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';

const read = (relative: string): Root =>
  postcss.parse(readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8'));

const shell = read('../../../src/app/globals.css');
const sdkTheme = read('./theme.css');
const sdkTokens = read('./tokens.css');

/** Custom properties declared directly inside `container`; a later declaration replaces an earlier one. */
function customProperties(container: Container, into = new Map<string, string>()) {
  container.each((node) => {
    if (node.type === 'decl' && node.prop.startsWith('--')) into.set(node.prop, node.value.trim());
  });
  return into;
}

const themeBlocks = (root: Root, inline?: boolean) => {
  const blocks: AtRule[] = [];
  root.walkAtRules('theme', (rule) => {
    if (inline === undefined || rule.params.trim() === 'inline' === inline) blocks.push(rule);
  });
  return blocks;
};

/** What Tailwind resolves for the shell: every `@theme` block, in order. */
function effectiveTheme(root: Root) {
  const merged = new Map<string, string>();
  for (const block of themeBlocks(root)) customProperties(block, merged);
  return merged;
}

/** Variables declared by `:root` and `.dark` rules (also inside `@layer base`), per selector. */
function tokenBlocks(root: Root) {
  const bySelector = new Map<string, Map<string, string>>();
  root.walkRules((rule: Rule) => {
    if (rule.selector !== ':root' && rule.selector !== '.dark') return;
    customProperties(rule, bySelector.get(rule.selector) ?? bySelector.set(rule.selector, new Map()).get(rule.selector));
  });
  return bySelector;
}

describe('@lamassuiot/mfe-sdk theme.css', () => {
  const sdk = effectiveTheme(sdkTheme);
  const shellTheme = effectiveTheme(shell);

  it('maps every variable the way the shell does', () => {
    const drift = [...sdk]
      .filter(([prop, value]) => shellTheme.get(prop) !== value)
      .map(([prop, value]) => `${prop}: sdk "${value}" vs shell "${shellTheme.get(prop)}"`);
    expect(drift).toEqual([]);
  });

  it('covers every variable of the shell\'s `@theme inline` block', () => {
    const shellInline = new Map<string, string>();
    for (const block of themeBlocks(shell, true)) customProperties(block, shellInline);
    // `--font-sans` points at itself in the shell; modules get it from the shell's own `html` rule.
    const missing = [...shellInline.keys()].filter((prop) => prop !== '--font-sans' && !sdk.has(prop));
    expect(missing).toEqual([]);
  });
});

describe('@lamassuiot/mfe-sdk tokens.css', () => {
  it('declares the same values as the shell for every variable it copies', () => {
    const shellTokens = tokenBlocks(shell);
    const drift: string[] = [];
    for (const [selector, vars] of tokenBlocks(sdkTokens)) {
      for (const [prop, value] of vars) {
        const shellValue = shellTokens.get(selector)?.get(prop);
        if (shellValue !== value) drift.push(`${selector} ${prop}: sdk "${value}" vs shell "${shellValue}"`);
      }
    }
    expect(drift).toEqual([]);
  });
});
