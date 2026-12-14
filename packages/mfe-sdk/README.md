# Lamassu microfrontend SDK

The shared contract between the Lamassu dashboard and independently built
microfrontends. `SDK_CONTRACT_VERSION` is the package major version; the shell
rejects a module whose contract major differs. Breaking changes, including major
changes to the shared React, React DOM or React Router versions, require a new
SDK major and rebuilt modules. The current contract uses React 19 and React
Router 8.

## Install from GitHub Packages

Configure the scope in your project's `.npmrc`:

```ini
@lamassuiot:registry=https://npm.pkg.github.com
```

Authenticate to GitHub Packages with a token permitted to read the package;
never commit a token. Then install `@lamassuiot/mfe-sdk` and the matching React,
React DOM and React Router versions. GitHub Packages requires authentication
for npm package downloads, including public packages.

Export a `ModuleDefinition` from your module, render its `Root` inside the
shell's router and wrap its routes in `ShellProvider`. Use `useShell()` for
API URLs, the current access token, capabilities, theme and notifications.
Import `@lamassuiot/mfe-sdk/theme.css` in a Tailwind v4 module stylesheet;
`@lamassuiot/mfe-sdk/tokens.css` is available for standalone development.
See `microfrontends/template` in the dashboard repository for an example.

## Releasing

Build and verify the package from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm verify:mfe-package
```

Set the version in `packages/mfe-sdk/package.json` according to the contract
compatibility policy and merge the change to the repository's default branch. The manually
triggered **Publish microfrontend SDK** workflow packages the default branch,
checks its version and publishes to GitHub Packages with `packages: write`.
Version numbers are immutable; publish a new version instead of replacing one.
New GitHub packages are private by default; configure visibility and consumer
repository access in package settings after the first publication.
