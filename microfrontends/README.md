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

## Module diagnostics

The shell emits a `lamassu:module-event` browser `CustomEvent` and a structured
console warning or error for manifest failures, ignored entries, registration
failures, load failures, incompatible contracts and render failures. Its `detail`
contains the event type, severity, reason and dashboard version; where available
it includes the module name, version, HTTP status or contract versions. Module
versions are recognized from the versioned same-origin deployment path. Raw
exceptions, URLs, manifest content, tokens and user identities are not included.

The console and browser event are local diagnostics: they do not themselves send
telemetry or create alerts. A deployment can register a listener before the shell
starts and forward these events to its observability system, applying its own
sampling, delivery and alerting policies. Module errors are shown in the content
area; retry is offered for load and render errors, while incompatible contracts
ask the user to contact an administrator. A module that has not loaded after 15
seconds counts as a load failure with reason `timeout`.
