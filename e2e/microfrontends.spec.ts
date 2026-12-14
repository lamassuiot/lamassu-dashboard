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
    body: `window.lamassuConfig = ${JSON.stringify({ LAMASSU_AUTH_ENABLED: false, LAMASSU_AUTH_AUTHORITY: authority, LAMASSU_API: '' })};`,
  }));
  await page.route('**/modules.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/ca/v1/stats', (route) => route.fulfill({ json: { integration: 'ready' } }));
  await page.addInitScript(({ key }) => {
    localStorage.setItem(key, JSON.stringify({ access_token: 'initial-token' }));
    document.cookie = 'lamassu_wizard_completed=true; path=/';
    document.cookie = 'theme=dark; path=/';
  }, { key: storageKey });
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
  await page.evaluate(({ key }) => localStorage.setItem(key, JSON.stringify({ access_token: 'renewed-token' })), { key: storageKey });
  await page.getByRole('link', { name: 'Back to PoC Service' }).click();
  await expect.poll(() => requests).toContain('Bearer renewed-token');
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
