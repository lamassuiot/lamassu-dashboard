# @lamassuiot/ui

The Lamassu dashboard's own components, shared with microfrontends at runtime:

- **Base components** (`src/ui`): the shadcn/Radix primitives the dashboard uses (`Button`, `Input`,
  `Select`, `Table`, `Badge`, `Alert`, `Tabs`, `Dialog`, `DropdownMenu`, `Tooltip`, …).
- **Page layouts** (`src/shared`): `BreadcrumbPage`, `ListPageHero` / `RefreshButton`, `DetailHero` /
  `DetailHeroStat`, `DetailSection`, `DetailInfoRows`, `DetailItem`, `InlineNote`, `MasterDetailLayout`,
  `TreeNodeCell` / `ExpandCollapseAllButton`, `SortableTableHead`, `PageSkeletons`, `LoadingBar`.

## How sharing works

The shell shares this package as a Module Federation singleton. A module declares it with
`import: false`, so its build never contains these components: at runtime it renders the shell's
instance, and the shell's stylesheet already carries every class they use (the dashboard's Tailwind
scans `packages/ui/src`). The module's own CSS stays `mfe:`-prefixed and only lays out its pages.

```ts
// vite.config.ts of a module (federation shared)
'@lamassuiot/ui': { singleton: true, import: false, requiredVersion: '^1' },
```

Pass only `mfe:`-prefixed classes through `className`, and only for layout (spacing, width). Do not
restyle the components: `tailwind-merge` cannot merge prefixed and unprefixed classes.

A page outside the dashboard (a module's standalone development page) has no shell stylesheet. It
builds the CSS itself, after `tailwindcss` and `@lamassuiot/mfe-sdk/theme.css`:

```css
@import 'tailwindcss';
@import '@lamassuiot/mfe-sdk/theme.css';
@import '@lamassuiot/ui/styles.css'; /* needs the `shadcn` and `tw-animate-css` packages */
```

`styles.css` includes `theme.css`: the animation and `font-heading` tokens the components use beyond
the SDK theme. The dashboard's `globals.css` imports the same file, so both stay in sync.

See `microfrontends/template` for a complete example.

## Compatibility

The component API is part of the contract with deployed modules. Additive changes (new components,
new optional props) are minor versions. Removing or renaming a component or prop, or changing its
behaviour in a breaking way, requires a new major version, which the shell's `requiredVersion`
range then rejects for modules built against the old one.

`exports.contract.json` lists every export modules may import, and `src/contract.test.tsx` pins the
behaviour they rely on (variants, ARIA attributes, forwarded props). A removed export or changed
output fails `pnpm test`; `pnpm verify:ui-package` checks the same exports survive packing. When you
add a component, add its name to the contract file (a minor version).

Components that depend on dashboard internals stay in the dashboard (`sidebar`, `toast`, `chart`,
`form`, and the domain components in `src/components/shared`). Inside the dashboard, the old paths
(`@/components/ui/*`, `@/components/shared/*`) re-export from this package, so existing imports keep
working; new code may import from `@lamassuiot/ui` directly.

## Releasing

`pnpm --filter @lamassuiot/ui build` produces `dist/` (ESM and type declarations), and `pnpm pack`
uses `publishConfig` to point the exports at it. Build and verify the package from the repository
root:

```sh
pnpm install --frozen-lockfile
pnpm verify:ui-package
```

Set the version in `packages/ui/package.json` according to the compatibility policy above and merge
the change to the repository's default branch. The manually triggered **Publish UI components**
workflow (`publish-ui.yml`) packages the default branch, checks its version and publishes to GitHub
Packages. Version numbers are immutable; publish a new version instead of replacing one. New GitHub
packages are private by default; configure visibility and consumer repository access in package
settings after the first publication.
