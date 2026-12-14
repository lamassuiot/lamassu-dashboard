import { expect, test, type Page } from '@playwright/test';

const authority = 'https://auth.example.test';
const storageKey = `oidc.user:${authority}:frontend`;
const moduleDescriptor = {
  name: 'poc_service',
  entry: 'http://127.0.0.1:19010/remoteEntry.js',
  basePath: '/poc-service',
  nav: { group: 'ENTERPRISE', label: 'PoC Service', icon: 'flask-conical' },
};

async function configure(page: Page, manifest: unknown = { version: 1, modules: [moduleDescriptor] }) {
  await page.route('**/config.js', (route) => route.fulfill({
    contentType: 'application/javascript',
    body: `window.lamassuConfig = ${JSON.stringify({ LAMASSU_AUTH_ENABLED: true, LAMASSU_AUTH_AUTHORITY: authority, LAMASSU_API: '' })};`,
  }));
  await page.route('**/modules.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/ca/v1/stats', (route) => route.fulfill({ json: { integration: 'ready' } }));
  // The platform gate: the signed-in user may use the dashboard and view CA certificates.
  await page.route('**/authz/v1/authz/match/capabilities/global', (route) => route.fulfill({
    json: { global_actions: { 'pki.ca.ca_certificate': ['ui'] }, matched_principals: [] },
  }));
  // No identity provider runs in these tests: the session below is already signed in and never renewed.
  await page.route(`${authority}/**`, (route) => route.abort());
  await page.addInitScript(({ key, iss }) => {
    // Only on the first load: later loads must keep what a test wrote (a renewed token).
    if (!localStorage.getItem(key)) {
      const now = Math.floor(Date.now() / 1000);
      localStorage.setItem(key, JSON.stringify({
        access_token: 'initial-token',
        token_type: 'Bearer',
        scope: 'openid profile email',
        profile: { sub: 'e2e-user', iss, aud: 'frontend', iat: now, exp: now + 3600 },
        expires_at: now + 3600,
      }));
    }
    document.cookie = 'lamassu_wizard_completed=true; path=/';
    document.cookie = 'theme=dark; path=/';
  }, { key: storageKey, iss: authority });
}

test('loads the built remote, navigates and reloads a deep link with the shell context', async ({ page }) => {
  await configure(page);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/ca/v1/stats') requests.push(request.headers().authorization ?? '');
  });
  await page.goto('/missing-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'PoC Service' }).click();
  await expect(page.getByRole('heading', { name: 'PoC Service', exact: true })).toBeVisible();
  await expect(page.getByText('ready', { exact: true })).toBeVisible();
  expect(requests).toContain('Bearer initial-token');

  await page.getByRole('link', { name: 'Go to detail' }).click();
  await expect(page).toHaveURL(/\/poc-service\/detail$/);
  await expect(page.getByRole('heading', { name: 'PoC Service detail' })).toBeVisible();
  await expect(page.getByTestId('can-view-cas')).toHaveText('yes');
  await expect(page.locator('dd').filter({ hasText: 'dark' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PoC Service detail' })).toBeVisible();
  // What a silent renewal does: the stored session gets a new access token.
  await page.evaluate(({ key }) => {
    const session = JSON.parse(localStorage.getItem(key) ?? '{}');
    localStorage.setItem(key, JSON.stringify({ ...session, access_token: 'renewed-token' }));
  }, { key: storageKey });
  await page.getByRole('link', { name: 'Back to PoC Service' }).click();
  await expect.poll(() => requests).toContain('Bearer renewed-token');
});

test('renders @lamassuiot/ui from the shell instead of bundling a copy into the module', async ({ page }) => {
  await configure(page);
  // Source of the module's own scripts: a bundled copy of the components would show up in them.
  const moduleScripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).origin === new URL(moduleDescriptor.entry).origin && response.request().resourceType() === 'script') {
      moduleScripts.push(response.text());
    }
  });
  await page.goto('/poc-service');
  const badge = page.getByTestId('shared-ui-badge');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveAttribute('data-slot', 'badge');
  // Styled by the shell's stylesheet: the module's own CSS carries only `mfe:` layout utilities.
  await expect(badge).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  expect(moduleScripts.length).toBeGreaterThan(0);
  // `group/badge` is a class unique to the shared Badge; it must only exist in the shell's bundle.
  for (const source of await Promise.all(moduleScripts)) expect(source.includes('group/badge')).toBe(false);
});

test('renders built-in pages without waiting for a slow manifest, and holds unknown paths until it arrives', async ({ page }) => {
  await configure(page);
  let releaseManifest = () => {};
  const manifestHeld = new Promise<void>((resolve) => { releaseManifest = resolve; });
  await page.route('**/modules.json', async (route) => {
    await manifestHeld;
    await route.fulfill({ json: { version: 1, modules: [moduleDescriptor] } });
  });

  await page.goto('/tools/certificate-viewer');
  await expect(page.getByRole('heading', { name: 'Certificate Analysis Tool' })).toBeVisible();

  // A deep link into a module is not "Page not found" while the manifest is still on its way.
  await page.goto('/poc-service');
  await expect(page.getByRole('status', { name: 'Loading page' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0);
  releaseManifest();
  await expect(page.getByRole('heading', { name: 'PoC Service', exact: true })).toBeVisible();
});

test('continues to render built-in pages when the manifest is invalid', async ({ page }) => {
  await configure(page, { version: 999, modules: [moduleDescriptor] });
  await page.goto('/poc-service');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'PoC Service' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Go to dashboard' })).toBeVisible();
});

test('isolates a failed remote and recovers when retry succeeds', async ({ page }) => {
  await configure(page);
  let fail = true;
  await page.route('**/remoteEntry.js', (route) => fail ? route.abort('failed') : route.continue());
  await page.goto('/poc-service');
  await expect(page.getByRole('button', { name: /retry/i })).toBeVisible();
  await expect(page.getByRole('link', { name: 'PoC Service' })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: /retry/i }).click();
  await expect(page.getByRole('heading', { name: 'PoC Service', exact: true })).toBeVisible();
});
