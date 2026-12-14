# Microfrontends

Each directory here is an independently built and deployed Module Federation remote that
the dashboard shell loads at runtime from `/modules.json`. Start a new one by copying
`template/` and following its README.

## Browser integration tests

From the repository root, build the shell and the PoC remote, install Chromium once,
and run the headless integration suite:

```sh
pnpm build
pnpm --filter @lamassu/mfe-poc-service build
pnpm exec playwright install --with-deps --only-shell chromium
pnpm test:e2e
```

The suite serves the built artifacts on ports 19002 and 19010. It supplies test-only
configuration, manifest and API responses; authentication is disabled and token
renewal is simulated in browser storage, so this is not an end-to-end OIDC test.
Playwright retains traces in `test-results/` when a test fails.
