# Dashboard acceptance tests

The acceptance tests use Cucumber and Playwright. Every scenario starts with the
shared login step so the application is always exercised through its configured
OIDC provider.

Set the following environment variables before running the tests:

```bash
export E2E_BASE_URL=http://localhost:9002
export E2E_USERNAME='test-user'
export E2E_PASSWORD='test-password'
export E2E_USERNAME_B='second-test-user'
export E2E_PASSWORD_B='second-test-password'
pnpm exec playwright install chromium
pnpm test:e2e
```

Use `pnpm test:e2e:headed` to run with a visible browser. The test account must
be able to access and create Issuance Profiles, Certification Authorities, and
Issued Certificates in the configured environment. The environment must also
provide an operational crypto engine, at least one existing Issuance Profile,
and an active Certification Authority with a selectable profile. The scenarios
create resources with unique names and should run against disposable test data.

## Filtering tests

Run a complete feature file:

```bash
pnpm exec cucumber-js \
  --config e2e/cucumber.mjs \
  e2e/features/ca-and-certificate.feature
```

Run the same feature with a visible browser:

```bash
HEADED=true pnpm exec cucumber-js \
  --config e2e/cucumber.mjs \
  e2e/features/ca-and-certificate.feature
```

In PowerShell:

```powershell
$env:HEADED = "true"
pnpm exec cucumber-js `
  --config e2e/cucumber.mjs `
  e2e/features/ca-and-certificate.feature
```

Run a scenario by name:

```bash
pnpm exec cucumber-js \
  --config e2e/cucumber.mjs \
  --name "Create a root Certification Authority"
```

Run a scenario by file and line:

```bash
pnpm exec cucumber-js \
  --config e2e/cucumber.mjs \
  e2e/features/ca-and-certificate.feature:7
```

Run scenarios by tag:

```bash
# Smoke scenarios
pnpm exec cucumber-js --config e2e/cucumber.mjs --tags "@smoke"

# Certification Authorities
pnpm exec cucumber-js --config e2e/cucumber.mjs --tags "@certificate-authority"

# Issued Certificates
pnpm exec cucumber-js --config e2e/cucumber.mjs --tags "@issued-certificate"

# Issuance Profiles
pnpm exec cucumber-js --config e2e/cucumber.mjs --tags "@issuance-profile"

# Combined tag expression
pnpm exec cucumber-js --config e2e/cucumber.mjs --tags "@smoke or @issuance-profile"
```

Available tags are `@acceptance`, `@smoke`, `@issuance-profile`,
`@certificate-authority`, `@issued-certificate`, and `@multitenant`.

To validate feature and step discovery without opening a browser:

```bash
pnpm exec cucumber-js --config e2e/cucumber.mjs --dry-run
```
