import { Then, When } from '@cucumber/cucumber';

async function selectFirstOption(page, selector) {
  await page.locator(selector).click();
  await page.getByRole('option').first().click();
}

When('I open the Certification Authorities page', async function () {
  await this.page.goto(`${this.baseUrl}/certificate-authorities`, { waitUntil: 'domcontentloaded' });
  await this.page.getByRole('heading', { name: 'Certification Authorities', exact: true }).waitFor({ state: 'visible' });
});

When('I start creating a Certification Authority', async function () {
  await this.page.getByRole('button', { name: 'Create New CA', exact: true }).click();
  await this.page.getByRole('heading', { name: 'Add Certification Authority' }).waitFor({ state: 'visible' });
  await this.page.getByRole('button', { name: /New Key Pair/i }).click();
  await this.page.getByRole('heading', { name: 'Create New Certification Authority' }).waitFor({ state: 'visible' });
});

When('I configure a root Certification Authority', async function () {
  this.caName = `Cucumber E2E CA ${Date.now()}`;
  await this.page.locator('#caName').fill(this.caName);

  const engineTrigger = this.page.getByRole('button', { name: /Select a crypto engine/i });
  if (await engineTrigger.count() > 0) {
    await engineTrigger.click();
    await this.page.getByRole('menuitem').first().click();
  }

  await this.page.locator('#keySpec').waitFor({ state: 'visible' });
  await selectFirstOption(this.page, '#profile-select');
});

When('I submit the Certification Authority', async function () {
  await this.page.getByRole('button', { name: 'Create Certification Authority', exact: true }).click();
});

Then('the Certification Authority should be created', async function () {
  await this.page.waitForURL(/\/certificate-authorities\/?$/, { timeout: 60_000 });
  await this.page.getByRole('heading', { name: 'Certification Authorities', exact: true }).waitFor({ state: 'visible' });
  await this.page.getByText(this.caName, { exact: true }).waitFor({ state: 'visible' });
});

When('I open the Create KeyPair and Certificate page', async function () {
  await this.page.goto(`${this.baseUrl}/certificates/create`, { waitUntil: 'domcontentloaded' });
  await this.page.getByRole('heading', { name: 'Create KeyPair & Certificate' }).waitFor({ state: 'visible' });
});

When('I select the first available Certification Authority', async function () {
  await this.page.getByRole('button', { name: /Select a Certification Authority/i }).click();
  await this.page.locator('tbody tr').first().click();
});

When('I configure the issued certificate', async function () {
  this.commonName = `cucumber-${Date.now()}.example.com`;
  await this.page.locator('#cc-cn').fill(this.commonName);
  const reuseExistingButton = this.page
    .locator('button')
    .filter({ has: this.page.getByText('Reuse Existing', { exact: true }) });
  await reuseExistingButton.waitFor({ state: 'visible' });
  await reuseExistingButton.click();
  if (await reuseExistingButton.getAttribute('aria-pressed') !== 'true') {
    throw new Error('Reuse Existing profile mode was not selected.');
  }
  await this.page.locator('#profile-select').waitFor({ state: 'visible' });
  await selectFirstOption(this.page, '#profile-select');
});

When('I submit the issued certificate', async function () {
  await this.page.getByRole('button', { name: 'Create Certificate', exact: true }).click();
});

Then('the issued certificate should be created', async function () {
  await this.page.getByText('Issued certificate', { exact: true }).waitFor({ state: 'visible', timeout: 60_000 });
  await this.page.getByRole('button', { name: 'Back to Certificates', exact: true }).click();
  await this.page.waitForURL(/\/certificates\/?$/, { timeout: 60_000 });
  await this.page.getByRole('heading', { name: 'Issued Certificates', exact: true }).waitFor({ state: 'visible' });
  await this.page.getByText(this.commonName, { exact: true }).waitFor({ state: 'visible' });

  const certificateDetailsButton = this.page.getByTitle(`View details for ${this.commonName}`);
  await certificateDetailsButton.click();
  await this.page.waitForURL(/\/certificates\/details\?certificateId=/, { timeout: 60_000 });
  this.certificateDetailsPath = new URL(this.page.url()).pathname + new URL(this.page.url()).search;
  this.certificateSerialNumber = new URL(this.page.url()).searchParams.get('certificateId');
  await this.page.goBack({ waitUntil: 'domcontentloaded' });
  await this.page.getByRole('heading', { name: 'Issued Certificates', exact: true }).waitFor({ state: 'visible' });
});
